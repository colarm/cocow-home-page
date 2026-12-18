import type { Request, Response } from "express";
import {
  CategoryNotEmptyError,
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type CategoryCreateInput,
  type CategoryUpdateInput,
} from "./category.service.js";

const MAX_NAME_LENGTH = 100;
const MAX_ICON_LENGTH = 100;

// GET /
export const listAllCategories = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    const categories = await listCategories();
    res.json(categories);
  } catch (error) {
    console.error("Error listing categories:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /
export const addCategory = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const icon = typeof body.icon === "string" ? body.icon.trim() : "";
  const sortOrder =
    typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;

  if (!name || name.length > MAX_NAME_LENGTH) {
    res.status(400).json({ error: '"name" is required (max 100 chars)' });
    return;
  }
  if (!icon || icon.length > MAX_ICON_LENGTH) {
    res.status(400).json({ error: '"icon" is required (max 100 chars)' });
    return;
  }

  const data: CategoryCreateInput = { name, icon, sortOrder };

  try {
    const category = await createCategory(data);
    res.status(201).json(category);
  } catch (error) {
    console.error("Error creating category:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PATCH /:id
export const editCategory = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const id = req.params["id"];
  if (typeof id !== "string") {
    res.status(400).json({ error: 'Parameter "id" is required' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const data: CategoryUpdateInput = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > MAX_NAME_LENGTH) {
      res.status(400).json({ error: '"name" must be 1-100 chars' });
      return;
    }
    data.name = name;
  }
  if (typeof body.icon === "string") {
    const icon = body.icon.trim();
    if (!icon || icon.length > MAX_ICON_LENGTH) {
      res.status(400).json({ error: '"icon" must be 1-100 chars' });
      return;
    }
    data.icon = icon;
  }
  if (typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder)) {
    data.sortOrder = body.sortOrder;
  }

  if (Object.keys(data).length === 0) {
    res.status(400).json({ error: "No valid fields to update" });
    return;
  }

  try {
    const category = await updateCategory(id, data);
    res.json(category);
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      res.status(404).json({ error: "category_not_found" });
      return;
    }
    console.error("Error updating category:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// DELETE /:id
export const removeCategory = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const id = req.params["id"];
  if (typeof id !== "string") {
    res.status(400).json({ error: 'Parameter "id" is required' });
    return;
  }

  try {
    await deleteCategory(id);
    res.status(204).send();
  } catch (error) {
    if (error instanceof CategoryNotEmptyError) {
      res.status(409).json({ error: "category_not_empty" });
      return;
    }
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      res.status(404).json({ error: "category_not_found" });
      return;
    }
    console.error("Error deleting category:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
