import { Router } from "express";
import validate from "../../middlewares/validate";
import { isLoggedIn, isLoggedOut } from "../../middlewares/verify";
import {
  changeMyPassword,
  login,
  logout,
  me,
  refresh,
  register,
  updateMe,
} from "./auth.controller";
import {
  changeMyPasswordSchema,
  getMeSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  updateMeSchema,
} from "./auth.validation";

const authRouter = Router();

authRouter.post("/register", isLoggedOut, validate(registerSchema), register);
authRouter.post("/login", isLoggedOut, validate(loginSchema), login);
authRouter.post("/refresh", validate(refreshTokenSchema), refresh);
authRouter.post("/logout", isLoggedIn, logout);
authRouter.get("/me", isLoggedIn, validate(getMeSchema), me);
authRouter.put("/me", isLoggedIn, validate(updateMeSchema), updateMe);
authRouter.patch(
  "/me/password",
  isLoggedIn,
  validate(changeMyPasswordSchema),
  changeMyPassword
);

export default authRouter;
