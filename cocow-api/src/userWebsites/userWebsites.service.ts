import prisma from "../prisma.js";

// Claim initialization once, including when the catalog or personal list is empty.
export const ensureUserWebsitesInitialized = async (userId: string) => {
  const user = await prisma.localUser.findUniqueOrThrow({
    where: { sub: userId }, select: { websitesInitialized: true },
  });
  if (user.websitesInitialized) return;
  await prisma.$transaction(async tx => {
    const claimed = await tx.localUser.updateMany({
      where: { sub: userId, websitesInitialized: false },
      data: { websitesInitialized: true },
    });
    if (!claimed.count) return;
    const sites = await tx.website.findMany({
      where: { ownerId: null }, select: { id: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    await tx.userWebsite.createMany({
      data: sites.map(({ id }, displayOrder) => ({ userId, websiteId: id, displayOrder })),
      skipDuplicates: true,
    });
  });
};

/**
 * 获取指定用户的个人网站列表。
 *
 * 排序规则：置顶项优先（isPinned DESC），再按用户自定义顺序（displayOrder ASC），
 * 最后按加入时间（createdAt ASC）保证稳定排序。
 *
 * 网站详情及分类由 JOIN 一并返回，后续部署 Redis 后可将 website + category
 * 数据替换为从 Redis 读取，本函数只查询 user_websites 表后再批量查缓存。
 */
export const getUserWebsites = async (userId: string) => {
  await ensureUserWebsitesInitialized(userId);

  return prisma.userWebsite.findMany({
    where: { userId },
    orderBy: [
      { isPinned: "desc" },
      { displayOrder: "asc" },
      { createdAt: "asc" },
    ],
    include: {
      website: {
        include: { category: true },
      },
    },
  });
};

// ---------------------------------------------------------------------------
// 增删改
// ---------------------------------------------------------------------------

/**
 * 将一个网站加入用户的个人列表。
 * 若已存在则幂等返回现有记录（不重复写入）。
 */
export const addUserWebsite = async (
  userId: string,
  input: string | { name: string; url: string },
  displayOrder?: number,
) => {
  await ensureUserWebsitesInitialized(userId);
  return prisma.$transaction(async tx => {
    // Serialize additions for this user so duplicate checks and append order agree.
    await tx.$queryRaw`SELECT sub FROM local_users WHERE sub = ${userId} FOR UPDATE`;
    const include = { website: { include: { category: true } } };
    let websiteId: string;
    if (typeof input === "string") {
      const site = await tx.website.findUnique({
        where: { id: input, ownerId: null }, select: { id: true },
      });
      if (!site) return null;
      websiteId = site.id;
    } else {
      const existing = await tx.userWebsite.findFirst({
        where: { userId, website: { url: input.url } }, include,
      });
      if (existing) return existing;
      const site = await tx.website.create({
        data: { ...input, ownerId: userId, icon: "" },
      });
      websiteId = site.id;
    }
    const max = await tx.userWebsite.aggregate({
      where: { userId }, _max: { displayOrder: true },
    });
    return tx.userWebsite.upsert({
      where: { uq_user_website: { userId, websiteId } },
      create: { userId, websiteId, displayOrder: displayOrder ?? (max._max.displayOrder ?? -1) + 1 },
      update: {}, include,
    });
  });
};

/**
 * 从用户的个人列表中移除指定网站。
 * 若记录不存在，Prisma 会抛出 P2025 错误，由调用层处理。
 *
 * Redis 缓存失效：调用方应在此操作后删除 `user:websites:{userId}`。
 */
export const removeUserWebsite = async (userId: string, websiteId: string) => {
  return prisma.$transaction(async tx => {
    await tx.userWebsite.delete({
      where: { uq_user_website: { userId, websiteId } },
    });
    await tx.website.deleteMany({ where: { id: websiteId, ownerId: userId } });
  });
};

/**
 * 更新用户网站条目的个人设置（排序位置、置顶状态）。
 */
export const updateUserWebsite = async (
  userId: string,
  websiteId: string,
  data: { displayOrder?: number; isPinned?: boolean },
) => {
  return prisma.userWebsite.update({
    where: { uq_user_website: { userId, websiteId } },
    data,
    include: { website: { include: { category: true } } },
  });
};

/**
 * 批量更新用户网站列表的排列顺序（原子事务）。
 *
 * items 中只需包含顺序发生变化的条目，未包含的条目保持不变。
 * Redis 缓存失效：完成后删除 `user:websites:{userId}`。
 */
export const batchReorderUserWebsites = async (
  userId: string,
  items: { websiteId: string; displayOrder: number }[],
) => {
  return prisma.$transaction(
    items.map(({ websiteId, displayOrder }) =>
      prisma.userWebsite.update({
        where: { uq_user_website: { userId, websiteId } },
        data: { displayOrder },
      }),
    ),
  );
};

// Editing a catalog subscription replaces only this user's link with a private copy.
export const editPersonalWebsite = async (
  userId: string, websiteId: string, data: { name: string; url: string },
) => prisma.$transaction(async tx => {
  await tx.$queryRaw`SELECT sub FROM local_users WHERE sub = ${userId} FOR UPDATE`;
  const where = { uq_user_website: { userId, websiteId } };
  const include = { website: { include: { category: true } } };
  const current = await tx.userWebsite.findUniqueOrThrow({ where, include });
  const site = current.website;
  if (site.name === data.name && site.url === data.url) return current;
  const duplicate = await tx.userWebsite.findFirst({
    where: { userId, websiteId: { not: websiteId }, website: { url: data.url } },
  });
  if (duplicate) return null;
  if (site.ownerId === null) {
    return tx.userWebsite.update({
      where, include,
      data: { website: { create: {
        ...data, ownerId: userId, icon: data.url === site.url ? site.icon : "",
      } } },
    });
  }
  await tx.website.update({
    where: { id: websiteId, ownerId: userId },
    data: { ...data, icon: data.url === site.url ? site.icon : "" },
  });
  return tx.userWebsite.findUniqueOrThrow({ where, include });
});
