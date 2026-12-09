import { ExamQuestion, ExamQuestionType, ExamSection, GeneratedExam, HSKLevel, WordSegment } from "../types";

const VALID_SECTIONS: ReadonlySet<ExamSection> = new Set([
  "listening",
  "reading",
  "writing",
]);

const VALID_QUESTION_TYPES: ReadonlySet<ExamQuestionType> = new Set([
  "true_false",
  "mcq",
  "dialogue_match",
  "fill_blank",
  "hanzi_pinyin_match",
  "word_order",
  "guided_writing",
]);

/**
 * Safely extracts a human-readable error message from any thrown value or API error payload.
 * Guarantees we never display "[object Object]" in the UI.
 */
export function extractErrorMessage(
  error: unknown,
  fallback = "Ocorreu um erro inesperado. Tente novamente em instantes."
): string {
  if (error == null) return fallback;

  if (typeof error === "string") {
    const trimmed = error.trim();
    if (!trimmed || trimmed === "[object Object]") return fallback;
    return trimmed;
  }

  if (error instanceof Error) {
    const msg = typeof error.message === "string" ? error.message.trim() : "";
    if (msg && msg !== "[object Object]") {
      return msg;
    }
  }

  if (typeof error === "object") {
    const record = error as Record<string, unknown>;

    // Handle nested { error: "..." } or { error: { message: "..." } }
    if ("error" in record && record.error != null) {
      if (typeof record.error === "string" && record.error.trim() && record.error.trim() !== "[object Object]") {
        return record.error.trim();
      }
      if (typeof record.error === "object") {
        const nested = extractErrorMessage(record.error, "");
        if (nested) return nested;
      }
    }

    // Handle { message: "..." }
    if ("message" in record && typeof record.message === "string") {
      const msg = record.message.trim();
      if (msg && msg !== "[object Object]") return msg;
    }

    // Handle { detail: "..." } or { details: "..." }
    for (const key of ["detail", "details", "reason", "statusText"]) {
      const val = record[key];
      if (typeof val === "string" && val.trim() && val.trim() !== "[object Object]") {
        return val.trim();
      }
    }

    // Safe serialized fallback (avoid empty {} or [object Object])
    try {
      const serialized = JSON.stringify(record);
      if (serialized && serialized !== "{}" && serialized !== "[]") {
        return serialized.length > 220 ? `${serialized.slice(0, 217)}...` : serialized;
      }
    } catch {
      // Ignore circular references
    }
  }

  return fallback;
}

/**
 * Strips markdown code fences and surrounding non-JSON prose before JSON.parse.
 */
export function extractJsonString(raw: string | undefined | null): string {
  if (typeof raw !== "string") {
    throw new Error("A IA retornou uma resposta vazia.");
  }

  let cleaned = raw.trim();
  if (!cleaned) {
    throw new Error("A IA retornou uma resposta vazia.");
  }

  // Strip ```json ... ``` or ``` ... ``` fenced blocks
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  // Extract outermost JSON object or array if model added conversational text around it
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");

  const hasObject = firstBrace !== -1 && lastBrace > firstBrace;
  const hasArray = firstBracket !== -1 && lastBracket > firstBracket;

  if (hasObject && (!hasArray || firstBrace < firstBracket)) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  if (hasArray) {
    return cleaned.slice(firstBracket, lastBracket + 1);
  }

  return cleaned;
}

/**
 * Parses potentially fenced or prose-wrapped JSON from Gemini.
 */
export function parseResilientJson<T>(raw: string | undefined | null): T {
  const jsonText = extractJsonString(raw);
  try {
    return JSON.parse(jsonText) as T;
  } catch (err) {
    const detail = err instanceof Error ? err.message : "JSON malformado";
    throw new Error(`Resposta estruturada incompleta da IA (${detail}).`);
  }
}

function normalizeSegments(raw: unknown, fallbackHanzi: string, fallbackPinyin = ""): WordSegment[] {
  if (Array.isArray(raw)) {
    const valid = raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        hanzi: typeof item.hanzi === "string" ? item.hanzi.trim() : "",
        pinyin: typeof item.pinyin === "string" ? item.pinyin.trim() : "",
        meaning: typeof item.meaning === "string" ? item.meaning.trim() : "",
      }))
      .filter((seg) => seg.hanzi.length > 0);
    if (valid.length > 0) return valid;
  }
  if (fallbackHanzi.trim()) {
    return [{ hanzi: fallbackHanzi.trim(), pinyin: fallbackPinyin.trim(), meaning: "" }];
  }
  return [];
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
    .filter((s) => s.length > 0 && s !== "[object Object]");
}

function normalizeQuestion(raw: unknown, idx: number, level: HSKLevel): ExamQuestion | null {
  if (!raw || typeof raw !== "object") return null;
  const q = raw as Record<string, unknown>;

  const rawSection = typeof q.section === "string" ? q.section.trim().toLowerCase() : "reading";
  const section: ExamSection = VALID_SECTIONS.has(rawSection as ExamSection)
    ? (rawSection as ExamSection)
    : "reading";

  const rawType = typeof q.questionType === "string" ? q.questionType.trim().toLowerCase() : "mcq";
  const questionType: ExamQuestionType = VALID_QUESTION_TYPES.has(rawType as ExamQuestionType)
    ? (rawType as ExamQuestionType)
    : section === "writing"
      ? "word_order"
      : "mcq";

  const promptHanzi = typeof q.promptHanzi === "string" ? q.promptHanzi.trim() : "";
  const audioScript = typeof q.audioScript === "string" ? q.audioScript.trim() : undefined;
  const instructionPt =
    typeof q.instructionPt === "string" && q.instructionPt.trim()
      ? q.instructionPt.trim()
      : section === "listening"
        ? "Ouça o áudio e escolha a alternativa correta."
        : section === "writing"
          ? "Organize ou escreva a frase correta em Mandarim."
          : "Leia com atenção e escolha a melhor alternativa.";

  let correctAnswer = typeof q.correctAnswer === "string" ? q.correctAnswer.trim() : "";
  let options = normalizeStringArray(q.options);
  const scrambledTokens = normalizeStringArray(q.scrambledTokens);
  const targetWords = normalizeStringArray(q.targetWords);

  // Need at least a prompt/audio and a correct answer (or tokens for word_order)
  if (!promptHanzi && !audioScript) return null;

  if (questionType === "true_false") {
    if (options.length < 2) {
      options = ["Verdadeiro (对)", "Falso (错)"];
    }
    if (!correctAnswer || !options.includes(correctAnswer)) {
      const lower = correctAnswer.toLowerCase();
      correctAnswer =
        lower.includes("falso") || lower.includes("错") || lower === "false"
          ? options[1]
          : options[0];
    }
  } else if (
    questionType === "mcq" ||
    questionType === "dialogue_match" ||
    questionType === "fill_blank" ||
    questionType === "hanzi_pinyin_match"
  ) {
    if (options.length < 2) return null;
    if (!correctAnswer) {
      correctAnswer = options[0];
    } else if (!options.includes(correctAnswer)) {
      options = [correctAnswer, ...options.slice(0, 3)];
    }
  } else if (questionType === "word_order") {
    if (scrambledTokens.length < 2) return null;
    if (!correctAnswer) {
      correctAnswer = scrambledTokens.join("");
    }
  } else if (questionType === "guided_writing") {
    if (!correctAnswer) {
      correctAnswer = promptHanzi || targetWords.join("");
    }
  }

  const promptPinyin = typeof q.promptPinyin === "string" ? q.promptPinyin.trim() : undefined;
  const promptTranslation =
    typeof q.promptTranslation === "string" ? q.promptTranslation.trim() : undefined;
  const audioPinyin = typeof q.audioPinyin === "string" ? q.audioPinyin.trim() : undefined;
  const audioTranslation =
    typeof q.audioTranslation === "string" ? q.audioTranslation.trim() : undefined;
  const explanation =
    typeof q.explanation === "string" && q.explanation.trim()
      ? q.explanation.trim()
      : `A resposta correta é "${correctAnswer}" de acordo com o uso padrão no HSK ${level}.`;
  const grammarTag =
    typeof q.grammarTag === "string" && q.grammarTag.trim()
      ? q.grammarTag.trim()
      : `HSK ${level}`;

  const segments = normalizeSegments(q.segments, promptHanzi || audioScript || "", promptPinyin || "");
  const keyVocabulary = normalizeSegments(q.keyVocabulary, "", "");

  return {
    id:
      typeof q.id === "string" && q.id.trim()
        ? q.id.trim()
        : `ai-q-${idx + 1}-${Date.now()}`,
    section,
    questionType,
    instructionPt,
    promptHanzi: promptHanzi || audioScript || "",
    promptPinyin,
    promptTranslation,
    segments,
    audioScript,
    audioPinyin,
    audioTranslation,
    options: options.length > 0 ? options : undefined,
    scrambledTokens: scrambledTokens.length > 0 ? scrambledTokens : undefined,
    targetWords: targetWords.length > 0 ? targetWords : undefined,
    correctAnswer,
    explanation,
    grammarTag,
    keyVocabulary,
  };
}

/**
 * Validates and normalizes an AI-generated HSK exam object into a safe GeneratedExam structure.
 */
export function validateAndNormalizeExamPayload(
  raw: unknown,
  fallbackLevel: HSKLevel,
  examMode: "quick" | "full" | "adaptive" = "adaptive"
): GeneratedExam {
  if (!raw || typeof raw !== "object") {
    throw new Error("O formato do simulado retornado pela IA é inválido.");
  }

  const obj = raw as Record<string, unknown>;
  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const rawLevel = Number(obj.hskLevel);
  const safeLevel = (
    Number.isFinite(rawLevel) && rawLevel >= 1 && rawLevel <= 9
      ? Math.round(rawLevel)
      : fallbackLevel
  ) as HSKLevel;

  const questions = rawQuestions
    .map((item, idx) => normalizeQuestion(item, idx, safeLevel))
    .filter((item): item is ExamQuestion => item !== null);

  if (questions.length === 0) {
    throw new Error("A IA não retornou questões válidas para este simulado. Tente novamente.");
  }

  const rawMinutes = Number(obj.estimatedMinutes);
  const estimatedMinutes =
    Number.isFinite(rawMinutes) && rawMinutes >= 3 && rawMinutes <= 90
      ? Math.round(rawMinutes)
      : Math.max(8, questions.length * 2);

  return {
    id: `ai-exam-${Date.now()}`,
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title.trim()
        : `Simulado Inédito HSK ${safeLevel}`,
    hskLevel: safeLevel,
    examMode,
    estimatedMinutes,
    adaptiveNote:
      typeof obj.adaptiveNote === "string" && obj.adaptiveNote.trim()
        ? obj.adaptiveNote.trim()
        : undefined,
    questions,
  };
}
