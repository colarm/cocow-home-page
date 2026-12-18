import { Router } from "express";
import { requireRole } from "../auth/auth.middleware.js";
import {
  addCategory,
  editCategory,
  listAllCategories,
  removeCategory,
} from "./category.controller.js";

const router = Router();

// 全局分类 CRUD，仅 ADMIN 可访问
router.use(requireRole("ADMIN"));

router.get("/", listAllCategories);
router.post("/", addCategory);
router.patch("/:id", editCategory);
router.delete("/:id", removeCategory);

export default router;
