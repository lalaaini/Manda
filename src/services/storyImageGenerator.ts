import { toBlob, toPng } from "html-to-image";
import { AdaptiveProfile } from "../types";

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export type StoryHeadlineMode = "streak" | "hsk";
export type StoryWatermarkWord = "STREAK" | "FOCUS";
export type StoryCardTheme = "light" | "dark";

export interface StoryUserIdentity {
  displayName?: string | null;
  email?: string | null;
}

export interface StoryCardMetrics {
  headlineMode: StoryHeadlineMode;
  headlinePrimary: string;
  headlineSecondary: string;
  kickerLabel: string;
  streakDays: number;
  streakPillLabel: string;
  hskLevel: number;
  estimatedHSK: number;
  masteredChars: number;
  lessonsToday: number;
  dailyGoalTarget: number;
  lastTestAccuracy: number;
  isAppBlockerActive: boolean;
  focusMinutes: number;
  userHandle: string;
  formattedDate: string;
  watermarkWord: StoryWatermarkWord;
}

export interface BuildStoryMetricsOptions {
  headlineMode?: StoryHeadlineMode;
  watermarkWord?: StoryWatermarkWord;
  now?: Date;
}

function getIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Formats a clean social handle or display name for the Story caption/metadata.
 */
export function formatStoryUserHandle(
  user: StoryUserIdentity | null | undefined
): string {
  const display = user?.displayName?.trim();
  if (display) {
    const clean = display.replace(/\s+/g, " ");
    return clean.length > 26 ? `${clean.slice(0, 25)}…` : clean;
  }
  const email = user?.email?.trim();
  if (email && email.includes("@")) {
    const prefix = email.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");
    if (prefix) return `@${prefix.slice(0, 22)}`;
  }
  return "@manda";
}

/**
 * Derives all Story 9:16 editorial card metrics purely from real user state
 * (zero fabricated metrics for fresh accounts).
 */
export function buildStoryMetrics(
  profile: AdaptiveProfile,
  masteredCount: number,
  user?: StoryUserIdentity | null,
  options: BuildStoryMetricsOptions = {}
): StoryCardMetrics {
  const now = options.now ?? new Date();
  const todayIso = getIsoDate(now);
  const hskLevel = Math.max(1, Math.min(9, Math.floor(profile.estimatedHSK || 1)));
  const streakDays = Math.max(0, Math.round(profile.streakDays || 0));

  const headlineMode: StoryHeadlineMode =
    options.headlineMode ?? (streakDays > 0 ? "streak" : "hsk");

  const headlinePrimary =
    headlineMode === "streak"
      ? streakDays === 1
        ? "1 Day"
        : `${streakDays} Days`
      : `HSK ${hskLevel}`;

  const headlineSecondary = headlineMode === "streak" ? "Streak." : "Unlocked.";

  const kickerLabel = headlineMode === "streak" ? "STREAK" : "HSK MILESTONE";

  const streakPillLabel =
    streakDays === 1 ? "1 dia seguido" : `${streakDays} dias seguidos`;

  const sessionsToday = profile.sessions.filter(
    (session) => getIsoDate(new Date(session.timestamp)) === todayIso
  );

  const lessonsToday = Math.max(
    0,
    Math.max(profile.appBlocker.dailyGoalCompleted || 0, sessionsToday.length)
  );

  // Last test accuracy: prefer most recent completed exam, then most recent session, then average skills (0 for fresh users).
  let lastTestAccuracy = 0;
  if (profile.examHistory.length > 0) {
    lastTestAccuracy = Math.round(profile.examHistory[0].overallScore);
  } else if (profile.sessions.length > 0) {
    lastTestAccuracy = Math.round(profile.sessions[0].accuracy);
  } else {
    const skillValues = Object.values(profile.skills);
    if (skillValues.length > 0) {
      lastTestAccuracy = Math.round(
        skillValues.reduce((sum, value) => sum + value, 0) / skillValues.length
      );
    }
  }
  lastTestAccuracy = Math.max(0, Math.min(100, lastTestAccuracy));

  // Focus minutes estimated from today's recorded sessions & lessons (0 when no activity yet).
  const focusFromSessions = sessionsToday.reduce((total, session) => {
    if (session.type === "exam") return total + 15;
    if (session.type === "tutor") return total + 10;
    return total + 8;
  }, 0);
  const focusFromLessons = (profile.appBlocker.dailyGoalCompleted || 0) * 10;
  const focusMinutes = Math.max(focusFromSessions, focusFromLessons);

  const isAppBlockerActive = Boolean(profile.appBlocker.enabled);
  const watermarkWord: StoryWatermarkWord =
    options.watermarkWord ?? (isAppBlockerActive ? "FOCUS" : "STREAK");

  const formattedDate = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(now)
    .replace(/\./g, "")
    .toUpperCase();

  return {
    headlineMode,
    headlinePrimary,
    headlineSecondary,
    kickerLabel,
    streakDays,
    streakPillLabel,
    hskLevel,
    estimatedHSK: Number((profile.estimatedHSK || 1).toFixed(1)),
    masteredChars: Math.max(0, masteredCount),
    lessonsToday,
    dailyGoalTarget: Math.max(1, profile.appBlocker.dailyGoalTarget || 3),
    lastTestAccuracy,
    isAppBlockerActive,
    focusMinutes,
    userHandle: formatStoryUserHandle(user),
    formattedDate,
    watermarkWord,
  };
}

/**
 * Builds a concise share caption accompanying the generated 1080x1920 Story PNG.
 */
export function buildStoryShareCaption(metrics: StoryCardMetrics): string {
  const lead =
    metrics.headlineMode === "streak"
      ? `${metrics.streakPillLabel} no manda 漫màn达dá`
      : `HSK ${metrics.hskLevel} desbloqueado no manda 漫màn达dá`;

  return `${lead} · ${metrics.masteredChars} caracteres, ${metrics.lessonsToday} lições hoje e ${metrics.lastTestAccuracy}% de precisão.`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Captures the off-screen 1080x1920 ShareStoryCard DOM element into a crisp PNG Blob
 * using html-to-image (with automatic fallback if cross-origin font CSS rules fail).
 */
export async function captureStoryElementToPngBlob(
  element: HTMLElement,
  cardTheme: StoryCardTheme = "light"
): Promise<Blob> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness issues
    }
  }

  const captureOptions = {
    width: STORY_WIDTH,
    height: STORY_HEIGHT,
    canvasWidth: STORY_WIDTH,
    canvasHeight: STORY_HEIGHT,
    pixelRatio: 1,
    cacheBust: true,
    backgroundColor: cardTheme === "dark" ? "#141418" : "#FFFFFF",
  };

  try {
    const blob = await toBlob(element, captureOptions);
    if (blob && blob.size > 0) {
      return blob;
    }
  } catch {
    // Fallback below handles environments where remote font CSS rules block inlining
  }

  const fallbackPng = await toPng(element, {
    ...captureOptions,
    skipFonts: true,
  });
  const blob = dataUrlToBlob(fallbackPng);
  if (!blob || blob.size === 0) {
    throw new Error("Não foi possível gerar a imagem PNG do Story.");
  }
  return blob;
}

export function downloadStoryBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates a 1080x1920 PNG Blob from the off-screen Story DOM node and triggers
 * native Web Share (WhatsApp / Instagram Stories / OS share sheet), falling back
 * gracefully to direct PNG download on desktop browsers without file sharing.
 */
export async function shareStoryFromElement(
  element: HTMLElement,
  summaryText: string,
  cardTheme: StoryCardTheme = "light"
): Promise<"shared" | "downloaded"> {
  const blob = await captureStoryElementToPngBlob(element, cardTheme);
  const filename = `manda-story-${getIsoDate(new Date())}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };

  if (
    typeof nav.share === "function" &&
    (typeof nav.canShare !== "function" || nav.canShare({ files: [file] }))
  ) {
    try {
      await nav.share({
        title: "Meu progresso no manda 漫màn达dá",
        text: summaryText,
        files: [file],
      });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "shared";
      }
      // Fall through to PNG download if native share sheet rejects
    }
  }

  downloadStoryBlob(blob, filename);
  return "downloaded";
}

/**
 * Generates and downloads the 1080x1920 PNG directly from the off-screen Story DOM node.
 */
export async function downloadStoryFromElement(
  element: HTMLElement,
  cardTheme: StoryCardTheme = "light"
): Promise<Blob> {
  const blob = await captureStoryElementToPngBlob(element, cardTheme);
  const filename = `manda-story-${getIsoDate(new Date())}.png`;
  downloadStoryBlob(blob, filename);
  return blob;
}
