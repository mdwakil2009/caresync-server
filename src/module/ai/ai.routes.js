
import express from "express";
import { chatWithAI } from "./ai.controller.js";

const router = express.Router();

// AI Chat API
router.post("/chat", chatWithAI);

export default router;
