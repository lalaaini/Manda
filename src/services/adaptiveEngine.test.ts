import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateNextSRS,
  computeDiagnosticNextLevel,
  detectPinyinTone,
  estimateHSKFromDiagnostic,
  generateProgressInsights,
  gradeExamSubmission,
  normalizeChineseAnswer,
  updateProfileAfterExam,
} from "./adaptiveEngine";
import { AdaptiveProfile, ExamQuestion } from "../types";

test("detectPinyinTone identifies all 5 Mandarin tones accurately", () => {
  assert.equal(detectPinyinTone("mā"), 1);
  assert.equal(detectPinyinTone("má"), 2);
  assert.equal(detectPinyinTone("mǎ"), 3);
  assert.equal(detectPinyinTone("mà"), 4);
  assert.equal(detectPinyinTone("ma"), 5);
  assert.equal(detectPinyinTone("lǜ"), 4);
  assert.equal(detectPinyinTone("nǚ"), 3);
});

test("calculateNextSRS progresses words from learning to mastered and resets on 'again'", () => {
  const now = 1_700_000_000_000;
  const first = calculateNextSRS(undefined, "你好", "good", now);
  assert.equal(first.repetitions, 1);
  assert.equal(first.intervalDays, 1);
  assert.equal(first.status, "learning");

  const second = calculateNextSRS(first, "你好", "good", now + 86_400_000);
  assert.equal(second.repetitions, 2);
  assert.equal(second.intervalDays, 4);
  assert.equal(second.status, "mastered");

  const lapsed = calculateNextSRS(second, "你好", "again", now + 200_000_000);
  assert.equal(lapsed.repetitions, 0);
  assert.equal(lapsed.status, "learning");
  assert.ok(lapsed.easeFactor < second.easeFactor);
});

test("adaptive diagnostic steps difficulty up/down within HSK 3.0 (1-9) bounds", () => {
  assert.equal(computeDiagnosticNextLevel(2, true), 3);
  assert.equal(computeDiagnosticNextLevel(6, true), 7);
  assert.equal(computeDiagnosticNextLevel(9, true), 9);
  assert.equal(computeDiagnosticNextLevel(1, false), 1);
  assert.equal(computeDiagnosticNextLevel(4, false), 3);

  const highEst = estimateHSKFromDiagnostic([
    { level: 6, isCorrect: true },
    { level: 7, isCorrect: true },
    { level: 8, isCorrect: true },
  ]);
  assert.ok(highEst >= 7.5 && highEst <= 9.0);

  const lowEst = estimateHSKFromDiagnostic([
    { level: 2, isCorrect: false },
    { level: 1, isCorrect: false },
  ]);
  assert.ok(lowEst <= 1.6);
});

test("gradeExamSubmission scores listening, reading, and normalized word_order accurately", () => {
  assert.equal(normalizeChineseAnswer(" 我 对 中国文化 很感兴趣。 "), "我对中国文化很感兴趣");

  const questions: ExamQuestion[] = [
    {
      id: "q1",
      section: "listening",
      questionType: "true_false",
      instructionPt: "Julgue",
      promptHanzi: "今天是晴天。",
      segments: [],
      options: ["Verdadeiro (对)", "Falso (错)"],
      correctAnswer: "Verdadeiro (对)",
      explanation: "Correto",
      grammarTag: "Clima",
      keyVocabulary: [],
    },
    {
      id: "q2",
      section: "reading",
      questionType: "mcq",
      instructionPt: "Escolha",
      promptHanzi: "提高____",
      segments: [],
      options: ["水平", "便宜"],
      correctAnswer: "水平",
      explanation: "Colocação",
      grammarTag: "Colocação 提高水平",
      keyVocabulary: [],
    },
    {
      id: "q3",
      section: "writing",
      questionType: "word_order",
      instructionPt: "Ordene",
      promptHanzi: "Ordene",
      segments: [],
      scrambledTokens: ["很感兴趣", "我", "对中国文化"],
      correctAnswer: "我对中国文化很感兴趣",
      explanation: "Ordem",
      grammarTag: "Estrutura 对...感兴趣",
      keyVocabulary: [],
    },
  ];

  const result = gradeExamSubmission(
    questions,
    {
      q1: "Verdadeiro (对)",
      q2: "便宜",
      q3: "我对中国文化很感兴趣。",
    },
    {},
    "Teste Unitário HSK 3",
    3
  );

  assert.equal(result.sectionScores.listening, 100);
  assert.equal(result.sectionScores.reading, 0);
  assert.equal(result.sectionScores.writing, 100);
  assert.equal(result.overallScore, 67);
  assert.equal(result.passed, true);
  assert.deepEqual(result.detectedWeakPoints, ["Colocação 提高水平"]);
});

test("updateProfileAfterExam advances estimatedHSK on high accuracy and generates progress insights", () => {
  const initialProfile: AdaptiveProfile = {
    estimatedHSK: 2.3,
    targetHSK: 3,
    onboardingCompleted: true,
    tutorialSeen: true,
    hasCompletedOnboarding: true,
    streakDays: 3,
    lastStudyDate: "2026-12-07",
    skills: {
      listening: 60,
      reading: 78,
      writing: 55,
      characters: 70,
      vocabulary: 68,
    },
    weakPoints: ["Partícula 了"],
    sessions: [],
    examHistory: [],
    toneColorsEnabled: true,
    speechRate: 1.0,
    lastActivity: {
      title: "Simulado HSK 2",
      subtitle: "Prática rápida",
      route: "exam",
      updatedAt: Date.now(),
    },
    appBlocker: {
      enabled: false,
      dailyGoalType: "lessons",
      dailyGoalTarget: 3,
      dailyGoalCompleted: 0,
      dailyGoalDate: "2026-12-07",
      blockedPackages: ["com.google.android.youtube", "com.google.android.apps.bard"],
      usagePermissionGranted: false,
      accessibilityPermissionGranted: false,
    },
  };

  const { updatedProfile, levelUpMessage } = updateProfileAfterExam(initialProfile, {
    id: "r1",
    examTitle: "Simulado HSK 3",
    hskLevel: 3,
    completedAt: Date.now(),
    overallScore: 92,
    passed: true,
    sectionScores: { listening: 90, reading: 95, writing: 90 },
    questionResults: [],
    detectedWeakPoints: [],
  });

  assert.equal(updatedProfile.estimatedHSK, 2.6);
  assert.ok(levelUpMessage !== null);
  assert.ok(updatedProfile.skills.listening > initialProfile.skills.listening);

  const insights = generateProgressInsights(updatedProfile, 24, 0);
  assert.equal(insights.strongest.key, "reading");
  assert.equal(insights.weakest.key, "writing");
});

test("zeroed new-user profile reports 0% progress and seeds skills directly on first exam", () => {
  const freshProfile: AdaptiveProfile = {
    estimatedHSK: 1.0,
    targetHSK: 1,
    onboardingCompleted: false,
    tutorialSeen: false,
    hasCompletedOnboarding: false,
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
      title: "Sua primeira prática de Mandarim",
      subtitle: "Comece no Character Lab",
      route: "hanzi",
      updatedAt: Date.now(),
    },
    appBlocker: {
      enabled: false,
      dailyGoalType: "lessons",
      dailyGoalTarget: 3,
      dailyGoalCompleted: 0,
      dailyGoalDate: "2026-12-08",
      blockedPackages: ["com.google.android.youtube", "com.google.android.apps.bard"],
      usagePermissionGranted: false,
      accessibilityPermissionGranted: false,
    },
  };

  const zeroInsights = generateProgressInsights(freshProfile, 0, 0);
  assert.equal(zeroInsights.pctToNext, 0);
  assert.equal(zeroInsights.nextLevel, 2);

  const { updatedProfile } = updateProfileAfterExam(freshProfile, {
    id: "first-exam",
    examTitle: "Simulado HSK 1",
    hskLevel: 1,
    completedAt: Date.now(),
    overallScore: 85,
    passed: true,
    sectionScores: { listening: 80, reading: 90, writing: 85 },
    questionResults: [],
    detectedWeakPoints: [],
  });

  assert.equal(updatedProfile.streakDays, 1);
  assert.equal(updatedProfile.skills.listening, 80);
  assert.equal(updatedProfile.skills.reading, 90);
  assert.equal(updatedProfile.skills.writing, 85);
});
