import prisma from "../prisma.js";

export type CategoryCreateInput = {
  name: string;
  icon: string;
  sortOrder: number;
};

export type CategoryUpdateInput = Partial<CategoryCreateInput>;

/** 分类下仍有网站，不允许删除 */
export class CategoryNotEmptyError extends Error {
  constructor() {
    super("Category is not empty");
    this.name = "CategoryNotEmptyError";
  }
}

export const listCategories = async () => {
  return prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
  });
};

export const createCategory = async (data: CategoryCreateInput) => {
  return prisma.category.create({ data });
};

export const updateCategory = async (id: string, data: CategoryUpdateInput) => {
  return prisma.category.update({ where: { id }, data });
};

/**
 * 删除分类。schema 中 websites.categoryId 为 onDelete: Cascade，
 * 直接删除会连带删掉该分类下的所有网站，因此在删除前加护栏：
 * 若分类下仍有网站则抛 CategoryNotEmptyError，由调用层返回 409。
 */
export const deleteCategory = async (id: string) => {
  const websiteCount = await prisma.website.count({ where: { categoryId: id } });
  if (websiteCount > 0) {
    throw new CategoryNotEmptyError();
  }
  return prisma.category.delete({ where: { id } });
};
