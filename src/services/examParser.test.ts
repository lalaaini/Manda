import test from "node:test";
import assert from "node:assert/strict";
import {
  extractErrorMessage,
  extractJsonString,
  parseResilientJson,
  validateAndNormalizeExamPayload,
} from "./examParser";

test("extractErrorMessage never returns [object Object] for nested error payloads", () => {
  assert.equal(
    extractErrorMessage({ error: { message: "Cota temporariamente excedida" } }),
    "Cota temporariamente excedida"
  );
  assert.equal(
    extractErrorMessage({ error: "Servidor indisponível" }),
    "Servidor indisponível"
  );
  assert.equal(
    extractErrorMessage(new Error("[object Object]"), "Mensagem amigável"),
    "Mensagem amigável"
  );
  assert.equal(
    extractErrorMessage({ status: 502, detail: "Bad Gateway" }),
    "Bad Gateway"
  );
  const genericObjMsg = extractErrorMessage({ code: 500, reason: "" });
  assert.notEqual(genericObjMsg, "[object Object]");
});

test("extractJsonString strips markdown fences and surrounding prose", () => {
  const fenced = 'Aqui está o simulado:\n```json\n{"title":"HSK 2","questions":[]}\n```\nBoa prova!';
  assert.equal(extractJsonString(fenced), '{"title":"HSK 2","questions":[]}');
  const parsed = parseResilientJson<{ title: string }>(fenced);
  assert.equal(parsed.title, "HSK 2");
});

test("validateAndNormalizeExamPayload validates questions and guarantees correctAnswer in options", () => {
  const payload = {
    title: "Simulado HSK 3",
    hskLevel: 3,
    estimatedMinutes: 14,
    questions: [
      {
        id: "q1",
        section: "reading",
        questionType: "mcq",
        instructionPt: "Escolha o significado correto.",
        promptHanzi: "我每天学习中文。",
        promptPinyin: "Wǒ měitiān xuéxí Zhōngwén.",
        options: ["Eu estudo chinês todos os dias.", "Eu trabalho amanhã.", "Eu gosto de chá.", "Ele foi viajar."],
        correctAnswer: "Eu estudo chinês todos os dias.",
        explanation: "每天 significa todos os dias e 学习 significa estudar.",
        grammarTag: "Rotina",
      },
      {
        id: "q2",
        section: "listening",
        questionType: "true_false",
        promptHanzi: "他喜欢喝茶。",
        audioScript: "我哥哥非常喜欢喝绿茶。",
        correctAnswer: "Verdadeiro (对)",
      },
      {
        // Invalid question missing prompt should be dropped gracefully
        id: "q-bad",
        section: "reading",
        questionType: "mcq",
        options: [],
      },
    ],
  };

  const exam = validateAndNormalizeExamPayload(payload, 3, "adaptive");
  assert.equal(exam.hskLevel, 3);
  assert.equal(exam.questions.length, 2);
  assert.equal(exam.questions[0].segments.length, 1);
  assert.deepEqual(exam.questions[1].options, ["Verdadeiro (对)", "Falso (错)"]);
  assert.equal(exam.questions[1].correctAnswer, "Verdadeiro (对)");
});

test("validateAndNormalizeExamPayload throws friendly message when zero valid questions exist", () => {
  assert.throws(
    () => validateAndNormalizeExamPayload({ title: "Vazio", questions: [] }, 2),
    /não retornou questões válidas/i
  );
});
