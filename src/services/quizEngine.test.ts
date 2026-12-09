import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDynamicRadicalQuiz,
  prepareQuestionForRender,
  selectNonRepeatingQuestions,
  shuffleArray,
} from "./quizEngine";
import { SEED_RADICALS } from "../data/seedRadicals";
import {
  buildNonRepeatingCuratedExam,
  CURATED_EXAM_POOL,
  SEED_HANZI,
} from "../data/seedHSK";
import { ALL_HSK3_LEVELS, getHSK3BandMeta } from "../data/hsk3Meta";
import { ExamQuestion } from "../types";

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test("Kangxi Radicals database contains all 214 official radicals with complete metadata and >= 3 examples each", () => {
  assert.equal(SEED_RADICALS.length, 214);
  const seenNumbers = new Set<number>();

  for (const r of SEED_RADICALS) {
    assert.ok(r.number >= 1 && r.number <= 214, `Invalid radical number ${r.number}`);
    assert.ok(!seenNumbers.has(r.number), `Duplicate radical number ${r.number}`);
    seenNumbers.add(r.number);
    assert.ok(r.symbol.length >= 1);
    assert.ok(r.pinyin.length >= 1);
    assert.ok(r.meaningPt.length >= 1);
    assert.ok(r.evolutionPt.length >= 8);
    assert.ok(r.deductionPt.length >= 8);
    assert.ok(
      r.examples.length >= 3,
      `Radical #${r.number} (${r.symbol}) has fewer than 3 examples`
    );
  }

  assert.equal(SEED_RADICALS[0].symbol, "一");
  assert.equal(SEED_RADICALS[84].symbol, "水");
  assert.equal(SEED_RADICALS[213].symbol, "龠");
});

test("prepareQuestionForRender shuffles options so the correct answer is not locked at index 0", () => {
  const sample: ExamQuestion = {
    id: "q-shuffle",
    section: "reading",
    questionType: "hanzi_pinyin_match",
    instructionPt: "Escolha o pinyin correto",
    promptHanzi: "图书馆",
    segments: [{ hanzi: "图书馆", pinyin: "túshūguǎn", meaning: "biblioteca" }],
    options: ["túshūguǎn", "tǔshūguàn", "túshùguǎn", "dúshūguǎn"],
    correctAnswer: "túshūguǎn",
    explanation: "túshūguǎn",
    grammarTag: "Tons",
    keyVocabulary: [],
  };

  const rng = makeSeededRng(42);
  const answerPositions = new Set<number>();
  for (let i = 0; i < 40; i += 1) {
    const prepared = prepareQuestionForRender(sample, rng);
    assert.equal(prepared.options?.length, 4);
    const idx = prepared.options!.indexOf(sample.correctAnswer);
    assert.ok(idx >= 0 && idx < 4);
    answerPositions.add(idx);
  }

  // Over 40 draws, correct answer must appear across all 4 positions (A, B, C, D)
  assert.equal(answerPositions.size, 4);
  // Input must never be mutated
  assert.equal(sample.options![0], "túshūguǎn");
});

test("selectNonRepeatingQuestions avoids repeats across consecutive quiz runs", () => {
  const rng = makeSeededRng(101);
  const pool = CURATED_EXAM_POOL.filter((q) => q.band === "iniciante");
  assert.ok(pool.length >= 10);

  const first = selectNonRepeatingQuestions(pool, 5, new Set(), rng);
  assert.equal(first.selected.length, 5);
  const firstIds = new Set(first.selected.map((q) => q.id));

  const second = selectNonRepeatingQuestions(pool, 5, first.nextSeenIds, rng);
  assert.equal(second.selected.length, 5);

  for (const q of second.selected) {
    assert.ok(!firstIds.has(q.id), `Question ${q.id} should not repeat before pool exhaustion`);
  }
});

test("buildDynamicRadicalQuiz generates shuffled non-repeating questions from 214 radicals", () => {
  const rng = makeSeededRng(77);
  const first = buildDynamicRadicalQuiz(SEED_RADICALS, 8, new Set(), rng);
  assert.equal(first.questions.length, 8);

  const positions = new Set<number>();
  for (const q of first.questions) {
    assert.equal(q.options.length, 4);
    const idx = q.options.indexOf(q.correctAnswer);
    assert.ok(idx >= 0);
    positions.add(idx);
  }
  assert.ok(positions.size >= 2, "Dynamic radical quiz should distribute correct answers");

  const second = buildDynamicRadicalQuiz(SEED_RADICALS, 8, first.nextSeenIds, rng);
  assert.equal(second.questions.length, 8);
  assert.equal(second.nextSeenIds.size, 16);
});

test("HSK 3.0 taxonomy covers levels 1 to 9 across 3 bands with vocabulary and curated exams", () => {
  assert.deepEqual(ALL_HSK3_LEVELS, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(getHSK3BandMeta(1).id, "iniciante");
  assert.equal(getHSK3BandMeta(5).id, "intermediario");
  assert.equal(getHSK3BandMeta(9).id, "avancado");

  // Seed Hanzi has entries for HSK 7, 8, and 9
  for (const advLvl of [7, 8, 9] as const) {
    const items = SEED_HANZI.filter((h) => h.hskLevel === advLvl);
    assert.ok(items.length >= 3, `Expected >= 3 seed Hanzi items for HSK ${advLvl}`);
  }

  // Curated exams work cleanly for HSK 1, HSK 5, and HSK 9
  for (const lvl of [1, 5, 9] as const) {
    const { exam } = buildNonRepeatingCuratedExam(lvl, new Set(), 6);
    assert.equal(exam.hskLevel, lvl);
    assert.equal(exam.questions.length, 6);
  }

  // Pure shuffleArray preserves all elements
  const original = [1, 2, 3, 4, 5];
  const shuffled = shuffleArray(original, makeSeededRng(7));
  assert.deepEqual([...shuffled].sort(), original);
});
