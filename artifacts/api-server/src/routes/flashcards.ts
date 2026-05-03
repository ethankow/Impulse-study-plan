import { Router, type IRouter } from "express";
import { GenerateQuizBody } from "@workspace/api-zod";
import { generateFlashcards, generateQuizFromNotes } from "../lib/ai";

const router: IRouter = Router();

router.post("/flashcards/generate", async (req, res): Promise<void> => {
  const parsed = GenerateQuizBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { topic, notes, count } = parsed.data;
  const cards = await generateFlashcards(topic, notes ?? undefined, Math.min(count, 40));
  res.json(cards);
});

router.post("/flashcards/quiz", async (req, res): Promise<void> => {
  const parsed = GenerateQuizBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { topic, notes, count } = parsed.data;
  const questions = await generateQuizFromNotes(topic, notes ?? undefined, Math.min(count, 20));
  res.json(questions);
});

export default router;
