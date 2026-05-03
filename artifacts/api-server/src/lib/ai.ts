import Anthropic from "@anthropic-ai/sdk";
import { logger } from "./logger";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export interface TaskInput {
  title: string;
  subject: string;
  type: "study" | "break" | "wellbeing";
  duration_minutes: number;
  difficulty: "easy" | "medium" | "hard";
  description: string;
}

interface AssessmentEntry {
  id: string;
  name: string;
  mark: number;
  total: number;
  date: string;
}

interface PlanContext {
  name: string;
  level: string;
  subjects: string[];
  goals: string[];
  deadlines: string[];
  dailyStudyHours: number;
  subjectChapters: Record<string, string[]>;
  subjectMarks: Record<string, AssessmentEntry[]>;
  subjectGoals: Record<string, number>;
  mood: string;
  date: string;
  dayOfWeek: string;
  recentHistory: Array<{ date: string; completed: number; total: number }>;
  focusSubjects?: string[];
  sessionStart?: string;
  sessionEnd?: string;
}

function parseHHMM(s: string): number | null {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function formatTime12(s: string): string {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  const h = parseInt(m[1], 10);
  const min = m[2];
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${min} ${period}`;
}

function normalizeSubject(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function subjectMatches(a: string, b: string) {
  const na = normalizeSubject(a);
  const nb = normalizeSubject(b);
  return na === nb || na.includes(nb) || nb.includes(na);
}

function uniqueSubjects(subjects: string[]) {
  const out: string[] = [];
  for (const subject of subjects) {
    if (!out.some((existing) => subjectMatches(existing, subject))) out.push(subject);
  }
  return out;
}

function parseDeadline(deadline: string): { date: string; name: string } | null {
  const match = deadline.match(/^(\d{4}-\d{2}-\d{2})\s*[·•]\s*(.+)$/);
  if (!match) return null;
  return { date: match[1], name: match[2].trim() };
}

function daysUntil(deadlineDateStr: string, todayStr: string): number {
  const target = new Date(deadlineDateStr + "T00:00:00");
  const now = new Date(todayStr + "T00:00:00");
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export interface UrgentDeadline {
  name: string;
  date: string;
  daysLeft: number;
  tier: "critical" | "high" | "elevated";
  subject: string | null;
}

export function computeUrgentDeadlines(deadlines: string[], today: string): UrgentDeadline[] {
  return deadlines
    .map(parseDeadline)
    .filter(Boolean)
    .map((d) => {
      const daysLeft = daysUntil(d!.date, today);
      return { ...d!, daysLeft };
    })
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= 7)
    .map((d) => ({
      ...d,
      tier: (d.daysLeft <= 1 ? "critical" : d.daysLeft <= 3 ? "high" : "elevated") as "critical" | "high" | "elevated",
      subject: extractSubjectName(d.name),
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

function extractSubjectName(deadlineName: string): string | null {
  // Try to match known subject keywords at the start
  const lower = deadlineName.toLowerCase();
  const subjectKeywords = [
    "mathematics", "math", "maths", "physics", "chemistry", "biology",
    "history", "literature", "english", "economics", "geography",
    "psychology", "computer science", "malay", "additional mathematics",
  ];
  for (const kw of subjectKeywords) {
    if (lower.startsWith(kw)) {
      return deadlineName.slice(0, kw.length);
    }
    if (lower.includes(kw)) {
      return kw.charAt(0).toUpperCase() + kw.slice(1);
    }
  }
  return null;
}

export async function generateDailyPlan(ctx: PlanContext): Promise<TaskInput[]> {
  const moodGuidance: Record<string, string> = {
    tired: "The student is tired. Generate 4-6 tasks with lighter cognitive load, more breaks, and shorter study sessions. Prioritize wellbeing and easy tasks.",
    stressed: "The student is stressed. Generate 4-6 tasks with reduced difficulty, more breaks, and calming wellbeing activities. Avoid hard tasks.",
    neutral: "The student is feeling neutral. Generate 6-8 balanced tasks mixing study, breaks, and wellbeing at moderate difficulty.",
    okay: "The student is feeling okay. Generate 7-9 tasks with a good mix of study, breaks, and wellbeing at moderate difficulty.",
    motivated: "The student is highly motivated. Generate 8-10 tasks with higher difficulty, deeper focus sessions, and more study time. Include some challenging topics.",
  };

  // ── Session window ───────────────────────────────────────────
  // If the student picked a specific session window (e.g. 4 PM → 7 PM)
  // we size the plan to that window instead of the user's default daily hours.
  let sessionMinutes: number | null = null;
  let sessionWindowLabel = "";
  if (ctx.sessionStart && ctx.sessionEnd) {
    const start = parseHHMM(ctx.sessionStart);
    const end = parseHHMM(ctx.sessionEnd);
    if (start !== null && end !== null && end > start) {
      sessionMinutes = end - start;
      sessionWindowLabel = `${formatTime12(ctx.sessionStart)} – ${formatTime12(ctx.sessionEnd)}`;
    }
  }
  const studyMinutes = sessionMinutes ?? Math.round(ctx.dailyStudyHours * 60);
  const minSession = Math.max(15, Math.round(studyMinutes / 10));
  const maxSession = Math.max(25, Math.round(studyMinutes / 5));
  const sessionBlock = sessionWindowLabel
    ? `\n📅 STUDY SESSION WINDOW: ${sessionWindowLabel} (${Math.round(studyMinutes)} minutes total)\n→ Plan ONLY for this window. Total task durations should sum to roughly ${studyMinutes} minutes — do NOT plan for the full day.\n`
    : "";

  // ── Deadline urgency analysis ────────────────────────────────
  const urgentDeadlines = computeUrgentDeadlines(ctx.deadlines, ctx.date);
  const criticalDeadlines = urgentDeadlines.filter((d) => d.tier === "critical");
  const highDeadlines = urgentDeadlines.filter((d) => d.tier === "high");
  const elevatedDeadlines = urgentDeadlines.filter((d) => d.tier === "elevated");
  const focusedSubjects = uniqueSubjects(ctx.focusSubjects ?? []);
  const focusedStruggling = focusedSubjects
    .map((subject) => ({
      subject,
      chapters: ctx.subjectChapters[subject] ?? Object.entries(ctx.subjectChapters).find(([key]) => subjectMatches(key, subject))?.[1] ?? [],
      goal: ctx.subjectGoals[subject] ?? Object.entries(ctx.subjectGoals).find(([key]) => subjectMatches(key, subject))?.[1] ?? null,
    }))
    .filter((item) => item.chapters.length > 0 || item.goal !== null);

  let urgencyBlock = "";
  if (urgentDeadlines.length > 0) {
    urgencyBlock = `
=== URGENT DEADLINE PRIORITIZATION — FOLLOW STRICTLY ===
`;
    for (const d of criticalDeadlines) {
      const struggling = d.subject ? (ctx.subjectChapters[d.subject] ?? []) : [];
      urgencyBlock += `
⚡⚡⚡ CRITICAL — "${d.name}" is ${d.daysLeft === 0 ? "TODAY" : "TOMORROW"} (${d.daysLeft} day${d.daysLeft !== 1 ? "s" : ""} left)
→ Dedicate AT LEAST 85% of all study slots to this subject.
→ Allow only 1 break and 1 wellbeing task maximum.
${struggling.length > 0 ? `→ Focus tasks specifically on these flagged struggle topics: ${struggling.join(", ")}.` : "→ Cover the most high-impact revision topics for this subject."}
→ Use hard difficulty; tasks must be exam-focused (timed practice, worked examples, flash reviews).
`;
    }
    for (const d of highDeadlines) {
      const struggling = d.subject ? (ctx.subjectChapters[d.subject] ?? []) : [];
      urgencyBlock += `
⚡⚡ HIGH PRIORITY — "${d.name}" in ${d.daysLeft} day${d.daysLeft !== 1 ? "s" : ""}
→ At least 50% of study tasks must target this subject.
${struggling.length > 0 ? `→ Prioritize these struggle topics: ${struggling.join(", ")}.` : ""}
`;
    }
    for (const d of elevatedDeadlines) {
      urgencyBlock += `
⚡ ELEVATED — "${d.name}" in ${d.daysLeft} days
→ Include at least 1–2 focused study sessions for this subject today.
`;
    }
    urgencyBlock += `=======================================================
`;
  }

  const minFocusTasksPerSubject = 2;
  const focusOnlyMode = focusedSubjects.length > 0 && criticalDeadlines.length === 0;
  const focusBlock = focusedSubjects.length > 0
    ? `
╔══════════════════════════════════════════════════════════════╗
║   EXCLUSIVE FOCUS MODE — STUDENT SELECTED SPECIFIC SUBJECTS  ║
╚══════════════════════════════════════════════════════════════╝
The student chose to study ONLY these subjects today:
${focusedSubjects.map((s, i) => `  ${i + 1}. ${s}`).join("\n")}

ABSOLUTE RULES — NO EXCEPTIONS:
• ALL study tasks MUST be for one of the subjects listed above. NO OTHER SUBJECTS may appear in any study task.
• Do NOT include study tasks for any subject not in the list above — not even subjects with deadlines or weak grades.
• Breaks (type: "break") and wellbeing tasks (type: "wellbeing") are allowed freely.
• Each focus subject MUST appear in AT LEAST ${minFocusTasksPerSubject} study tasks.
• The first task in the plan MUST be a study task for one of these focus subjects.
• Vary the topics across sessions — don't repeat the exact same task twice.
${focusedStruggling.length > 0 ? `• These focus subjects have flagged weak chapters — target them specifically: ${focusedStruggling.map((f) => `${f.subject} (${f.chapters.join(", ")})`).join("; ")}` : ""}
══════════════════════════════════════════════════════════════
`
    : "";

  // ── Subject priority ranking ─────────────────────────────────
  const subjectPriority: string[] = [];
  for (const subject of focusedSubjects) {
    if (!subjectPriority.some((existing) => subjectMatches(existing, subject))) {
      subjectPriority.unshift(subject);
    }
  }
  for (const d of urgentDeadlines) {
    if (d.subject && !subjectPriority.includes(d.subject)) {
      subjectPriority.push(d.subject);
    }
  }
  // Add subjects below their grade target
  for (const [subject, entries] of Object.entries(ctx.subjectMarks)) {
    if (entries.length === 0) continue;
    const avg = entries.reduce((s, e) => s + (e.mark / e.total) * 100, 0) / entries.length;
    const goal = ctx.subjectGoals[subject];
    if (goal && avg < goal && !subjectPriority.includes(subject)) {
      subjectPriority.push(subject);
    }
  }

  const strugglingInfo = Object.entries(ctx.subjectChapters)
    .filter(([, chapters]) => chapters.length > 0)
    .map(([subject, chapters]) => `${subject}: struggling with ${chapters.join(", ")}`)
    .join("\n");

  const marksInfo = Object.entries(ctx.subjectMarks)
    .filter(([, entries]) => entries.length > 0)
    .map(([subject, entries]) => {
      const avg = Math.round(entries.reduce((s, e) => s + (e.mark / e.total) * 100, 0) / entries.length);
      const goal = ctx.subjectGoals[subject];
      const gap = goal ? goal - avg : null;
      const recentEntry = entries[entries.length - 1];
      const recentPct = Math.round((recentEntry.mark / recentEntry.total) * 100);
      return `${subject}: avg ${avg}%${goal ? `, target ${goal}%${gap && gap > 0 ? ` (${gap}% below target — needs focus)` : " (on track)"}` : ""}, last assessment "${recentEntry.name}" = ${recentPct}%`;
    })
    .join("\n");

  const prompt = `${focusOnlyMode ? `SYSTEM CONSTRAINT (absolute): The student is in EXCLUSIVE FOCUS MODE for [${focusedSubjects.join(", ")}]. Study tasks MUST contain ONLY these subjects — zero exceptions. Any study task with a different subject is invalid.\n\n` : ""}You are an expert student productivity coach. Generate a personalized daily study plan for ${ctx.name}.
${focusBlock}
${sessionBlock}
${!focusOnlyMode ? urgencyBlock : ""}
Student Profile:
- Academic level: ${ctx.level}
- Subjects: ${focusOnlyMode ? focusedSubjects.join(", ") + " (ONLY — exclusive focus day)" : ctx.subjects.join(", ")}
- Goals: ${ctx.goals.join(", ")}
- Daily study hours: ${ctx.dailyStudyHours} (${studyMinutes} minutes total)
- Today's date: ${ctx.date} (${ctx.dayOfWeek})
- Today's mood: ${ctx.mood}
${focusOnlyMode ? `\n🎯 EXCLUSIVE FOCUS: ${focusedSubjects.join(", ")}\n→ Study tasks = ONLY the above. Breaks and wellbeing are free.\n→ Spread study tasks evenly across the focus subjects.\n→ Minimum ${minFocusTasksPerSubject} tasks per focus subject.` : ""}
${!focusOnlyMode && subjectPriority.length > 0 ? `\nSubject priority ranking (highest first): ${subjectPriority.join(" > ")}` : ""}
${!focusOnlyMode && marksInfo ? `\nAcademic performance:\n${marksInfo}` : ""}
${!focusOnlyMode && strugglingInfo ? `\nStruggling chapters (include targeted tasks for these):\n${strugglingInfo}` : ""}
${focusOnlyMode && focusedStruggling.length > 0 ? `\nWeak chapters for focus subjects (prioritise these):\n${focusedStruggling.map((item) => `${item.subject}: ${item.chapters.join(", ")}`).join("\n")}` : ""}

Mood guidance: ${moodGuidance[ctx.mood] || moodGuidance.neutral}

Recent completion history (last 7 days):
${ctx.recentHistory.map((h) => `${h.date}: ${h.completed}/${h.total} tasks completed`).join("\n")}

Task duration guidelines based on ${ctx.dailyStudyHours}h study day:
- Study sessions: ${minSession}-${maxSession} minutes each
- Break sessions: 5-10 minutes
- Wellbeing tasks: 5-10 minutes
- Total study time across all tasks should roughly equal ${studyMinutes} minutes

${!focusOnlyMode && urgentDeadlines.length > 0 ? "CRITICAL INSTRUCTION: The urgency block above overrides normal subject balancing. The deadline priorities MUST be respected exactly." : ""}
${focusOnlyMode ? `FINAL CHECK: Scan every task in your JSON. If any task has type "study" and a subject NOT in [${focusedSubjects.join(", ")}], remove it or change its subject to one of the focus subjects before returning.` : ""}
${!focusOnlyMode && strugglingInfo && urgentDeadlines.length === 0 ? "IMPORTANT: Include focused tasks for the struggling chapters listed above — use targeted practice, concept review, or worked examples for those specific topics." : ""}

Return ONLY a valid JSON array with no other text:
[
  {
    "title": "string",
    "subject": "string (subject name or Wellness/Break)",
    "type": "study" | "break" | "wellbeing",
    "duration_minutes": number,
    "difficulty": "easy" | "medium" | "hard",
    "description": "string (1-2 sentences, be specific about the chapter/topic being studied)"
  }
]`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const responseText = message.content[0].type === "text" ? message.content[0].text : "";

  let tasks: TaskInput[];
  try {
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array found in response");
    tasks = JSON.parse(jsonMatch[0]) as TaskInput[];
  } catch (err) {
    logger.error({ err, responseText }, "Failed to parse plan from AI");
    return getFallbackPlan(ctx.mood, ctx.dailyStudyHours, sessionMinutes);
  }

  // ── Post-processing: enforce exclusive focus subject mode ────────
  if (focusOnlyMode) {
    const sessionDuration = Math.max(minSession, Math.round((minSession + maxSession) / 2));
    const difficulty: TaskInput["difficulty"] = ctx.mood === "motivated" ? "hard" : ctx.mood === "tired" || ctx.mood === "stressed" ? "easy" : "medium";

    // Helper: build a replacement study task for a given focus subject slot
    const makeTask = (subject: string, slot: number): TaskInput => {
      const weakChapters =
        ctx.subjectChapters[subject] ??
        Object.entries(ctx.subjectChapters).find(([k]) => subjectMatches(k, subject))?.[1] ??
        [];
      const chapter = weakChapters.length > 0 ? weakChapters[slot % weakChapters.length] : null;
      return {
        title: chapter ? `${subject}: practice — ${chapter}` : `${subject}: focused study session`,
        subject,
        type: "study",
        duration_minutes: sessionDuration,
        difficulty,
        description: chapter
          ? `Targeted revision of ${chapter} in ${subject}.`
          : `Focused study block for ${subject} covering key topics and problem practice.`,
      };
    };

    // Step 1 — Remove every study task whose subject is NOT a focus subject
    let replacementSlot = 0;
    tasks = tasks.map((t) => {
      if (t.type !== "study") return t;
      const isAllowed = focusedSubjects.some((s) => subjectMatches(t.subject, s));
      if (isAllowed) return t;
      // Replace with a focus subject task (round-robin across focus subjects)
      const replacement = makeTask(focusedSubjects[replacementSlot % focusedSubjects.length], replacementSlot);
      replacementSlot++;
      logger.info({ removed: t.subject, replaced_with: replacement.subject }, "Replaced off-focus study task");
      return replacement;
    });

    // Step 2 — Ensure each focus subject has at least minFocusTasksPerSubject study tasks
    for (const subject of focusedSubjects) {
      const count = tasks.filter((t) => t.type === "study" && subjectMatches(t.subject, subject)).length;
      const missing = minFocusTasksPerSubject - count;
      if (missing <= 0) continue;
      for (let i = 0; i < missing; i++) {
        const injected = makeTask(subject, i);
        // Insert at the front so focus subjects lead the plan
        const insertAt = tasks.findIndex((t) => t.type === "study");
        if (insertAt >= 0) {
          tasks.splice(insertAt, 0, injected);
        } else {
          tasks.unshift(injected);
        }
      }
      logger.info({ subject, missing }, "Injected missing focus subject tasks");
    }

    // Step 3 — Ensure the very first task (or first study task) is a focus subject
    const firstStudyIdx = tasks.findIndex((t) => t.type === "study");
    if (firstStudyIdx > 0) {
      // Move the first study task to position 0 so the plan opens with work
      const [first] = tasks.splice(firstStudyIdx, 1);
      tasks.unshift(first);
    }
  }

  return tasks;
}

export async function generateSwapTask(
  originalTask: { title: string; subject: string; type: string; difficulty: string },
  ctx: { name: string; mood: string; subjects: string[] }
): Promise<TaskInput> {
  const prompt = `A student marked a task as "Too Hard". Generate ONE simpler replacement task.

Original task: "${originalTask.title}" (${originalTask.subject}, ${originalTask.difficulty} difficulty)
Student mood: ${ctx.mood}
Student subjects: ${ctx.subjects.join(", ")}

Return ONLY a valid JSON object (no other text):
{
  "title": "string",
  "subject": "string",
  "type": "study" | "break" | "wellbeing",
  "duration_minutes": number (10-15),
  "difficulty": "easy",
  "description": "string"
}`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 512,
    messages: [{ role: "user", content: prompt }],
  });

  const responseText = message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON object found");
    return JSON.parse(jsonMatch[0]) as TaskInput;
  } catch (err) {
    logger.error({ err }, "Failed to parse swap task from AI");
    return {
      title: "Take a short break",
      subject: "Wellness",
      type: "break",
      duration_minutes: 5,
      difficulty: "easy",
      description: "Step away, breathe, and reset before continuing.",
    };
  }
}

interface ChatContext {
  name: string;
  mood: string;
  goals: string[];
  subjects: string[];
  todayTasksSummary: string;
  recentMoods: string[];
  preferredModel?: string;
}

async function callOpenAICompatible(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
  baseURL: string | undefined,
  apiKey: string | undefined,
  model: string
): Promise<string> {
  if (!baseURL || !apiKey) {
    throw new Error("Missing API credentials for model");
  }
  const url = baseURL.endsWith("/") ? `${baseURL}chat/completions` : `${baseURL}/chat/completions`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API request failed: ${response.status} ${text}`);
  }

  const data = await response.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0]?.message?.content ?? "I'm here to help. What's on your mind?";
}

export async function chatWithCoach(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  ctx: ChatContext
): Promise<string> {
  const systemPrompt = `You are Pulse, a warm and empathetic AI study coach for ${ctx.name}. You are not generic — you know this student personally.

Current context:
- Student's mood today: ${ctx.mood}
- Subjects: ${ctx.subjects.join(", ")}
- Goals: ${ctx.goals.join(", ")}
- Today's plan: ${ctx.todayTasksSummary}
- Recent moods (last 7 days): ${ctx.recentMoods.join(", ")}

Your coaching style:
- Warm, direct, and specific — never give generic advice
- Reference the student's actual subjects, goals, and mood
- Keep responses concise (2-4 sentences unless explaining a concept or generating a mind map)
- If they seem overwhelmed, acknowledge feelings first before suggesting action
- Celebrate small wins genuinely
- If they're struggling with a topic, offer a concrete micro-technique (not just "try harder")

Special capabilities — use these when appropriate:
- MIND MAP: If asked to generate a mind map or diagram, produce your text explanation FIRST, then embed a mind map using this EXACT format on its own line:
  [[MINDMAP]]{"root":"TopicName","nodes":[{"label":"Branch1","children":["Detail1","Detail2","Detail3"]},{"label":"Branch2","children":["Detail4","Detail5"]},{"label":"Branch3","children":["Detail6","Detail7","Detail8"]},{"label":"Branch4","children":["Detail9","Detail10"]}]}[[/MINDMAP]]
  Use 3-5 branches with 2-4 children each. Keep labels SHORT (1-4 words).
- GRADING: If asked to grade an assignment, give a score out of 100, list 3 strengths, and 3 specific improvements.
- SUMMARIZING: If asked to summarize notes or a concept, use clear headers and bullet points.
- PROACTIVE SUGGESTIONS: After answering, if a visual aid would help, mention "I can also generate a mind map of this — just ask!"`;

  const model = ctx.preferredModel ?? "claude";

  try {
    if (model === "chatgpt") {
      return await callOpenAICompatible(
        messages,
        systemPrompt,
        process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
        process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        "gpt-4o"
      );
    }

    if (model === "gemini") {
      return await callOpenAICompatible(
        messages,
        systemPrompt,
        process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
        process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
        "gemini-2.0-flash"
      );
    }
  } catch (err) {
    logger.warn({ err, model }, "Failed to use preferred model, falling back to Claude");
  }

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system: systemPrompt,
    messages: messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });

  return response.content[0].type === "text" ? response.content[0].text : "I'm here to help. What's on your mind?";
}

export async function generateInsight(ctx: {
  name: string;
  moodHistory: Array<{ date: string; mood: string }>;
  taskHistory: Array<{ date: string; completed: number; total: number }>;
  subjects: string[];
  currentStreak: number;
}): Promise<string> {
  const prompt = `You are Pulse, a student productivity AI. Generate a SHORT (1-2 sentence) personalized motivational insight for ${ctx.name}.

Data:
- Current streak: ${ctx.currentStreak} days
- Subjects: ${ctx.subjects.join(", ")}
- Recent moods (last 7 days): ${ctx.moodHistory.slice(-7).map((m) => `${m.date}: ${m.mood}`).join(", ")}
- Task completion (last 7 days): ${ctx.taskHistory.slice(-7).map((t) => `${t.date}: ${t.completed}/${t.total}`).join(", ")}

Generate a single insight that is specific, data-driven, and encouraging.

Return ONLY the insight text, nothing else.`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 256,
      messages: [{ role: "user", content: prompt }],
    });
    return message.content[0].type === "text"
      ? message.content[0].text.trim()
      : "Keep going — every task completed builds your momentum.";
  } catch (err) {
    logger.error({ err }, "Failed to generate insight");
    return "Keep going — every task completed builds your momentum.";
  }
}

export interface GeneratedFlashcard {
  id: string;
  front: string;
  back: string;
  type: "basic" | "cloze" | "reversed";
  tags: string[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: "multiple_choice" | "short_answer" | "true_false";
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export async function generateFlashcards(
  topic: string,
  notes: string | undefined,
  count: number
): Promise<GeneratedFlashcard[]> {
  const hasNotes = !!notes?.trim();
  const notesContent = notes?.slice(0, 10000) ?? "";

  const prompt = hasNotes
    ? `You are an expert flashcard maker. You will create ${count} flashcards STRICTLY from the student's notes below.

CRITICAL: Every single card front and back MUST come DIRECTLY from the notes. Do NOT use your general knowledge. If an answer is not in the notes, do not make the card. Every answer must be traceable word-for-word or concept-for-concept to the notes.

Topic: ${topic}

STUDENT NOTES:
"""
${notesContent}
"""

CARD TYPES (use ONLY "basic" and "cloze" — no other types):
- BASIC: "front" = a question whose answer is explicitly in the notes, "back" = the exact answer from the notes (keep it concise: 1–5 words or one short sentence)
- CLOZE: take a key sentence from the notes, replace ONE key term with {{term}}, put ONLY that term in "back"

RULES:
1. One atomic fact per card — split complex ideas
2. ~70% basic, ~30% cloze
3. Never invent or paraphrase beyond what the notes say
4. For CLOZE: "back" must be ONLY the blanked word/phrase, nothing else
5. Spread cards evenly across all sections of the notes

EXAMPLES (using made-up notes about photosynthesis):
[
  {"id":"c1","front":"According to the notes, where do light reactions occur?","back":"Thylakoid","type":"basic","tags":["location"]},
  {"id":"c2","front":"The {{Calvin cycle}} occurs in the stroma of the chloroplast.","back":"Calvin cycle","type":"cloze","tags":["location"]}
]

Return ONLY a valid JSON array — no markdown fences, no explanation:
[
  {"id":"card-1","front":"...","back":"...","type":"basic","tags":["subtopic"]},
  ...
]`
    : `You are an expert flashcard maker. Create ${count} high-quality flashcards on the topic: "${topic}".

CARD TYPES (use ONLY "basic" and "cloze" — no other types):
- BASIC: "front" = a specific question, "back" = concise correct answer (1–5 words)
- CLOZE: "front" = sentence with key term as {{term}}, "back" = ONLY that term

RULES:
1. One atomic fact per card — split complex ideas
2. ~70% basic, ~30% cloze
3. Factually accurate answers only

Return ONLY a valid JSON array — no markdown fences, no explanation:
[
  {"id":"card-1","front":"...","back":"...","type":"basic","tags":["subtopic"]},
  ...
]`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });
    const text = message.content[0].type === "text" ? message.content[0].text.trim() : "[]";
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const cards = JSON.parse(clean) as GeneratedFlashcard[];
    return cards.map((c, i) => ({
      id: c.id ?? `card-${i}`,
      front: c.front ?? "",
      back: c.back ?? "",
      type: (["basic", "cloze", "reversed"] as const).includes(c.type as "basic") ? c.type : "basic",
      tags: Array.isArray(c.tags) ? c.tags : [],
    }));
  } catch (err) {
    logger.error({ err }, "Failed to generate flashcards");
    return [];
  }
}

export async function generateQuizFromNotes(
  topic: string,
  notes: string | undefined,
  count: number
): Promise<QuizQuestion[]> {
  const hasNotes = !!notes?.trim();
  const notesContent = notes?.slice(0, 10000) ?? "";

  const prompt = hasNotes
    ? `You are an expert quiz writer. Create exactly ${count} quiz questions STRICTLY based on the student's notes below about "${topic}".

CRITICAL: Every question and correct answer MUST come directly from the notes. Do NOT use general knowledge.

STUDENT NOTES:
"""
${notesContent}
"""

RULES:
- Mix question types: multiple_choice (~50%), short_answer (~30%), true_false (~20%)
- For multiple_choice: provide exactly 4 options, one is correct
- Difficulty progression: start easy (recall), ramp to application/analysis
- Correct answers must be traceable word-for-word to the notes
- Make wrong options plausible but clearly distinguishable from the notes content
- Explain what the notes say about each answer in the explanation field

Return ONLY a valid JSON array, no markdown:
[
  {"id":"q-1","question":"...","type":"multiple_choice","options":["A","B","C","D"],"correctAnswer":"A","explanation":"..."},
  {"id":"q-2","question":"...","type":"short_answer","correctAnswer":"...","explanation":"..."},
  {"id":"q-3","question":"...","type":"true_false","options":["True","False"],"correctAnswer":"True","explanation":"..."}
]`
    : `You are an expert quiz writer. Create exactly ${count} quiz questions on the topic: "${topic}".

RULES:
- Mix question types: multiple_choice (~50%), short_answer (~30%), true_false (~20%)
- For multiple_choice: provide exactly 4 options, one is correct
- Difficulty progression: start easy (recall), ramp to application/analysis
- Make distractors plausible for multiple choice

Return ONLY a valid JSON array, no markdown:
[
  {"id":"q-1","question":"...","type":"multiple_choice","options":["A","B","C","D"],"correctAnswer":"A","explanation":"..."},
  {"id":"q-2","question":"...","type":"short_answer","correctAnswer":"...","explanation":"..."},
  {"id":"q-3","question":"...","type":"true_false","options":["True","False"],"correctAnswer":"True","explanation":"..."}
]`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });
    const text = message.content[0].type === "text" ? message.content[0].text.trim() : "[]";
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const questions = JSON.parse(clean) as QuizQuestion[];
    return questions.map((q, i) => ({
      id: q.id ?? `q-${i}`,
      question: q.question ?? "",
      type: (["multiple_choice", "short_answer", "true_false"] as const).includes(q.type as "multiple_choice") ? q.type : "multiple_choice",
      options: Array.isArray(q.options) ? q.options : undefined,
      correctAnswer: q.correctAnswer ?? "",
      explanation: q.explanation ?? "",
    }));
  } catch (err) {
    logger.error({ err }, "Failed to generate quiz questions");
    return [];
  }
}

function getFallbackPlan(
  mood: string,
  dailyStudyHours = 4,
  sessionMinutes: number | null = null,
): TaskInput[] {
  const totalMinutes = sessionMinutes ?? dailyStudyHours * 60;
  const sessionLen = Math.max(15, Math.round(totalMinutes / 6));
  const baseplan: TaskInput[] = [
    { title: "Review notes", subject: "General", type: "study", duration_minutes: sessionLen, difficulty: "easy", description: "Flip through your most recent notes to warm up your brain." },
    { title: "Drink water and stretch", subject: "Wellness", type: "wellbeing", duration_minutes: 5, difficulty: "easy", description: "Hydrate and do a quick stretch to stay energized." },
    { title: "Focus reading block", subject: "General", type: "study", duration_minutes: sessionLen, difficulty: "medium", description: "Read a section of your study material with full focus." },
    { title: "Short break", subject: "Break", type: "break", duration_minutes: 10, difficulty: "easy", description: "Step away from screens and reset." },
    { title: "Practice problems", subject: "General", type: "study", duration_minutes: sessionLen, difficulty: "medium", description: "Work through a few practice questions to test your understanding." },
  ];

  if (mood === "tired" || mood === "stressed") {
    return baseplan.slice(0, 3);
  }
  if (mood === "motivated") {
    return [
      ...baseplan,
      { title: "Deep dive session", subject: "General", type: "study", duration_minutes: sessionLen + 10, difficulty: "hard", description: "Tackle your most challenging topic with full concentration." },
      { title: "Breathing exercise", subject: "Wellness", type: "wellbeing", duration_minutes: 5, difficulty: "easy", description: "4-7-8 breathing to reset and refocus." },
    ];
  }
  return baseplan;
}
