import { Router, type IRouter } from "express";
import { GenerateQuizBody } from "@workspace/api-zod";
import { generateQuizFromNotes } from "../lib/ai";

const router: IRouter = Router();

router.post("/quiz/generate", async (req, res): Promise<void> => {
  const parsed = GenerateQuizBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { topic, notes, count = 10 } = parsed.data;
  const questions = await generateQuizFromNotes(topic, notes ?? undefined, Math.min(count, 30));
  res.json(questions);
});

export default router;
