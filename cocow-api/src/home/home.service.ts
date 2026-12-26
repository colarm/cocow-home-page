import prisma from "../prisma.js";
import type { Prisma } from "@prisma/client";
import { ensureUserWebsitesInitialized } from "../userWebsites/userWebsites.service.js";

export const fetchCategories = async () => {
  return prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
  });
};

type WebsiteListFilters = {
  categoryId?: string;
  featured?: boolean;
};

export const fetchWebsites = async (filters: WebsiteListFilters) => {
  const where: Prisma.WebsiteWhereInput = { ownerId: null };
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.featured) {
    where.isFeatured = true;
  }

  return prisma.website.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { category: true },
  });
};

export const fetchWebsiteById = async (id: string) => {
  return prisma.website.findUnique({
    where: { id, ownerId: null },
    include: { category: true },
  });
};

/**
 * 获取指定用户的个性化网站列表。
 *
 * - 首次登录时同步初始化个人列表（幂等），随后按用户自定义顺序返回。
 * - 排序规则：isPinned DESC → displayOrder ASC → createdAt ASC。
 */
export const fetchWebsitesForUser = async (
  userId: string,
  filters: WebsiteListFilters = {},
) => {
  // 同步初始化，避免"首次请求返回全局列表、随后返回个人列表"的不一致，
  // 也消除"登录后立即打开管理面板却看到空列表"的竞态。
  await ensureUserWebsitesInitialized(userId);

  const userWebsites = await prisma.userWebsite.findMany({
    where: { userId },
    orderBy: [
      { isPinned: "desc" },
      { displayOrder: "asc" },
      { createdAt: "asc" },
    ],
    include: {
      website: { include: { category: true } },
    },
  });

  let websites = userWebsites.map((uw) => uw.website);

  if (filters.categoryId) {
    websites = websites.filter((w) => w.categoryId === filters.categoryId);
  }
  if (filters.featured) {
    websites = websites.filter((w) => w.isFeatured === true);
  }

  return websites;
};

export const searchWebsitesByName = async (searchTerm: string) => {
  return prisma.website.findMany({
    where: {
      ownerId: null,
      name: { contains: searchTerm, mode: "insensitive" },
    },
    orderBy: [{ createdAt: "desc" }],
    include: { category: true },
  });
};
