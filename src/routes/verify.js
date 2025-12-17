import { Router } from "express";
import { verify } from "../controllers/verifyController.js";
import { apiKeyMiddleware } from "../middleware/apiKey.js";

const router = Router();

// ✅ This applies the API key check before hitting the controller
router.post("/", apiKeyMiddleware, verify);

export default router;
