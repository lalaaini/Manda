import { Capacitor } from "@capacitor/core";
import {
  AdaptiveProfile,
  ExamSection,
  GeneratedExam,
  HanziItem,
  HSKLevel,
  TopicPack,
  TutorFeedback,
  TutorSuggestion,
  WordSegment,
  WritingEvaluation,
} from "../types";
import {
  DEFAULT_NATIVE_API_BASE_URL,
  getStoredApiBaseUrl,
  resolveApiUrl,
} from "./apiConfig";
import {
  extractErrorMessage,
  validateAndNormalizeExamPayload,
} from "./examParser";

export interface HealthResponse {
  status: string;
  aiConfigured: boolean;
  model?: string;
}

export class ApiServiceError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(extractErrorMessage(message, "Erro ao comunicar com a IA. Tente novamente."));
    this.name = "ApiServiceError";
    this.status = status;
    this.code = code;
  }
}

function getEndpointUrl(path: string): string {
  const envBase = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env?.VITE_API_BASE_URL;
  return resolveApiUrl(path, {
    isNative: Capacitor.isNativePlatform(),
    storedBaseUrl: getStoredApiBaseUrl(),
    envBaseUrl: envBase,
    defaultNativeBaseUrl: DEFAULT_NATIVE_API_BASE_URL,
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(getEndpointUrl(url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    console.error(`[geminiService] Network error calling ${url}:`, networkErr);
    throw new ApiServiceError(
      "Houve uma oscilação de rede ao chamar a IA. Verifique sua conexão e tente novamente.",
      0,
      "NETWORK_ERROR"
    );
  }

  const rawText = await response.text().catch(() => "");
  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === "object") {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      // Non-JSON response body (e.g., proxy HTML timeout)
    }
  }

  if (!response.ok) {
    const cleanMsg = extractErrorMessage(
      data.error ?? data,
      response.status === 429
        ? "Muitas solicitações seguidas. Aguarde alguns segundos e tente novamente."
        : response.status >= 500
          ? "A IA está temporariamente sobrecarregada. Tente novamente em instantes."
          : "Não foi possível completar a solicitação com a IA agora."
    );
    const code = typeof data.code === "string" ? data.code : undefined;
    throw new ApiServiceError(cleanMsg, response.status, code);
  }

  return data as T;
}

export async function checkApiHealth(): Promise<HealthResponse> {
  const res = await fetch(getEndpointUrl("/api/health"));
  if (!res.ok) {
    return { status: "error", aiConfigured: false };
  }
  return (await res.json()) as HealthResponse;
}

export async function generateHSKExam(params: {
  hskLevel: HSKLevel;
  examMode: "quick" | "full" | "adaptive";
  focusSection: "all" | ExamSection;
  excludePrompts?: string[];
  adaptiveProfile?: {
    estimatedHSK: number;
    recentAccuracy: number;
    skills: AdaptiveProfile["skills"];
    weakPoints: string[];
    knownWords: string[];
  };
}): Promise<GeneratedExam> {
  const raw = await postJson<Record<string, unknown>>("/api/gemini/exam", params);
  return validateAndNormalizeExamPayload(raw, params.hskLevel, params.examMode);
}

export async function evaluateWritingResponse(params: {
  userAnswer: string;
  promptPt: string;
  targetWords?: string[];
  hskLevel: HSKLevel;
}): Promise<WritingEvaluation> {
  return postJson<WritingEvaluation>("/api/gemini/evaluate-writing", params);
}

export interface TutorReplyPayload {
  personaName: string;
  chinese: string;
  pinyin: string;
  translation: string;
  segments: WordSegment[];
  suggestions: TutorSuggestion[];
  feedback: TutorFeedback;
}

export async function sendTutorChat(params: {
  topic: string;
  hskLevel: HSKLevel;
  history: Array<{ role: "user" | "ai"; text: string }>;
  userMessage?: string;
  isStart?: boolean;
  weakPoints?: string[];
}): Promise<TutorReplyPayload> {
  return postJson<TutorReplyPayload>("/api/gemini/tutor-chat", params);
}

export async function generateTopicPack(params: {
  topic: string;
  hskLevel: HSKLevel;
}): Promise<TopicPack> {
  return postJson<TopicPack>("/api/gemini/topic-pack", params);
}

export async function expandHanziWithAI(params: {
  hskLevel: HSKLevel;
  exclude: string[];
  query?: string;
}): Promise<HanziItem[]> {
  const res = await postJson<{
    items: Array<Omit<HanziItem, "id">>;
  }>("/api/gemini/expand-hanzi", params);

  return (res.items ?? []).map((item, idx) => ({
    ...item,
    id: `ai-hz-${Date.now()}-${idx}`,
  }));
}
