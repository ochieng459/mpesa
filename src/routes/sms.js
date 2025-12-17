// src/routes/sms.js
import { Router } from "express";
import { receiveSms } from "../controllers/smsController.js";
import { apiKeyMiddleware } from "../middleware/apiKey.js"; // ✅ fixed import path

const router = Router();

router.post("/", apiKeyMiddleware, receiveSms);

export default router;
