import { Router } from "express";
import { darajaWebhook } from "../controllers/darajaController.js";

const router = Router();

router.post("/", darajaWebhook);

export default router;
