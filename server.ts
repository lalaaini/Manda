import express from "express";
import http from "http";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  extractErrorMessage,
  parseResilientJson,
  validateAndNormalizeExamPayload,
} from "./src/services/examParser";
import type { HSKLevel } from "./src/types";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = "gemini-4-hydrogen";
const FALLBACK_MODELS = ["gemini-3.1-flash-lite"];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function callWithRetry<T>(
  fn: (modelName: string) => Promise<T>,
  retries = 1
): Promise<T> {
  let lastError: unknown;
  const models = [
    { name: MODEL_NAME, maxRetries: 0 },
    ...FALLBACK_MODELS.map((name, idx) => ({
      name,
      maxRetries: idx === 0 ? retries : 0,
    })),
  ];
  for (const { name, maxRetries } of models) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn(name);
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.includes("503") ||
          msg.includes("429") ||
          msg.includes("404") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("high demand");
        if (isTransient && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        if (isTransient) {
          break; // immediately fail over to next available Gemini model
        }
        throw err;
      }
    }
  }
  throw lastError;
}

function getThinkingConfig(model: string) {
  return model === "gemini-4-hydrogen"
    ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
    : {};
}

function parseGeminiJson<T>(raw: string | undefined): T {
  return parseResilientJson<T>(raw);
}

const wordSegmentSchema = {
  type: Type.OBJECT,
  properties: {
    hanzi: { type: Type.STRING },
    pinyin: { type: Type.STRING },
    meaning: { type: Type.STRING },
  },
  required: ["hanzi", "pinyin", "meaning"],
};

function cleanText(raw: unknown, maxLen: number, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  return (cleaned || fallback).slice(0, maxLen);
}

function cleanStringList(raw: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => cleanText(item, maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const apiRateHits = new Map<string, number[]>();

function getClientIp(req: express.Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || "unknown").slice(0, 64);
}

function geminiRateLimiter(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const now = Date.now();
  const ip = getClientIp(req);
  const recent = (apiRateHits.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000)
    );
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error: "Muitas requisições seguidas. Aguarde alguns segundos antes de tentar novamente.",
      code: "RATE_LIMITED",
    });
    return;
  }
  recent.push(now);
  apiRateHits.set(ip, recent);
  if (apiRateHits.size > 2000) {
    for (const [key, list] of apiRateHits.entries()) {
      if (list.every((ts) => now - ts >= RATE_LIMIT_WINDOW_MS)) {
        apiRateHits.delete(key);
      }
    }
  }
  next();
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable("x-powered-by");

  // Baseline security headers (avoid X-Frame-Options to preserve AI Studio iframe preview)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(self), geolocation=(), payment=()"
    );
    next();
  });

  app.use(express.json({ limit: "256kb" }));

  // Allow Capacitor native APK/iOS WebView origins to access /api/* endpoints (never wildcard *)
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin === "https://localhost" ||
      origin === "http://localhost" ||
      origin === "capacitor://localhost" ||
      origin === "ionic://localhost" ||
      (origin && /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.run\.app$/i.test(origin))
    ) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use("/api/gemini", geminiRateLimiter);

  // Health endpoint (never leaks API key or internal model details)
  app.get("/api/health", (_req, res) => {
    const ai = getGeminiClient();
    res.json({
      status: "ok",
      aiConfigured: Boolean(ai),
    });
  });

  // 1. Generate Infinite Official HSK Exam
  app.post("/api/gemini/exam", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Chave da API Gemini não configurada no servidor. Verifique as configurações de segredos ou use um Simulado Curado Offline.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    try {
      const {
        hskLevel = 2,
        examMode = "quick",
        focusSection = "all",
        excludePrompts = [],
        adaptiveProfile = null,
      } = req.body ?? {};

      const levelNum = Math.min(9, Math.max(1, Number(hskLevel) || 2));
      const hsk3BandLabel =
        levelNum <= 3
          ? "Iniciante (初等 · HSK 1–3)"
          : levelNum <= 6
            ? "Intermediário (中等 · HSK 4–6)"
            : "Avançado (高等 · HSK 7–9)";
      const rawMode = cleanText(examMode, 16, "quick");
      const safeMode = ["quick", "full", "adaptive"].includes(rawMode)
        ? rawMode
        : "quick";
      const rawFocus = cleanText(focusSection, 16, "all");
      const safeFocus = ["all", "listening", "reading", "writing"].includes(rawFocus)
        ? rawFocus
        : "all";
      const isFull = safeMode === "full";
      const includeWriting = levelNum >= 2 || safeFocus === "writing";

      let listeningCount = isFull ? 4 : 2;
      let readingCount = isFull ? 6 : 4;
      let writingCount = includeWriting ? (isFull ? 4 : 2) : 0;

      if (safeFocus === "listening") {
        listeningCount = isFull ? 8 : 6;
        readingCount = 2;
        writingCount = 0;
      } else if (safeFocus === "reading") {
        listeningCount = 1;
        readingCount = isFull ? 9 : 6;
        writingCount = 0;
      } else if (safeFocus === "writing") {
        listeningCount = 1;
        readingCount = 2;
        writingCount = isFull ? 6 : 4;
      }

      const excludeList = cleanStringList(excludePrompts, 18, 120);
      const excludeContext = excludeList.length
        ? `\nEVITE REPETIÇÕES: NÃO repita nem parafraseie nenhuma destas frases/questões já vistas nesta sessão:\n- ${excludeList.join("\n- ")}`
        : "";

      const safeWeakPoints = cleanStringList(adaptiveProfile?.weakPoints, 6, 60);
      const safeKnownWords = cleanStringList(adaptiveProfile?.knownWords, 20, 24);
      const adaptiveContext = adaptiveProfile
        ? `
CONTEXTO ADAPTATIVO DO ESTUDANTE (Princípio i+1):
- Nível HSK 3.0 estimado: ${Math.min(9, Math.max(1, Number(adaptiveProfile.estimatedHSK) || levelNum))}
- Precisão recente: ${Math.min(100, Math.max(0, Number(adaptiveProfile.recentAccuracy) || 75))}%
- Pontuações por habilidade (0-100): Audição ${Math.min(100, Math.max(0, Number(adaptiveProfile.skills?.listening) || 50))}, Leitura ${Math.min(100, Math.max(0, Number(adaptiveProfile.skills?.reading) || 50))}, Escrita ${Math.min(100, Math.max(0, Number(adaptiveProfile.skills?.writing) || 50))}, Caracteres ${Math.min(100, Math.max(0, Number(adaptiveProfile.skills?.characters) || 50))}
- Pontos fracos recentes a reforçar: ${safeWeakPoints.join(", ") || "Nenhum registrado"}
- Amostra de palavras que o aluno já domina: ${safeKnownWords.join(", ") || "Iniciante"}
Ajuste a complexidade sutilmente: se precisão > 85%, inclua estruturas de transição para HSK ${Math.min(9, levelNum + 1)}; se precisão < 65%, consolide a base do HSK ${levelNum} com reforço nos pontos fracos.`
        : "";

      const prompt = `Você é um examinador oficial do Novo HSK 3.0 (汉语水平考试 · 9 Níveis) e professor sênior de Mandarim para falantes de Português do Brasil.
Gere um simulado inédito, autêntico e rigorosamente fiel ao nível HSK ${levelNum} — faixa ${hsk3BandLabel} em Chinês Simplificado (简体中文), com instruções e explicações em Português do Brasil.
${adaptiveContext}${excludeContext}

REGRAS ESTRITAS DE CONTEÚDO:
1. Gere exatamente:
   - ${listeningCount} questões de "listening" (听力): misture "true_false" (afirmação curta + frase de verificação) e "mcq" (diálogo curto A/B + pergunta com 4 opções). Para cada questão de audição, forneça "audioScript" natural em Chinês Simplificado, "audioPinyin" e "audioTranslation" em português.
   - ${readingCount} questões de "reading" (阅读): misture obrigatoriamente "fill_blank" (frase com "____" e 4 palavras candidatas), "hanzi_pinyin_match" (apresente um termo ou expressão-chave do HSK ${levelNum} em "promptHanzi" e peça para o aluno escolher o Pinyin com marcas tonais corretas entre 4 opções plausíveis com tons distratores) e "mcq" (compreensão de frase/texto curto).
   - ${writingCount} questões de "writing" (书写): priorize "word_order" (连词成句 — forneça "scrambledTokens" embaralhados de 4 a 6 blocos que formam uma frase gramaticalmente única e correta, e "correctAnswer" sendo a frase exata sem espaços extras) e inclua "guided_writing" (forneça "targetWords" de 1 a 3 palavras e um prompt claro em português para o aluno escrever uma frase em chinês; "correctAnswer" deve ser um exemplo modelo perfeito).
2. TODA frase principal em chinês deve incluir "segments": lista de palavras/unidades semânticas [{ hanzi, pinyin, meaning }] com Pinyin com marcas tonais corretas (ex: nǐ hǎo, xuéxí) e tradução concisa em português.
3. Em "true_false", "options" deve ser exatamente ["Verdadeiro (对)", "Falso (错)"] e "correctAnswer" deve coincidir exatamente com uma dessas duas strings.
4. Em "mcq", "dialogue_match", "fill_blank" e "hanzi_pinyin_match", "options" deve ter 4 opções distintas em ordem variada (NÃO coloque sempre a resposta correta na primeira posição!) e "correctAnswer" deve ser exatamente igual a uma das strings em "options".
5. Inclua "keyVocabulary" (2 a 3 palavras-chave da questão para o aluno poder salvar na revisão com 1 clique) e "grammarTag" (ex: "Partícula 了", "Tons & Pinyin", "Estrutura 是...的", "Vocabulário HSK ${levelNum}").
6. "explanation" deve explicar em Português do Brasil claro e didático por que a resposta correta está certa.`;

      const examResponseSchema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          hskLevel: { type: Type.INTEGER },
          estimatedMinutes: { type: Type.INTEGER },
          adaptiveNote: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                section: { type: Type.STRING },
                questionType: { type: Type.STRING },
                instructionPt: { type: Type.STRING },
                promptHanzi: { type: Type.STRING },
                promptPinyin: { type: Type.STRING },
                promptTranslation: { type: Type.STRING },
                segments: { type: Type.ARRAY, items: wordSegmentSchema },
                audioScript: { type: Type.STRING },
                audioPinyin: { type: Type.STRING },
                audioTranslation: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                scrambledTokens: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                targetWords: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                grammarTag: { type: Type.STRING },
                keyVocabulary: {
                  type: Type.ARRAY,
                  items: wordSegmentSchema,
                },
              },
              required: [
                "id",
                "section",
                "questionType",
                "instructionPt",
                "promptHanzi",
                "segments",
                "correctAnswer",
                "explanation",
                "grammarTag",
                "keyVocabulary",
              ],
            },
          },
        },
        required: ["title", "hskLevel", "estimatedMinutes", "questions"],
      };

      const generateValidatedExam = async (attempt: number) => {
        const strictRetryNote =
          attempt > 0
            ? "\nATENÇÃO: Retorne APENAS JSON puro, completo e válido, sem blocos markdown, mantendo explicações concisas para evitar truncamento."
            : "";

        const response = await callWithRetry((model) =>
          ai.models.generateContent({
            model,
            contents: `${prompt}${strictRetryNote}`,
            config: {
              ...getThinkingConfig(model),
              maxOutputTokens: 8192,
              responseMimeType: "application/json",
              responseSchema: examResponseSchema,
            },
          })
        );

        const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
        return validateAndNormalizeExamPayload(
          parsed,
          levelNum as HSKLevel,
          safeMode as "quick" | "full" | "adaptive"
        );
      };

      let validatedExam;
      let lastParseError: unknown;
      for (let jsonAttempt = 0; jsonAttempt < 2; jsonAttempt++) {
        try {
          validatedExam = await generateValidatedExam(jsonAttempt);
          break;
        } catch (parseErr) {
          lastParseError = parseErr;
          console.warn(`[gemini/exam] tentativa ${jsonAttempt + 1} falhou:`, parseErr);
          if (jsonAttempt === 0) {
            await new Promise((r) => setTimeout(r, 300));
            continue;
          }
          throw parseErr;
        }
      }

      if (!validatedExam) {
        throw lastParseError ?? new Error("Não foi possível montar as questões do simulado.");
      }

      res.json(validatedExam);
    } catch (error: unknown) {
      console.error("[gemini/exam] error:", error);
      const rawMsg = extractErrorMessage(error, "");
      const isQuota =
        rawMsg.includes("429") || rawMsg.includes("RESOURCE_EXHAUSTED");
      const isAuth =
        rawMsg.includes("403") ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");
      const friendlyMessage = isQuota
        ? "Limite temporário da IA atingido. Aguarde alguns segundos e tente novamente."
        : isAuth
          ? "A chave da API Gemini está inválida ou sem permissão no servidor."
          : "Não foi possível gerar o simulado inédito agora. Tente novamente em instantes.";
      res.status(isQuota ? 429 : 500).json({
        error: friendlyMessage,
        code: isQuota ? "RATE_LIMITED" : isAuth ? "API_KEY_INVALID" : "EXAM_GENERATION_FAILED",
      });
    }
  });

  // 2. Evaluate Guided Writing Answer
  app.post("/api/gemini/evaluate-writing", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Chave da API Gemini não configurada no servidor.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    try {
      const {
        userAnswer,
        promptPt,
        targetWords = [],
        hskLevel = 3,
      } = req.body ?? {};

      const safeUserAnswer = cleanText(userAnswer, 1000);
      if (!safeUserAnswer) {
        res.status(400).json({
          error: "Escreva uma resposta em Chinês antes de enviar para avaliação.",
          code: "INVALID_INPUT",
        });
        return;
      }
      const safePromptPt = cleanText(promptPt, 500, "Escreva uma frase em Mandarim.");
      const safeTargetWords = cleanStringList(targetWords, 8, 40);
      const safeLevel = Math.min(9, Math.max(1, Number(hskLevel) || 3));

      const prompt = `Avalie a resposta escrita em Chinês Simplificado de um estudante brasileiro de nível HSK ${safeLevel}.
Enunciado: ${safePromptPt}
Palavras-alvo esperadas: ${safeTargetWords.join(", ") || "Nenhuma obrigatória"}
Resposta do estudante: "${safeUserAnswer}"

Retorne uma avaliação justa, encorajadora e rigorosa em JSON:
- score: nota de 0 a 100
- isCorrect: true se score >= 60
- correctedHanzi: versão corrigida/mais natural em Chinês Simplificado
- correctedPinyin: pinyin com tons da versão corrigida
- translationPt: tradução em português da versão corrigida
- feedbackPt: explicação clara em Português do Brasil sobre gramática, ordem das palavras, uso dos caracteres e naturalidade
- weakPointTag: etiqueta curta (2-4 palavras) se houver erro recorrente (ou "" se excelente)`;

      const response = await callWithRetry((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            ...getThinkingConfig(model),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                isCorrect: { type: Type.BOOLEAN },
                correctedHanzi: { type: Type.STRING },
                correctedPinyin: { type: Type.STRING },
                translationPt: { type: Type.STRING },
                feedbackPt: { type: Type.STRING },
                weakPointTag: { type: Type.STRING },
              },
              required: [
                "score",
                "isCorrect",
                "correctedHanzi",
                "correctedPinyin",
                "translationPt",
                "feedbackPt",
                "weakPointTag",
              ],
            },
          },
        })
      );

      res.json(parseGeminiJson(response.text));
    } catch (error: unknown) {
      console.error("[gemini/evaluate-writing] error:", error);
      res.status(500).json({
        error: "Não foi possível avaliar sua escrita agora. Tente novamente.",
      });
    }
  });

  // 3. Interactive AI Roleplay Tutor
  app.post("/api/gemini/tutor-chat", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "A IA não está configurada neste ambiente. Verifique a chave da API.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    try {
      const {
        topic = "Comida & Restaurantes",
        hskLevel = 2,
        history = [],
        userMessage = "",
        isStart = false,
        weakPoints = [],
      } = req.body ?? {};

      const cleanTopic = cleanText(topic, 120, "Comida & Restaurantes");
      const levelNum = Math.min(9, Math.max(1, Number(hskLevel) || 2));
      const cleanUserMessage = cleanText(userMessage, 800);
      const weakList = cleanStringList(weakPoints, 6, 60);

      const systemInstruction = `Você é um parceiro de conversação nativo em Chinês Mandarim dentro de um roleplay realista sobre "${cleanTopic}".
Nível do aluno (HSK 3.0 · 1–9): HSK ${levelNum}. Use vocabulário e estruturas estritamente adequadas ao HSK ${levelNum} (frases claras, naturais e envolventes).
${weakList.length ? `Pontos de atenção do aluno: ${weakList.join(", ")}.` : ""}

Mantenha continuidade total com o histórico da conversa. Responda SEMPRE em JSON válido seguindo exatamente o schema:
- personaName: nome curto e papel do personagem em português (ex: "Lin • Atendente do Café")
- chinese: resposta natural do personagem em Chinês Simplificado (1 a 3 frases)
- pinyin: pinyin completo da resposta com marcas tonais
- translation: tradução natural em Português do Brasil
- segments: segmentação palavra por palavra da resposta [{ hanzi, pinyin, meaning }]
- suggestions: exatamente 3 sugestões de resposta variadas para o aluno continuar a conversa, cada uma com { hanzi, pinyin, translation }
- feedback: ${
        isStart
          ? "retorne hasFeedback: false e strings vazias em todos os campos"
          : "avalie gentilmente a última mensagem do aluno (seja em Hanzi, Pinyin ou português misturado). Se houver algo a melhorar ou um jeito mais natural, defina hasFeedback: true, preencha praisePt, explanationPt, naturalAlternativeHanzi, naturalAlternativePinyin e grammarNote. Se estiver ótimo, elogie brevemente e sugira uma variação nativa."
      }`;

      // Build clean alternating multi-turn Gemini contents without duplicating the latest turn
      const rawHistory = Array.isArray(history)
        ? (history as Array<{ role?: string; text?: string }>)
            .filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0)
            .slice(-12)
            .map((m) => ({
              role: m.role === "user" ? "user" : "ai",
              text: cleanText(m.text, 800),
            }))
            .filter((m) => m.text.length > 0)
        : [];

      const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];

      if (isStart || (!cleanUserMessage && rawHistory.length === 0)) {
        contents.push({
          role: "user",
          parts: [
            {
              text: `Inicie o roleplay sobre "${cleanTopic}" (HSK ${levelNum}) com uma saudação natural e uma pergunta aberta contextualizada ao tema.`,
            },
          ],
        });
      } else {
        // Normalize and deduplicate trailing user message if client accidentally sent it in history
        const priorTurns = [...rawHistory];
        if (
          cleanUserMessage &&
          priorTurns.length > 0 &&
          priorTurns[priorTurns.length - 1]?.role === "user" &&
          priorTurns[priorTurns.length - 1]?.text?.trim() === cleanUserMessage
        ) {
          priorTurns.pop();
        }

        // Seed opening user turn if history begins with AI/model message (Gemini requires user-first)
        if (priorTurns.length > 0 && priorTurns[0]?.role !== "user") {
          contents.push({
            role: "user",
            parts: [{ text: `Vamos praticar um roleplay sobre "${cleanTopic}" no nível HSK ${levelNum}.` }],
          });
        }

        for (const turn of priorTurns) {
          const role: "user" | "model" = turn.role === "user" ? "user" : "model";
          const text = turn.text!.trim();
          const last = contents[contents.length - 1];
          if (last && last.role === role) {
            last.parts[0].text = `${last.parts[0].text}\n${text}`;
          } else {
            contents.push({ role, parts: [{ text }] });
          }
        }

        if (cleanUserMessage) {
          const last = contents[contents.length - 1];
          if (last && last.role === "user") {
            last.parts[0].text = `${last.parts[0].text}\n${cleanUserMessage}`;
          } else {
            contents.push({ role: "user", parts: [{ text: cleanUserMessage }] });
          }
        }
      }

      const response = await callWithRetry((model) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            ...getThinkingConfig(model),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                personaName: { type: Type.STRING },
                chinese: { type: Type.STRING },
                pinyin: { type: Type.STRING },
                translation: { type: Type.STRING },
                segments: { type: Type.ARRAY, items: wordSegmentSchema },
                suggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      hanzi: { type: Type.STRING },
                      pinyin: { type: Type.STRING },
                      translation: { type: Type.STRING },
                    },
                    required: ["hanzi", "pinyin", "translation"],
                  },
                },
                feedback: {
                  type: Type.OBJECT,
                  properties: {
                    hasFeedback: { type: Type.BOOLEAN },
                    praisePt: { type: Type.STRING },
                    explanationPt: { type: Type.STRING },
                    naturalAlternativeHanzi: { type: Type.STRING },
                    naturalAlternativePinyin: { type: Type.STRING },
                    grammarNote: { type: Type.STRING },
                  },
                  required: [
                    "hasFeedback",
                    "praisePt",
                    "explanationPt",
                    "naturalAlternativeHanzi",
                    "naturalAlternativePinyin",
                    "grammarNote",
                  ],
                },
              },
              required: [
                "personaName",
                "chinese",
                "pinyin",
                "translation",
                "segments",
                "suggestions",
                "feedback",
              ],
            },
          },
        })
      );

      const parsed = parseGeminiJson<Record<string, unknown>>(response.text);
      const fb = (parsed.feedback as Record<string, unknown> | undefined) ?? {};

      res.json({
        personaName:
          typeof parsed.personaName === "string" && parsed.personaName.trim()
            ? parsed.personaName
            : "Tutor manda",
        chinese:
          typeof parsed.chinese === "string" && parsed.chinese.trim()
            ? parsed.chinese
            : "你好！我们开始聊天吧。",
        pinyin: typeof parsed.pinyin === "string" ? parsed.pinyin : "",
        translation: typeof parsed.translation === "string" ? parsed.translation : "",
        segments: Array.isArray(parsed.segments) ? parsed.segments : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        feedback: {
          hasFeedback: Boolean(fb.hasFeedback),
          praisePt: typeof fb.praisePt === "string" ? fb.praisePt : "",
          explanationPt: typeof fb.explanationPt === "string" ? fb.explanationPt : "",
          naturalAlternativeHanzi:
            typeof fb.naturalAlternativeHanzi === "string" ? fb.naturalAlternativeHanzi : "",
          naturalAlternativePinyin:
            typeof fb.naturalAlternativePinyin === "string" ? fb.naturalAlternativePinyin : "",
          grammarNote: typeof fb.grammarNote === "string" ? fb.grammarNote : "",
        },
      });
    } catch (error: unknown) {
      console.error("[tutor-chat] error:", error);
      res.status(503).json({
        error: "A IA está pensando no momento, tente novamente em alguns segundos.",
        code: "TUTOR_UNAVAILABLE",
      });
    }
  });

  // 4. Topic Vocabulary Pack & Mini-Challenge
  app.post("/api/gemini/topic-pack", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Chave da API Gemini não configurada no servidor.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    try {
      const { topic = "Viagem & Aeroporto", hskLevel = 2 } = req.body ?? {};
      const safeTopic = cleanText(topic, 120, "Viagem & Aeroporto");
      const safeLevel = Math.min(9, Math.max(1, Number(hskLevel) || 2));

      const prompt = `Crie um pacote de estudo editorial em Português do Brasil sobre o tema "${safeTopic}" calibrado para o nível HSK ${safeLevel}.
Inclua:
1. "vocab": exatamente 9 palavras ou expressões essenciais do tema em Chinês Simplificado, com:
   - hanzi, pinyin (com tons), meaning (português), hskLevel (${safeLevel}), radicalBreakdown (explicação curta dos componentes/radicais em português), mnemonic (dica memorável), exampleHanzi, examplePinyin, exampleTranslation, exampleSegments ([{hanzi, pinyin, meaning}]).
2. "miniChallenge": exatamente 3 perguntas práticas de múltipla escolha (4 opções cada) aplicando o vocabulário recém-apresentado em situações reais do tema, com promptHanzi, segments, instructionPt, options (4 strings), correctAnswer (exatamente uma das options) e explanationPt.`;

      const response = await callWithRetry((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            ...getThinkingConfig(model),
            maxOutputTokens: 6144,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                topicTitle: { type: Type.STRING },
                summaryPt: { type: Type.STRING },
                vocab: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      hanzi: { type: Type.STRING },
                      pinyin: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      hskLevel: { type: Type.INTEGER },
                      radicalBreakdown: { type: Type.STRING },
                      mnemonic: { type: Type.STRING },
                      exampleHanzi: { type: Type.STRING },
                      examplePinyin: { type: Type.STRING },
                      exampleTranslation: { type: Type.STRING },
                      exampleSegments: {
                        type: Type.ARRAY,
                        items: wordSegmentSchema,
                      },
                    },
                    required: [
                      "hanzi",
                      "pinyin",
                      "meaning",
                      "hskLevel",
                      "radicalBreakdown",
                      "mnemonic",
                      "exampleHanzi",
                      "examplePinyin",
                      "exampleTranslation",
                      "exampleSegments",
                    ],
                  },
                },
                miniChallenge: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      instructionPt: { type: Type.STRING },
                      promptHanzi: { type: Type.STRING },
                      segments: { type: Type.ARRAY, items: wordSegmentSchema },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctAnswer: { type: Type.STRING },
                      explanationPt: { type: Type.STRING },
                    },
                    required: [
                      "id",
                      "instructionPt",
                      "promptHanzi",
                      "segments",
                      "options",
                      "correctAnswer",
                      "explanationPt",
                    ],
                  },
                },
              },
              required: ["topicTitle", "summaryPt", "vocab", "miniChallenge"],
            },
          },
        })
      );

      res.json(parseGeminiJson(response.text));
    } catch (error: unknown) {
      console.error("[gemini/topic-pack] error:", error);
      res.status(500).json({
        error: "Não foi possível gerar o pacote de vocabulário agora. Tente novamente.",
      });
    }
  });

  // 5. Expand Hanzi Deck with Gemini
  app.post("/api/gemini/expand-hanzi", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Chave da API Gemini não configurada no servidor.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    try {
      const { hskLevel = 2, exclude = [], query = "" } = req.body ?? {};
      const safeLevel = Math.min(9, Math.max(1, Number(hskLevel) || 2));
      const excludeList = cleanStringList(exclude, 60, 24).join(", ");
      const safeQuery = cleanText(query, 100);

      const prompt = safeQuery
        ? `Explique detalhadamente o caractere ou palavra chinesa "${safeQuery}" para um estudante brasileiro de Mandarim. Retorne um array com 1 a 3 entradas relacionadas relevantes.`
        : `Gere 6 novas palavras/caracteres essenciais do nível HSK ${safeLevel} que NÃO estejam nesta lista: [${excludeList}].`;

      const response = await callWithRetry((model) =>
        ai.models.generateContent({
          model,
          contents: `${prompt}
Para cada entrada, forneça:
- hanzi (Chinês Simplificado)
- pinyin (com marcas tonais)
- meaning (tradução clara em Português do Brasil)
- hskLevel (1 a 9 no padrão HSK 3.0)
- radical (radical principal em 1 caractere, ex: 氵, 木, 口, 心)
- components (array de 1 a 3 componentes curtos, ex: ["女 (mulher)", "子 (filho)"])
- mnemonic (mnemônico visual criativo em português)
- strokes (número aproximado de traços do primeiro caractere)
- exampleHanzi, examplePinyin, exampleTranslation
- exampleSegments (array [{ hanzi, pinyin, meaning }])`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      hanzi: { type: Type.STRING },
                      pinyin: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      hskLevel: { type: Type.INTEGER },
                      radical: { type: Type.STRING },
                      components: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      mnemonic: { type: Type.STRING },
                      strokes: { type: Type.INTEGER },
                      exampleHanzi: { type: Type.STRING },
                      examplePinyin: { type: Type.STRING },
                      exampleTranslation: { type: Type.STRING },
                      exampleSegments: {
                        type: Type.ARRAY,
                        items: wordSegmentSchema,
                      },
                    },
                    required: [
                      "hanzi",
                      "pinyin",
                      "meaning",
                      "hskLevel",
                      "radical",
                      "components",
                      "mnemonic",
                      "strokes",
                      "exampleHanzi",
                      "examplePinyin",
                      "exampleTranslation",
                      "exampleSegments",
                    ],
                  },
                },
              },
              required: ["items"],
            },
          },
        })
      );

      res.json(parseGeminiJson(response.text));
    } catch (error: unknown) {
      console.error("[gemini/expand-hanzi] error:", error);
      res.status(500).json({
        error: "Não foi possível expandir caracteres agora. Tente novamente.",
      });
    }
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`manda 漫màn达dá server running at http://localhost:${PORT}`);
  });
}

startServer();
