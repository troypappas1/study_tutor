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
import { logger } from "../../lib/logger";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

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
  const { content, attachmentFileIds = [] } = body.data;
  const config = getConfig();

  // Fetch session for previous_response_id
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
    // Build input - with or without attachments
    type MessageInput = {
      role: "user";
      content: string;
      attachments?: Array<{ file_id: string; tools: Array<{ type: string }> }>;
    };

    const inputMessage: MessageInput = {
      role: "user",
      content,
    };

    if (attachmentFileIds.length > 0) {
      inputMessage.attachments = attachmentFileIds.map((fid) => ({
        file_id: fid,
        tools: [{ type: "file_search" }],
      }));
    }

    const inputPayload = attachmentFileIds.length > 0 ? [inputMessage] : content;

    // Call OpenAI Responses API with streaming
    const stream = await openai.responses.create({
      model: config.model,
      instructions: config.assistant_instructions,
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

        // Extract citations
        type Annotation = { type: string; filename?: string; quote?: string };
        type ContentPart = { type: string; annotations?: Annotation[] };
        type OutputItem = { type: string; content?: ContentPart[] };

        const citations: Array<{ filename: string; quote: string | null }> = [];
        const output = (response?.output ?? []) as OutputItem[];
        for (const item of output) {
          if (item.type === "message") {
            for (const part of item.content ?? []) {
              if (part.type === "output_text") {
                for (const ann of part.annotations ?? []) {
                  if (ann.type === "file_citation") {
                    const exists = citations.some((c) => c.filename === ann.filename);
                    if (!exists && ann.filename) {
                      citations.push({
                        filename: ann.filename,
                        quote: ann.quote ?? null,
                      });
                    }
                  }
                }
              }
            }
          }
        }

        // Increment question count
        const newCount = session.questionsAnswered + 1;
        // Only unlock on the exact crossing — not on every subsequent response
        const achievementUnlocked =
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

        // Save assistant message
        await db.insert(messagesTable).values({
          sessionId,
          role: "assistant",
          content: fullText,
          citations: citations.length > 0 ? citations : null,
        });

        sendEvent({ done: true, citations, achievementUnlocked });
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

// POST /chat/sessions/:id/files (multipart)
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
      // Copy into a clean ArrayBuffer to satisfy strict BlobPart typing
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
