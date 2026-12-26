import type { Request, Response } from "express";
import {
  createWebsite,
  deleteWebsite,
  listWebsites,
  updateWebsite,
  type WebsiteCreateInput,
  type WebsiteUpdateInput,
} from "./website.service.js";

const MAX_NAME_LENGTH = 100;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isValidUrl = (value: string): boolean => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const isUuid = (value: string): boolean => UUID_RE.test(value);

// GET /
export const listAllWebsites = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    const websites = await listWebsites();
    res.json(websites);
  } catch (error) {
    console.error("Error listing websites:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /
export const addWebsite = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const url = typeof body.url === "string" ? body.url.trim() : "";
  const categoryId = typeof body.categoryId === "string" ? body.categoryId : "";
  const icon = typeof body.icon === "string" ? body.icon : "";
  const isFeatured = body.isFeatured === true;

  if (!name || name.length > MAX_NAME_LENGTH) {
    res.status(400).json({ error: '"name" is required (max 100 chars)' });
    return;
  }
  if (!url || !isValidUrl(url)) {
    res
      .status(400)
      .json({ error: '"url" is required and must be a valid absolute URL' });
    return;
  }
  if (!categoryId || !isUuid(categoryId)) {
    res.status(400).json({ error: '"categoryId" is required (UUID)' });
    return;
  }

  const data: WebsiteCreateInput = {
    name,
    url,
    icon,
    categoryId,
    isFeatured,
  };

  try {
    const website = await createWebsite(data);
    res.status(201).json(website);
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2003") {
      res.status(400).json({ error: "category_not_found" });
      return;
    }
    console.error("Error creating website:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PATCH /:id
export const editWebsite = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const id = req.params["id"];
  if (typeof id !== "string") {
    res.status(400).json({ error: 'Parameter "id" is required' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const data: WebsiteUpdateInput = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > MAX_NAME_LENGTH) {
      res.status(400).json({ error: '"name" must be 1-100 chars' });
      return;
    }
    data.name = name;
  }
  if (typeof body.url === "string") {
    const url = body.url.trim();
    if (!url || !isValidUrl(url)) {
      res.status(400).json({ error: '"url" must be a valid absolute URL' });
      return;
    }
    data.url = url;
  }
  if (typeof body.icon === "string") {
    data.icon = body.icon;
  }
  if (typeof body.categoryId === "string") {
    if (!isUuid(body.categoryId)) {
      res.status(400).json({ error: '"categoryId" must be a UUID' });
      return;
    }
    data.categoryId = body.categoryId;
  }
  if (typeof body.isFeatured === "boolean") {
    data.isFeatured = body.isFeatured;
  }

  if (Object.keys(data).length === 0) {
    res.status(400).json({ error: "No valid fields to update" });
    return;
  }

  try {
    const website = await updateWebsite(id, data);
    res.json(website);
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      res.status(404).json({ error: "website_not_found" });
      return;
    }
    if (prismaError?.code === "P2003") {
      res.status(400).json({ error: "category_not_found" });
      return;
    }
    console.error("Error updating website:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// DELETE /:id
export const removeWebsite = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const id = req.params["id"];
  if (typeof id !== "string") {
    res.status(400).json({ error: 'Parameter "id" is required' });
    return;
  }

  try {
    await deleteWebsite(id);
    res.status(204).send();
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      res.status(404).json({ error: "website_not_found" });
      return;
    }
    console.error("Error deleting website:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
