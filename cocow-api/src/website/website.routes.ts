import { Router } from "express";
import { requireRole } from "../auth/auth.middleware.js";
import {
  addWebsite,
  editWebsite,
  listAllWebsites,
  removeWebsite,
} from "./website.controller.js";

const router = Router();

// 全局网站 CRUD，仅 ADMIN 可访问
router.use(requireRole("ADMIN"));

router.get("/", listAllWebsites);
router.post("/", addWebsite);
router.patch("/:id", editWebsite);
router.delete("/:id", removeWebsite);

export default router;
