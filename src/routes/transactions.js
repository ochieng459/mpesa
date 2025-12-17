// src/routes/transactions.js
import { Router } from "express";
import { list } from "../controllers/transactionsController.js";
import { apiKeyMiddleware } from "../middleware/apiKey.js"; // ✅ fixed path

const router = Router();

router.get("/", apiKeyMiddleware, list);

export default router;
