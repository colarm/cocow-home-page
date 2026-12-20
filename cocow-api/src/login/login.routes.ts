import { Router } from "express";
import { ssoRedirect, ssoCallbackPost, ssoLogout } from "./login.controller.js";
import { requireAuth } from "../auth/auth.middleware.js";

const router = Router();

router.get("/session", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Returns { url } — frontend redirects browser to SSO consent page
router.get("/sso", ssoRedirect);

// Accepts { code } from frontend, exchanges with sso-server, sets HttpOnly cookie, returns { user }
router.post("/callback", ssoCallbackPost);

// Clears the auth_token HttpOnly cookie
router.post("/logout", ssoLogout);

export default router;
