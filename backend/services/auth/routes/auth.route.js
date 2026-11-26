import express from "express";
import { login, logout, useInterviewCoins } from "../controllers/auth.controller.js";




const authRouter = express.Router();

authRouter.post("/login",login);

authRouter.get("/logout",logout)

authRouter.post(
  "/use-coins",
  useInterviewCoins
);

export default authRouter;