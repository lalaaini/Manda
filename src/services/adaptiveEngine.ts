import {
  AdaptiveProfile,
  ExamQuestion,
  ExamQuestionResult,
  ExamResult,
  HSKLevel,
  SRSRecord,
  SRSRating,
  WritingEvaluation,
} from "../types";

/**
 * Detect Mandarin tone (1-4, or 5 for neutral) from a Pinyin syllable with tone diacritics.
 */
export function detectPinyinTone(syllable: string): 1 | 2 | 3 | 4 | 5 {
  if (!syllable) return 5;
  const s = syllable.toLowerCase();
  if (/[āēīōūǖ]/.test(s)) return 1;
  if (/[áéíóúǘ]/.test(s)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(s)) return 3;
  if (/[àèìòùǜ]/.test(s)) return 4;
  return 5;
}

/**
 * Clamp a number into [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * SM-2 inspired Spaced Repetition scheduler.
 * Automatically promotes words to "mastered" once interval >= 6 days or repetitions >= 2 with good/easy.
 */
export function calculateNextSRS(
  existing: SRSRecord | undefined,
  hanzi: string,
  rating: SRSRating,
  nowMs: number = Date.now()
): SRSRecord {
  const dayMs = 24 * 60 * 60 * 1000;
  const base: SRSRecord = existing ?? {
    hanzi,
    status: "new",
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: nowMs,
    lastReviewedAt: nowMs,
  };

  let { intervalDays, easeFactor, repetitions } = base;

  if (rating === "again") {
    repetitions = 0;
    intervalDays = 0.25; // review again in ~6 hours
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === "hard") {
    repetitions = Math.max(1, repetitions);
    intervalDays = intervalDays < 1 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    easeFactor = Math.max(1.3, Number((easeFactor - 0.12).toFixed(2)));
  } else if (rating === "good") {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 4;
    else intervalDays = Math.round(intervalDays * easeFactor);
  } else {
    // easy
    repetitions += 1;
    easeFactor = Math.min(3.0, Number((easeFactor + 0.15).toFixed(2)));
    if (repetitions === 1) intervalDays = 4;
    else intervalDays = Math.max(6, Math.round(intervalDays * easeFactor * 1.25));
  }

  let status: SRSRecord["status"] = "learning";
  if (rating === "easy" && repetitions >= 1) {
    status = "mastered";
  } else if (repetitions >= 2 && intervalDays >= 4) {
    status = "mastered";
  } else if (rating === "again") {
    status = "learning";
  }

  return {
    hanzi,
    status,
    intervalDays,
    easeFactor,
    repetitions,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + Math.round(intervalDays * dayMs),
  };
}

/**
 * Compute next difficulty level during the adaptive onboarding diagnostic.
 */
export function computeDiagnosticNextLevel(
  currentLevel: HSKLevel,
  isCorrect: boolean
): HSKLevel {
  const delta = isCorrect ? 1 : -1;
  return clamp(currentLevel + delta, 1, 9) as HSKLevel;
}

/**
 * Estimate initial HSK 3.0 proficiency decimal (1.0 - 9.0) from diagnostic answers.
 */
export function estimateHSKFromDiagnostic(
  answers: Array<{ level: HSKLevel; isCorrect: boolean }>
): number {
  if (answers.length === 0) return 1.0;
  let weightedScore = 1.0;
  for (const ans of answers) {
    if (ans.isCorrect) {
      weightedScore = Math.max(weightedScore, ans.level + 0.3);
    } else {
      weightedScore = Math.min(weightedScore, Math.max(1.0, ans.level - 0.4));
    }
  }
  const accuracy = answers.filter((a) => a.isCorrect).length / answers.length;
  const blended = weightedScore * 0.75 + (1 + accuracy * 7.5) * 0.25;
  return Number(clamp(blended, 1.0, 9.0).toFixed(1));
}

/**
 * Normalize Chinese punctuation and spaces for deterministic comparison on word-order tasks.
 */
export function normalizeChineseAnswer(text: string): string {
  return text
    .trim()
    .replace(/[\s。，！？,.!?、；;：:]/g, "");
}

/**
 * Grade an entire exam submission across listening, reading, and writing sections.
 */
export function gradeExamSubmission(
  questions: ExamQuestion[],
  userAnswers: Record<string, string>,
  writingEvals: Record<string, WritingEvaluation>,
  examTitle: string,
  hskLevel: HSKLevel
): ExamResult {
  const questionResults: ExamQuestionResult[] = [];
  const weakPointSet = new Set<string>();

  const sectionBuckets: Record<"listening" | "reading" | "writing", number[]> = {
    listening: [],
    reading: [],
    writing: [],
  };

  for (const q of questions) {
    const rawUserAns = (userAnswers[q.id] ?? "").trim();
    let isCorrect = false;
    let score = 0;
    let writingEval: WritingEvaluation | undefined;

    if (q.questionType === "guided_writing") {
      writingEval = writingEvals[q.id];
      if (writingEval) {
        score = clamp(writingEval.score, 0, 100);
        isCorrect = writingEval.isCorrect;
        if (!isCorrect && writingEval.weakPointTag) {
          weakPointSet.add(writingEval.weakPointTag);
        }
      } else {
        // Fallback deterministic check if user skipped AI evaluation
        const targets = q.targetWords ?? [];
        const matched = targets.filter((t) => rawUserAns.includes(t)).length;
        const hasChinese = /[\u4e00-\u9fff]/.test(rawUserAns);
        if (hasChinese && targets.length > 0) {
          score = Math.round((matched / targets.length) * 85);
          isCorrect = score >= 60;
        } else if (hasChinese && rawUserAns.length >= 4) {
          score = 70;
          isCorrect = true;
        }
      }
    } else if (q.questionType === "word_order") {
      isCorrect =
        normalizeChineseAnswer(rawUserAns) !== "" &&
        normalizeChineseAnswer(rawUserAns) === normalizeChineseAnswer(q.correctAnswer);
      score = isCorrect ? 100 : 0;
    } else {
      isCorrect = rawUserAns === q.correctAnswer;
      score = isCorrect ? 100 : 0;
    }

    if (!isCorrect && q.grammarTag) {
      weakPointSet.add(q.grammarTag);
    }

    sectionBuckets[q.section].push(score);
    questionResults.push({
      questionId: q.id,
      section: q.section,
      userAnswer: rawUserAns,
      isCorrect,
      score,
      writingEval,
    });
  }

  const avg = (arr: number[]): number | null =>
    arr.length === 0 ? null : Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

  const sectionScores = {
    listening: avg(sectionBuckets.listening),
    reading: avg(sectionBuckets.reading),
    writing: avg(sectionBuckets.writing),
  };

  const overallScore =
    questionResults.length === 0
      ? 0
      : Math.round(
          questionResults.reduce((acc, r) => acc + r.score, 0) / questionResults.length
        );

  return {
    id: `res-${Date.now()}`,
    examTitle,
    hskLevel,
    completedAt: Date.now(),
    overallScore,
    passed: overallScore >= 60,
    sectionScores,
    questionResults,
    detectedWeakPoints: Array.from(weakPointSet).slice(0, 6),
  };
}

/**
 * Update the adaptive profile (skills, estimatedHSK, weakPoints, session log)
 * using the i+1 progression principle. Returns updated profile + optional level-up message.
 */
export function updateProfileAfterExam(
  profile: AdaptiveProfile,
  result: ExamResult
): { updatedProfile: AdaptiveProfile; levelUpMessage: string | null } {
  const blend = (prev: number, incoming: number | null) => {
    if (incoming === null) return prev;
    if (prev === 0) return Math.round(incoming);
    return Math.round(prev * 0.6 + incoming * 0.4);
  };

  const newSkills = {
    ...profile.skills,
    listening: blend(profile.skills.listening, result.sectionScores.listening),
    reading: blend(profile.skills.reading, result.sectionScores.reading),
    writing: blend(profile.skills.writing, result.sectionScores.writing),
    vocabulary: blend(profile.skills.vocabulary, result.overallScore),
  };

  // i+1 adjustment to estimatedHSK
  let delta = 0;
  if (result.overallScore >= 85 && result.hskLevel >= Math.floor(profile.estimatedHSK)) {
    delta = 0.3;
  } else if (result.overallScore >= 70) {
    delta = 0.15;
  } else if (result.overallScore < 55) {
    delta = -0.15;
  }

  const nextEstimated = Number(clamp(profile.estimatedHSK + delta, 1.0, 9.0).toFixed(1));
  const crossedSublevel =
    Math.floor(nextEstimated * 2) > Math.floor(profile.estimatedHSK * 2);

  const mergedWeakPoints = Array.from(
    new Set([...result.detectedWeakPoints, ...profile.weakPoints])
  ).slice(0, 8);

  const today = new Date().toISOString().slice(0, 10);
  const dateLabel = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });

  const nextSessions = [
    ...profile.sessions,
    {
      id: `sess-${Date.now()}`,
      dateLabel,
      timestamp: Date.now(),
      type: "exam" as const,
      accuracy: result.overallScore,
      hskLevel: result.hskLevel,
      label: `Simulado HSK ${result.hskLevel}`,
    },
  ].slice(-20);

  const nextTarget = clamp(Math.ceil(nextEstimated), 1, 9) as HSKLevel;

  const updatedProfile: AdaptiveProfile = {
    ...profile,
    estimatedHSK: nextEstimated,
    targetHSK: nextTarget,
    lastStudyDate: today,
    streakDays:
      profile.lastStudyDate === today ? Math.max(1, profile.streakDays) : profile.streakDays + 1,
    skills: newSkills,
    weakPoints: mergedWeakPoints,
    sessions: nextSessions,
    examHistory: [result, ...profile.examHistory].slice(0, 20),
  };

  const levelUpMessage = crossedSublevel
    ? `Evolução detectada! Seu nível adaptativo subiu para HSK ${nextEstimated.toFixed(1)}.`
    : null;

  return { updatedProfile, levelUpMessage };
}

/**
 * Produce humanized Portuguese insights ("Onde você brilha" vs "Próximo passo recomendado").
 */
export function generateProgressInsights(
  profile: AdaptiveProfile,
  masteredCount: number,
  dueReviewsCount: number
) {
  const pillars: Array<{
    key: "listening" | "reading" | "writing" | "characters";
    label: string;
    score: number;
  }> = [
    { key: "listening", label: "Audição", score: profile.skills.listening },
    { key: "reading", label: "Leitura", score: profile.skills.reading },
    { key: "writing", label: "Escrita & Estrutura", score: profile.skills.writing },
    { key: "characters", label: "Caracteres & Radicais", score: profile.skills.characters },
  ];

  const sorted = [...pillars].sort((a, b) => b.score - a.score);
  const strongest = sorted[0];
  const weakest = sorted[sorted.length - 1];

  const hasStarted =
    profile.sessions.length > 0 ||
    profile.examHistory.length > 0 ||
    masteredCount > 0 ||
    pillars.some((p) => p.score > 0);

  const currentFloor = Math.floor(profile.estimatedHSK);
  const nextLevel = Math.min(9, currentFloor + 1);
  const pctToNext = currentFloor >= 9 ? 100 : Math.round((profile.estimatedHSK - currentFloor) * 100);

  const heroSummary = !hasStarted
    ? "Conclua sua primeira lição de escrita ou simulado rápido para começar a registrar seu progresso real no HSK 1."
    : currentFloor >= 9
      ? `Você atingiu proficiência máxima no HSK 9 (Avançado) com ${masteredCount} palavras dominadas. Continue expandindo nuances no AI Chat.`
      : `Você já completou ${pctToNext}% da etapa rumo ao HSK ${nextLevel}. Pratique ${weakest.label.toLowerCase()} para acelerar seu próximo avanço.`;

  const shineText = !hasStarted
    ? "Seus 4 pilares de proficiência serão preenchidos automaticamente assim que você concluir a primeira atividade."
    : `Seu ponto mais forte hoje é ${strongest.label} (${strongest.score}%), sustentado por ${masteredCount} ${masteredCount === 1 ? "palavra dominada" : "palavras dominadas"}.`;

  const nextActionLabel = !hasStarted
    ? "Começar 1ª prática no Character Lab"
    : dueReviewsCount > 0
      ? `Revisar ${dueReviewsCount} ${dueReviewsCount === 1 ? "caractere pendente" : "caracteres pendentes"} agora`
      : weakest.key === "characters"
        ? "Praticar radicais e caligrafia"
        : `Fazer simulado focado em ${weakest.label}`;

  const nextActionRoute: "exam" | "hanzi" =
    !hasStarted || dueReviewsCount > 0 || weakest.key === "characters" ? "hanzi" : "exam";

  const nextStepText = !hasStarted
    ? "Comece traçando seus primeiros caracteres HSK 1 no Character Lab ou faça um simulado rápido para calibrar seus pilares."
    : profile.weakPoints.length > 0
      ? `Notamos espaço para reforçar "${profile.weakPoints[0]}" e elevar ${weakest.label} (${weakest.score}%). Uma sessão curta já recalibra seu perfil.`
      : `Praticar ${weakest.label} (${weakest.score}%) no nível HSK ${profile.targetHSK} é o caminho mais rápido para avançar.`;

  return {
    pillars,
    strongest,
    weakest,
    pctToNext,
    nextLevel,
    heroSummary,
    shineText,
    nextStepText,
    nextActionLabel,
    nextActionRoute,
  };
}
