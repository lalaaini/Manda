import { ExamQuestion, RadicalItem } from "../types";

export type RandomFn = () => number;

/**
 * Pure Fisher-Yates shuffle returning a new array without mutating the input.
 */
export function shuffleArray<T>(
  items: readonly T[],
  rng: RandomFn = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles multiple-choice options and word_order scrambledTokens so the correct
 * answer is never predictably fixed in position A (index 0).
 */
export function prepareQuestionForRender(
  question: ExamQuestion,
  rng: RandomFn = Math.random
): ExamQuestion {
  const next: ExamQuestion = { ...question };

  // Shuffle options for all choice-based questions (except canonical True/False order)
  if (
    question.questionType !== "true_false" &&
    Array.isArray(question.options) &&
    question.options.length > 1
  ) {
    next.options = shuffleArray(question.options, rng);
  }

  // Ensure word_order tokens are genuinely scrambled and not already equal to correctAnswer
  if (
    question.questionType === "word_order" &&
    Array.isArray(question.scrambledTokens) &&
    question.scrambledTokens.length > 1
  ) {
    const cleanTarget = (question.correctAnswer || "").replace(/[。！？，、\s]/g, "");
    let shuffled = shuffleArray(question.scrambledTokens, rng);
    let attempts = 0;
    while (
      attempts < 6 &&
      shuffled.join("").replace(/[。！？，、\s]/g, "") === cleanTarget
    ) {
      shuffled = shuffleArray(question.scrambledTokens, rng);
      attempts += 1;
    }
    next.scrambledTokens = shuffled;
  }

  return next;
}

/**
 * Prepares an entire exam/quiz question list by shuffling options/tokens on each question.
 */
export function prepareExamQuestions(
  questions: readonly ExamQuestion[],
  rng: RandomFn = Math.random
): ExamQuestion[] {
  return questions.map((q) => prepareQuestionForRender(q, rng));
}

/**
 * Selects up to `count` questions prioritizing unseen question IDs so users do not
 * receive repeated questions within the same study session. When the pool is exhausted,
 * resets seen history cleanly while avoiding immediate duplicates in the current draw.
 */
export function selectNonRepeatingQuestions(
  pool: readonly ExamQuestion[],
  count: number,
  seenIds: ReadonlySet<string>,
  rng: RandomFn = Math.random
): { selected: ExamQuestion[]; nextSeenIds: Set<string> } {
  if (pool.length === 0 || count <= 0) {
    return { selected: [], nextSeenIds: new Set(seenIds) };
  }

  const unseen = shuffleArray(
    pool.filter((q) => !seenIds.has(q.id)),
    rng
  );

  let chosen: ExamQuestion[] = unseen.slice(0, count);
  let nextSeen = new Set<string>(seenIds);

  if (chosen.length < count) {
    const chosenIds = new Set(chosen.map((q) => q.id));
    const recycled = shuffleArray(
      pool.filter((q) => !chosenIds.has(q.id)),
      rng
    );
    chosen = [...chosen, ...recycled.slice(0, count - chosen.length)];
    // Pool wrapped around; start fresh seen set containing the current session's draw
    nextSeen = new Set<string>();
  }

  for (const q of chosen) {
    nextSeen.add(q.id);
  }

  return {
    selected: prepareExamQuestions(chosen, rng),
    nextSeenIds: nextSeen,
  };
}

export interface DynamicRadicalQuizItem {
  id: string;
  mode: "meaning" | "guess_hanzi";
  promptPt: string;
  targetSymbol: string;
  hintPt: string;
  options: string[];
  correctAnswer: string;
  explanationPt: string;
}

/**
 * Generates non-repeating, option-shuffled quiz questions directly from the full
 * 214 Kangxi Radicals database.
 */
export function buildDynamicRadicalQuiz(
  radicals: readonly RadicalItem[],
  count: number = 8,
  seenIds: ReadonlySet<string> = new Set(),
  rng: RandomFn = Math.random
): { questions: DynamicRadicalQuizItem[]; nextSeenIds: Set<string> } {
  const usable = radicals.filter((r) => r.examples.length >= 2);
  if (usable.length < 4) {
    return { questions: [], nextSeenIds: new Set(seenIds) };
  }

  const unseen = shuffleArray(
    usable.filter((r) => !seenIds.has(r.id)),
    rng
  );
  let targets = unseen.slice(0, count);
  let nextSeen = new Set<string>(seenIds);

  if (targets.length < count) {
    const pickedIds = new Set(targets.map((r) => r.id));
    const rest = shuffleArray(
      usable.filter((r) => !pickedIds.has(r.id)),
      rng
    );
    targets = [...targets, ...rest.slice(0, count - targets.length)];
    nextSeen = new Set<string>();
  }

  const questions: DynamicRadicalQuizItem[] = targets.map((rad, index) => {
    nextSeen.add(rad.id);
    const distractors = shuffleArray(
      usable.filter((other) => other.id !== rad.id && other.namePt !== rad.namePt),
      rng
    ).slice(0, 3);

    const askByExample = index % 2 === 1 && rad.examples.length > 0;
    const sample = rad.examples[0];
    const displaySymbol = rad.variant ? `${rad.symbol} (${rad.variant})` : rad.symbol;

    if (askByExample) {
      const correct = `${rad.namePt} (${rad.pinyin})`;
      const options = shuffleArray(
        [correct, ...distractors.map((d) => `${d.namePt} (${d.pinyin})`)],
        rng
      );
      return {
        id: `dyn-rad-ex-${rad.number}-${index}`,
        mode: "guess_hanzi",
        targetSymbol: sample.hanzi,
        promptPt: `O caractere ${sample.hanzi} (${sample.meaning}) usa o radical Kangxi #${rad.number} (${displaySymbol}). Qual campo semântico ele traz?`,
        hintPt: `Pronúncia do exemplo: ${sample.pinyin}.`,
        options,
        correctAnswer: correct,
        explanationPt: `${displaySymbol} (${rad.pinyin}) significa "${rad.meaningPt}". ${rad.deductionPt}`,
      };
    }

    const correct = rad.meaningPt;
    const options = shuffleArray(
      [correct, ...distractors.map((d) => d.meaningPt)],
      rng
    );
    return {
      id: `dyn-rad-mean-${rad.number}-${index}`,
      mode: "meaning",
      targetSymbol: rad.variant || rad.symbol,
      promptPt: `Qual é o significado principal do radical Kangxi #${rad.number} (${displaySymbol} · ${rad.pinyin})?`,
      hintPt: `Aparece em ${rad.examples
        .slice(0, 3)
        .map((e) => `${e.hanzi} (${e.meaning})`)
        .join(", ")}.`,
      options,
      correctAnswer: correct,
      explanationPt: `${rad.evolutionPt} ${rad.deductionPt}`,
    };
  });

  return { questions, nextSeenIds: nextSeen };
}
