import { Router, type IRouter, type Request, type Response } from "express";
import multer from "multer";
import { eq } from "drizzle-orm";
import { db, sessionsTable, messagesTable } from "@workspace/db";
import {
  CreateSessionBody,
  GetSessionParams,
  ListMessagesParams,
  SendMessageParams,
  SendMessageBody,
  UpdateProgressParams,
  UpdateProgressBody,
  UploadFileParams,
} from "@workspace/api-zod";
import { openai, getConfig } from "../../lib/openai";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const CORRECT_TOKEN = "[CORRECT]";

// Appended to every system instruction so the model signals correct answers
const CORRECT_SIGNAL_INSTRUCTION = `

IMPORTANT BEHAVIORAL RULE: You are a Socratic tutor. You ask questions to guide the student. When a student's reply correctly answers a specific question YOU previously asked them, you MUST begin your response with the exact token ${CORRECT_TOKEN} followed by a single space. Do NOT use this token in any other situation — not when they ask you a question, not when they make a statement, only when they correctly answer one of YOUR questions. This token will be stripped before the student sees it.`;

// GET /chat/config
router.get("/chat/config", async (_req, res): Promise<void> => {
  const config = getConfig();
  res.json({
    assistantName: config.assistant_name,
    model: config.model,
    vectorStoreId: config.vector_store_id,
  });
});

// POST /chat/sessions
router.post("/chat/sessions", async (req, res): Promise<void> => {
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [session] = await db
    .insert(sessionsTable)
    .values({
      questionGoal: parsed.data.questionGoal ?? null,
      questionsAnswered: 0,
    })
    .returning();

  res.status(201).json(session);
});

// GET /chat/sessions/:id
router.get("/chat/sessions/:id", async (req, res): Promise<void> => {
  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(session);
});

// GET /chat/sessions/:id/messages
router.get("/chat/sessions/:id/messages", async (req, res): Promise<void> => {
  const params = ListMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.sessionId, params.data.id))
    .orderBy(messagesTable.createdAt);

  res.json(messages);
});

// POST /chat/sessions/:id/messages (SSE streaming)
router.post("/chat/sessions/:id/messages", async (req, res): Promise<void> => {
  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SendMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const sessionId = params.data.id;
  const { content, attachmentFileIds = [], imageDataUrls = [] } = body.data;
  const config = getConfig();

  // Fetch session for previous_response_id and current progress
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  // Save user message to DB
  await db.insert(messagesTable).values({
    sessionId,
    role: "user",
    content,
    citations: null,
  });

  // Set up SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    // Build user content parts — text plus any images
    type ContentPart =
      | { type: "input_text"; text: string }
      | { type: "input_image"; image_url: string };

    const contentParts: ContentPart[] = [{ type: "input_text", text: content }];
    for (const url of imageDataUrls) {
      contentParts.push({ type: "input_image", image_url: url });
    }

    const hasImages = imageDataUrls.length > 0;
    const hasAttachments = attachmentFileIds.length > 0;

    // Build the input message
    type UserMessage = {
      role: "user";
      content: string | ContentPart[];
      attachments?: Array<{ file_id: string; tools: Array<{ type: string }> }>;
    };

    const inputMessage: UserMessage = {
      role: "user",
      content: hasImages ? contentParts : content,
    };

    if (hasAttachments) {
      inputMessage.attachments = attachmentFileIds.map((fid) => ({
        file_id: fid,
        tools: [{ type: "file_search" }],
      }));
    }

    // Use array form when we have extra content or attachments; scalar string otherwise
    const inputPayload =
      hasImages || hasAttachments ? [inputMessage] : content;

    // System instructions with correct-answer signaling rule appended
    const instructions = config.assistant_instructions + CORRECT_SIGNAL_INSTRUCTION;

    // Determine model — use gpt-4o when images are present (vision capable)
    const model = hasImages ? "gpt-4o" : config.model;

    // Call OpenAI Responses API with streaming
    const stream = await openai.responses.create({
      model,
      instructions,
      input: inputPayload as Parameters<typeof openai.responses.create>[0]["input"],
      tools: [
        {
          type: "file_search",
          vector_store_ids: [config.vector_store_id],
        },
      ] as Parameters<typeof openai.responses.create>[0]["tools"],
      ...(session.previousResponseId
        ? { previous_response_id: session.previousResponseId }
        : {}),
      stream: true,
    });

    let fullText = "";
    let responseId = "";

    for await (const event of stream) {
      const eventType = (event as { type?: string }).type;

      if (eventType === "response.output_text.delta") {
        const delta = (event as { delta?: string }).delta ?? "";
        fullText += delta;
        sendEvent({ content: delta });
      }

      if (eventType === "response.completed") {
        const response = (event as { response?: { id?: string; output?: unknown[] } }).response;
        responseId = response?.id ?? "";

        // Detect whether this response is marking a correct answer
        const isCorrect = fullText.trimStart().startsWith(CORRECT_TOKEN);
        // Strip the token from the version stored in the DB so history is clean
        const cleanText = isCorrect
          ? fullText.trimStart().slice(CORRECT_TOKEN.length).trimStart()
          : fullText;

        // Extract citations
        type Annotation = { type: string; filename?: string; quote?: string };
        type ContentPartR = { type: string; annotations?: Annotation[] };
        type OutputItem = { type: string; content?: ContentPartR[] };

        const citations: Array<{ filename: string; quote: string | null }> = [];
        const output = (response?.output ?? []) as OutputItem[];
        for (const item of output) {
          if (item.type === "message") {
            for (const part of item.content ?? []) {
              if (part.type === "output_text") {
                for (const ann of part.annotations ?? []) {
                  if (ann.type === "file_citation" && ann.filename) {
                    const key = `${ann.filename}::${ann.quote ?? ""}`;
                    const exists = citations.some(
                      (c) => `${c.filename}::${c.quote ?? ""}` === key
                    );
                    if (!exists) {
                      citations.push({ filename: ann.filename, quote: ann.quote ?? null });
                    }
                  }
                }
              }
            }
          }
        }

        // Only increment questionsAnswered when the student answered correctly
        const newCount = isCorrect
          ? session.questionsAnswered + 1
          : session.questionsAnswered;

        // Achievement unlocks only on the threshold crossing
        const achievementUnlocked =
          isCorrect &&
          session.questionGoal != null &&
          session.questionsAnswered < session.questionGoal &&
          newCount >= session.questionGoal;

        // Update session
        await db
          .update(sessionsTable)
          .set({
            previousResponseId: responseId,
            questionsAnswered: newCount,
          })
          .where(eq(sessionsTable.id, sessionId));

        // Save clean assistant message (no [CORRECT] token)
        await db.insert(messagesTable).values({
          sessionId,
          role: "assistant",
          content: cleanText,
          citations: citations.length > 0 ? citations : null,
        });

        sendEvent({ done: true, citations, achievementUnlocked, correctAnswer: isCorrect });
      }
    }
  } catch (err) {
    req.log.error({ err }, "OpenAI streaming error");
    sendEvent({ error: "Failed to get response from AI", done: true });
  }

  res.end();
});

// PATCH /chat/sessions/:id/progress
router.patch("/chat/sessions/:id/progress", async (req, res): Promise<void> => {
  const params = UpdateProgressParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateProgressBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (body.data.questionGoal !== undefined) updateData.questionGoal = body.data.questionGoal;
  if (body.data.questionsAnswered !== undefined) updateData.questionsAnswered = body.data.questionsAnswered;

  const [session] = await db
    .update(sessionsTable)
    .set(updateData)
    .where(eq(sessionsTable.id, params.data.id))
    .returning();

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(session);
});

// POST /chat/sessions/:id/files (multipart — docs/PDFs → OpenAI files API)
router.post(
  "/chat/sessions/:id/files",
  upload.single("file"),
  async (req: Request & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    const params = UploadFileParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }

    try {
      const ab = req.file.buffer.buffer.slice(
        req.file.buffer.byteOffset,
        req.file.buffer.byteOffset + req.file.buffer.byteLength,
      ) as ArrayBuffer;
      const blob = new Blob([ab], { type: req.file.mimetype });
      const file = new File([blob], req.file.originalname, { type: req.file.mimetype });

      const uploaded = await openai.files.create({
        file,
        purpose: "assistants",
      });

      res.json({ fileId: uploaded.id, filename: req.file.originalname });
    } catch (err) {
      req.log.error({ err }, "File upload to OpenAI failed");
      res.status(500).json({ error: "File upload failed" });
    }
  }
);

export default router;
