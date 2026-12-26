import prisma from "../prisma.js";

export type WebsiteCreateInput = {
  name: string;
  url: string;
  icon: string;
  categoryId: string;
  isFeatured: boolean;
};

export type WebsiteUpdateInput = Partial<WebsiteCreateInput>;

/**
 * 获取全部全局网站（含分类信息），按创建时间倒序。
 * 供管理员管理界面使用。
 */
export const listWebsites = async () => {
  return prisma.website.findMany({
    where: { ownerId: null },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });
};

export const createWebsite = async (data: WebsiteCreateInput) => {
  return prisma.website.create({
    data,
    include: { category: true },
  });
};

export const updateWebsite = async (id: string, data: WebsiteUpdateInput) => {
  return prisma.website.update({
    where: { id, ownerId: null },
    data,
    include: { category: true },
  });
};

/**
 * 删除网站。schema 中 user_websites 的 onDelete: Cascade 会同步
 * 清掉所有用户个人列表里的该网站关联。
 */
export const deleteWebsite = async (id: string) => {
  return prisma.website.delete({ where: { id, ownerId: null } });
};
