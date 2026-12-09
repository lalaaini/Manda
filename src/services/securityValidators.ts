import {
  AdaptiveProfile,
  ErrorLogEntry,
  HanziItem,
  HSKLevel,
  PinyinMode,
  SRSRecord,
} from "../types";

const MAX_IMPORT_BYTES = 512 * 1024;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const ANDROID_PACKAGE_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;

export function isValidAndroidPackageName(pkg: string): boolean {
  const trimmed = pkg.trim();
  return (
    trimmed.length >= 3 &&
    trimmed.length <= 120 &&
    ANDROID_PACKAGE_REGEX.test(trimmed)
  );
}

function safeClamp(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === "number" && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

function safeString(val: unknown, maxLen: number, fallback = ""): string {
  if (typeof val !== "string") return fallback;
  return val.slice(0, maxLen);
}

export interface SanitizedBackupPayload {
  profile: Partial<AdaptiveProfile>;
  pinyinMode?: PinyinMode;
  srsMap?: Record<string, SRSRecord>;
  customHanzi?: HanziItem[];
  errorLogs?: ErrorLogEntry[];
}

/**
 * Strictly validates and sanitizes an untrusted JSON progress backup.
 * Prevents prototype pollution, oversized payloads, and schema corruption.
 */
export function sanitizeImportedBackup(
  rawJson: string
): { ok: true; data: SanitizedBackupPayload } | { ok: false; error: string } {
  if (typeof rawJson !== "string" || rawJson.length === 0) {
    return { ok: false, error: "Arquivo JSON vazio." };
  }
  if (rawJson.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: "Arquivo muito grande (limite máximo de 512 KB).",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Não foi possível ler o arquivo JSON." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Arquivo JSON inválido para o manda 漫màn达dá." };
  }

  const root = parsed as Record<string, unknown>;
  const rawProfile = root.profile;
  if (
    !rawProfile ||
    typeof rawProfile !== "object" ||
    Array.isArray(rawProfile) ||
    typeof (rawProfile as Record<string, unknown>).estimatedHSK !== "number"
  ) {
    return { ok: false, error: "Arquivo JSON inválido para o manda 漫màn达dá." };
  }

  const p = rawProfile as Record<string, unknown>;
  const rawSkills =
    p.skills && typeof p.skills === "object" && !Array.isArray(p.skills)
      ? (p.skills as Record<string, unknown>)
      : {};
  const rawBlocker =
    p.appBlocker && typeof p.appBlocker === "object" && !Array.isArray(p.appBlocker)
      ? (p.appBlocker as Record<string, unknown>)
      : {};

  const safeProfile: Partial<AdaptiveProfile> = {
    estimatedHSK: safeClamp(p.estimatedHSK, 1, 9, 1),
    targetHSK: Math.round(safeClamp(p.targetHSK, 1, 9, 1)) as HSKLevel,
    onboardingCompleted: Boolean(p.onboardingCompleted),
    hasCompletedOnboarding: Boolean(p.hasCompletedOnboarding || p.tutorialSeen),
    tutorialSeen: Boolean(p.hasCompletedOnboarding || p.tutorialSeen),
    streakDays: Math.round(safeClamp(p.streakDays, 0, 10000, 0)),
    lastStudyDate: safeString(p.lastStudyDate, 20),
    toneColorsEnabled:
      typeof p.toneColorsEnabled === "boolean" ? p.toneColorsEnabled : true,
    speechRate:
      p.speechRate === 0.75 || p.speechRate === 1.15 ? p.speechRate : 1.0,
    skills: {
      listening: Math.round(safeClamp(rawSkills.listening, 0, 100, 0)),
      reading: Math.round(safeClamp(rawSkills.reading, 0, 100, 0)),
      writing: Math.round(safeClamp(rawSkills.writing, 0, 100, 0)),
      characters: Math.round(safeClamp(rawSkills.characters, 0, 100, 0)),
      vocabulary: Math.round(safeClamp(rawSkills.vocabulary, 0, 100, 0)),
    },
    weakPoints: Array.isArray(p.weakPoints)
      ? p.weakPoints
          .filter((w): w is string => typeof w === "string")
          .map((w) => w.slice(0, 80))
          .slice(0, 10)
      : [],
    appBlocker: {
      enabled: Boolean(rawBlocker.enabled),
      dailyGoalType: rawBlocker.dailyGoalType === "exam" ? "exam" : "lessons",
      dailyGoalTarget: Math.round(safeClamp(rawBlocker.dailyGoalTarget, 1, 20, 3)),
      dailyGoalCompleted: Math.round(
        safeClamp(rawBlocker.dailyGoalCompleted, 0, 100, 0)
      ),
      dailyGoalDate: safeString(
        rawBlocker.dailyGoalDate,
        20,
        new Date().toISOString().slice(0, 10)
      ),
      blockedPackages: Array.isArray(rawBlocker.blockedPackages)
        ? rawBlocker.blockedPackages
            .filter(
              (pkg): pkg is string =>
                typeof pkg === "string" && isValidAndroidPackageName(pkg)
            )
            .slice(0, 20)
        : ["com.google.android.youtube", "com.google.android.apps.bard"],
      usagePermissionGranted: false,
      accessibilityPermissionGranted: false,
    },
  };

  let safePinyinMode: PinyinMode | undefined;
  if (
    root.pinyinMode === "all" ||
    root.pinyinMode === "new_only" ||
    root.pinyinMode === "hidden"
  ) {
    safePinyinMode = root.pinyinMode;
  }

  let safeSrsMap: Record<string, SRSRecord> | undefined;
  if (root.srsMap && typeof root.srsMap === "object" && !Array.isArray(root.srsMap)) {
    const cleanMap: Record<string, SRSRecord> = Object.create(null);
    let count = 0;
    for (const [key, value] of Object.entries(root.srsMap as Record<string, unknown>)) {
      if (count >= 1500) break;
      if (FORBIDDEN_KEYS.has(key) || key.length === 0 || key.length > 24) continue;
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const rec = value as Record<string, unknown>;
      const status =
        rec.status === "new" || rec.status === "learning" || rec.status === "mastered"
          ? rec.status
          : "learning";
      cleanMap[key] = {
        hanzi: safeString(rec.hanzi, 24, key),
        status,
        intervalDays: safeClamp(rec.intervalDays, 0, 3650, 1),
        easeFactor: safeClamp(rec.easeFactor, 1.1, 4.0, 2.5),
        repetitions: Math.round(safeClamp(rec.repetitions, 0, 10000, 0)),
        nextReviewAt: Math.round(safeClamp(rec.nextReviewAt, 0, 9e15, Date.now())),
        lastReviewedAt: Math.round(safeClamp(rec.lastReviewedAt, 0, 9e15, Date.now())),
      };
      count++;
    }
    safeSrsMap = { ...cleanMap };
  }

  let safeCustomHanzi: HanziItem[] | undefined;
  if (Array.isArray(root.customHanzi)) {
    safeCustomHanzi = root.customHanzi
      .slice(0, 300)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
      .filter((item) => typeof item.hanzi === "string" && typeof item.pinyin === "string")
      .map((item, idx) => ({
        id: safeString(item.id, 64, `imp-hz-${idx}`),
        hanzi: safeString(item.hanzi, 24),
        pinyin: safeString(item.pinyin, 64),
        meaning: safeString(item.meaning, 140),
        hskLevel: Math.round(safeClamp(item.hskLevel, 1, 9, 1)) as HSKLevel,
        radical: safeString(item.radical, 8, "一"),
        components: Array.isArray(item.components)
          ? item.components
              .filter((c): c is string => typeof c === "string")
              .map((c) => c.slice(0, 40))
              .slice(0, 6)
          : [],
        mnemonic: safeString(item.mnemonic, 280),
        strokes: Math.round(safeClamp(item.strokes, 1, 40, 4)),
        exampleHanzi: safeString(item.exampleHanzi, 120),
        examplePinyin: safeString(item.examplePinyin, 180),
        exampleTranslation: safeString(item.exampleTranslation, 180),
        exampleSegments: [],
      }));
  }

  let safeErrorLogs: ErrorLogEntry[] | undefined;
  if (Array.isArray(root.errorLogs)) {
    safeErrorLogs = root.errorLogs
      .slice(0, 100)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
      .map((item, idx) => ({
        id: safeString(item.id, 80, `imp-err-${idx}`),
        category:
          item.category === "stroke" ||
          item.category === "exam" ||
          item.category === "pinyin" ||
          item.category === "grammar"
            ? item.category
            : "exam",
        hanzi: safeString(item.hanzi, 40),
        detail: safeString(item.detail, 240),
        grammarTag: safeString(item.grammarTag, 80),
        createdAt: Math.round(safeClamp(item.createdAt, 0, 9e15, Date.now())),
      }));
  }

  return {
    ok: true,
    data: {
      profile: safeProfile,
      pinyinMode: safePinyinMode,
      srsMap: safeSrsMap,
      customHanzi: safeCustomHanzi,
      errorLogs: safeErrorLogs,
    },
  };
}
