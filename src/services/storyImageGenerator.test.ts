import test from "node:test";
import assert from "node:assert/strict";
import { AdaptiveProfile } from "../types";
import {
  buildStoryMetrics,
  buildStoryShareCaption,
  formatStoryUserHandle,
} from "./storyImageGenerator";

function createFreshProfile(
  overrides: Partial<AdaptiveProfile> = {}
): AdaptiveProfile {
  return {
    estimatedHSK: 1,
    targetHSK: 1,
    onboardingCompleted: false,
    hasCompletedOnboarding: false,
    tutorialSeen: false,
    streakDays: 0,
    lastStudyDate: "",
    skills: {
      listening: 0,
      reading: 0,
      writing: 0,
      characters: 0,
      vocabulary: 0,
    },
    weakPoints: [],
    sessions: [],
    examHistory: [],
    toneColorsEnabled: true,
    speechRate: 1.0,
    lastActivity: {
      route: "hanzi",
      title: "Começar sua primeira lição",
      subtitle: "Pratique seu primeiro caractere",
      updatedAt: 0,
    },
    appBlocker: {
      enabled: false,
      blockedPackages: [],
      dailyGoalTarget: 3,
      dailyGoalCompleted: 0,
      dailyGoalType: "lessons",
      dailyGoalDate: "2026-12-08",
      usagePermissionGranted: false,
      accessibilityPermissionGranted: false,
    },
    ...overrides,
  };
}

test("buildStoryMetrics produces truthful zero metrics and HSK headline for fresh accounts", () => {
  const metrics = buildStoryMetrics(createFreshProfile(), 0, null, {
    now: new Date("2026-12-08T14:00:00Z"),
  });

  assert.equal(metrics.headlineMode, "hsk");
  assert.equal(metrics.headlinePrimary, "HSK 1");
  assert.equal(metrics.headlineSecondary, "Unlocked.");
  assert.equal(metrics.kickerLabel, "HSK MILESTONE");
  assert.equal(metrics.streakDays, 0);
  assert.equal(metrics.streakPillLabel, "0 dias seguidos");
  assert.equal(metrics.masteredChars, 0);
  assert.equal(metrics.lessonsToday, 0);
  assert.equal(metrics.lastTestAccuracy, 0);
  assert.equal(metrics.focusMinutes, 0);
  assert.equal(metrics.isAppBlockerActive, false);
  assert.equal(metrics.watermarkWord, "STREAK");
  assert.equal(metrics.userHandle, "@manda");
});

test("buildStoryMetrics computes streak headline, latest exam accuracy, and focus minutes when App Blocker is active", () => {
  const now = new Date("2026-12-08T15:30:00Z");
  const profile = createFreshProfile({
    estimatedHSK: 2.6,
    targetHSK: 3,
    streakDays: 4,
    sessions: [
      {
        id: "s-1",
        dateLabel: "08/12",
        timestamp: now.getTime() - 1000 * 60 * 20,
        type: "hanzi",
        accuracy: 88,
        hskLevel: 2,
        label: "Caligrafia 好",
      },
      {
        id: "s-2",
        dateLabel: "08/12",
        timestamp: now.getTime() - 1000 * 60 * 5,
        type: "exam",
        accuracy: 92,
        hskLevel: 2,
        label: "Simulado HSK 2",
      },
    ],
    examHistory: [
      {
        id: "ex-1",
        examTitle: "Simulado HSK 2",
        hskLevel: 2,
        completedAt: now.getTime(),
        overallScore: 94,
        passed: true,
        sectionScores: {
          listening: 100,
          reading: 100,
          writing: 67,
        },
        detectedWeakPoints: [],
        questionResults: [],
      },
    ],
    appBlocker: {
      enabled: true,
      blockedPackages: ["com.google.android.youtube"],
      dailyGoalTarget: 3,
      dailyGoalCompleted: 3,
      dailyGoalType: "lessons",
      dailyGoalDate: "2026-12-08",
      usagePermissionGranted: true,
      accessibilityPermissionGranted: true,
    },
  });

  const metrics = buildStoryMetrics(
    profile,
    42,
    { displayName: "Larissa Branco", email: "larissa@example.com" },
    { now }
  );

  assert.equal(metrics.headlineMode, "streak");
  assert.equal(metrics.headlinePrimary, "4 Days");
  assert.equal(metrics.headlineSecondary, "Streak.");
  assert.equal(metrics.kickerLabel, "STREAK");
  assert.equal(metrics.streakPillLabel, "4 dias seguidos");
  assert.equal(metrics.masteredChars, 42);
  assert.equal(metrics.lessonsToday, 3);
  assert.equal(metrics.lastTestAccuracy, 94);
  assert.equal(metrics.isAppBlockerActive, true);
  assert.equal(metrics.focusMinutes, 30);
  assert.equal(metrics.watermarkWord, "FOCUS");
  assert.equal(metrics.userHandle, "Larissa Branco");

  const caption = buildStoryShareCaption(metrics);
  assert.match(caption, /4 dias seguidos/);
  assert.match(caption, /manda/);
  assert.match(caption, /42 caracteres/);
  assert.match(caption, /94% de precisão/);
});

test("formatStoryUserHandle falls back cleanly from displayName to email prefix to default", () => {
  assert.equal(formatStoryUserHandle({ displayName: "  Ana   Silva " }), "Ana Silva");
  assert.equal(formatStoryUserHandle({ email: "mandarin.pro@gmail.com" }), "@mandarin.pro");
  assert.equal(formatStoryUserHandle(null), "@manda");
});
