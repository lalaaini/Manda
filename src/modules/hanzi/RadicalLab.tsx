import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookmarkPlus,
  CheckCircle2,
  FlaskConical,
  Grid,
  HelpCircle,
  Lightbulb,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import {
  RADICAL_COMBINATIONS,
  SEED_RADICALS,
} from "../../data/seedRadicals";
import {
  buildDynamicRadicalQuiz,
  DynamicRadicalQuizItem,
} from "../../services/quizEngine";
import { RadicalItem } from "../../types";
import { speakChinese } from "../../services/speechService";
import { useLearning } from "../../context/LearningContext";
import { HelpTooltip } from "../../components/ui/HelpTooltip";

const CATEGORIES: Array<{ id: "all" | RadicalItem["category"]; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "natureza", label: "Natureza" },
  { id: "humano", label: "Humano" },
  { id: "acao", label: "Ação" },
  { id: "objeto", label: "Objeto" },
  { id: "conceito", label: "Conceito" },
];

const STROKE_GROUPS = [
  { id: "all", label: "Todos os traços" },
  { id: "1-3", label: "1–3 traços" },
  { id: "4-5", label: "4–5 traços" },
  { id: "6-8", label: "6–8 traços" },
  { id: "9+", label: "9+ traços" },
] as const;

type StrokeGroupId = (typeof STROKE_GROUPS)[number]["id"];

const BUILDER_CORE_SYMBOLS = new Set([
  "女",
  "子",
  "木",
  "日",
  "月",
  "水",
  "青",
  "言",
  "心",
  "人",
  "马",
  "口",
  "门",
  "耳",
  "田",
  "力",
  "手",
  "目",
]);

function matchesStrokeGroup(strokes: number, group: StrokeGroupId): boolean {
  if (group === "all") return true;
  if (group === "1-3") return strokes >= 1 && strokes <= 3;
  if (group === "4-5") return strokes >= 4 && strokes <= 5;
  if (group === "6-8") return strokes >= 6 && strokes <= 8;
  return strokes >= 9;
}

export function RadicalLab() {
  const { speechRate, recordPracticeSession, addWordToReview } = useLearning();
  const [subMode, setSubMode] = useState<"grid" | "builder" | "quiz">("grid");
  const [category, setCategory] = useState<"all" | RadicalItem["category"]>("all");
  const [strokeGroup, setStrokeGroup] = useState<StrokeGroupId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(48);
  const [modalRadical, setModalRadical] = useState<RadicalItem | null>(null);

  const [selectedPair, setSelectedPair] = useState<string[]>(["女", "子"]);

  // Dynamic, option-shuffled, non-repeating quiz across all 214 Kangxi radicals
  const seenQuizIdsRef = useRef<Set<string>>(new Set());
  const [quizQuestions, setQuizQuestions] = useState<DynamicRadicalQuizItem[]>(() => {
    const initial = buildDynamicRadicalQuiz(SEED_RADICALS, 8, new Set());
    seenQuizIdsRef.current = initial.nextSeenIds;
    return initial.questions;
  });
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<string | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: SEED_RADICALS.length };
    for (const r of SEED_RADICALS) {
      counts[r.category] = (counts[r.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredRadicals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SEED_RADICALS.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (!matchesStrokeGroup(r.strokes, strokeGroup)) return false;
      if (!q) return true;
      const cleanNum = q.replace(/^#/, "");
      const hay = [
        String(r.number),
        r.symbol,
        r.variant ?? "",
        r.pinyin,
        r.pinyin.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
        r.namePt,
        r.meaningPt,
        ...r.examples.map((e) => `${e.hanzi} ${e.pinyin} ${e.meaning}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q) || String(r.number) === cleanNum;
    });
  }, [category, strokeGroup, searchQuery]);

  const displayedRadicals = useMemo(
    () => filteredRadicals.slice(0, visibleLimit),
    [filteredRadicals, visibleLimit]
  );

  const builderRadicals = useMemo(
    () => SEED_RADICALS.filter((r) => BUILDER_CORE_SYMBOLS.has(r.symbol)),
    []
  );

  const matchedCombination = useMemo(() => {
    if (selectedPair.length !== 2) return null;
    const sortedSel = [...selectedPair].sort().join("+");
    return (
      RADICAL_COMBINATIONS.find((c) => {
        const sortedRef = [...c.radicals].sort().join("+");
        return sortedRef === sortedSel;
      }) ?? null
    );
  }, [selectedPair]);

  const handleToggleBuilderRadical = (symbol: string) => {
    speakChinese(symbol, { rate: speechRate });
    setSelectedPair((prev) => (prev.length >= 2 ? [symbol] : [...prev, symbol]));
  };

  const currentQuiz = quizQuestions[quizIdx];

  const handleQuizAnswer = (opt: string) => {
    if (quizPick || !currentQuiz) return;
    setQuizPick(opt);
    if (opt === currentQuiz.correctAnswer) {
      setQuizCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= quizQuestions.length) {
      const accuracy = Math.round(
        (quizCorrectCount / Math.max(1, quizQuestions.length)) * 100
      );
      setQuizDone(true);
      recordPracticeSession({
        type: "radical",
        accuracy,
        label: "Quiz dos 214 Radicais Kangxi",
        skillKey: "characters",
      });
    } else {
      setQuizIdx((i) => i + 1);
      setQuizPick(null);
    }
  };

  const startFreshQuiz = () => {
    const nextRound = buildDynamicRadicalQuiz(
      SEED_RADICALS,
      8,
      seenQuizIdsRef.current
    );
    seenQuizIdsRef.current = nextRound.nextSeenIds;
    setQuizQuestions(nextRound.questions);
    setQuizIdx(0);
    setQuizPick(null);
    setQuizCorrectCount(0);
    setQuizDone(false);
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      {/* Header & Clean Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
              Radical Lab · 214 Radicais Kangxi
            </h1>
            <HelpTooltip
              title="Os 214 Radicais Kangxi (康熙部首)"
              content="Catálogo oficial completo dos 214 radicais do Mandarim. Clique em qualquer card para explorar a evolução pictográfica, como deduzir palavras e 3 exemplos reais."
              side="right"
            />
          </div>
          <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
            Pesquise por número (#1–#214), caractere, variante (氵, 忄, 讠), Pinyin ou significado.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-[#F2F2F5] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubMode("grid")}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              subMode === "grid"
                ? "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Biblioteca ({SEED_RADICALS.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode("builder")}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              subMode === "builder"
                ? "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Construtor
          </button>
          <button
            type="button"
            onClick={() => setSubMode("quiz")}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              subMode === "quiz"
                ? "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Quiz Dinâmico
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: FULL 214 KANGXI RADICAL LIBRARY ==================== */}
      {subMode === "grid" && (
        <div className="space-y-5">
          {/* Search + Category + Stroke Filters */}
          <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[22px] p-4 space-y-3.5 shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="radical-search-input"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleLimit(48);
                  }}
                  placeholder="Buscar entre os 214 radicais (ex: água, shui, 氵, #85, dragão)..."
                  aria-label="Buscar radicais Kangxi"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs sm:text-sm text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#6E6E77] dark:placeholder:text-[#9898A2] focus:bg-white dark:focus:bg-[#16161B] focus:border-[#5B7CFA] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {STROKE_GROUPS.map((sg) => (
                  <button
                    key={sg.id}
                    type="button"
                    onClick={() => {
                      setStrokeGroup(sg.id);
                      setVisibleLimit(48);
                    }}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      strokeGroup === sg.id
                        ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                        : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                    }`}
                  >
                    {sg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECECF0] dark:border-white/[0.08]">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      setVisibleLimit(48);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      category === cat.id
                        ? "bg-[#5B7CFA] text-white border-[#5B7CFA]"
                        : "bg-white dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                    }`}
                  >
                    {cat.label} ({categoryCounts[cat.id] ?? 0})
                  </button>
                ))}
              </div>

              <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                Exibindo {displayedRadicals.length} de {filteredRadicals.length} radicais
              </span>
            </div>
          </div>

          {filteredRadicals.length === 0 ? (
            <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[22px] p-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                Nenhum radical encontrado para &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCategory("all");
                  setStrokeGroup("all");
                }}
                className="text-xs font-semibold text-[#5B7CFA] hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              <div
                data-testid="radical-grid"
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3.5"
              >
                {displayedRadicals.map((rad) => (
                  <button
                    key={rad.id}
                    type="button"
                    onClick={() => {
                      setModalRadical(rad);
                      speakChinese(rad.symbol, { rate: speechRate });
                    }}
                    aria-label={`Abrir radical #${rad.number} ${rad.symbol} — ${rad.namePt}`}
                    className="group bg-white dark:bg-[#16161B] hover:border-[#5B7CFA] hover:bg-[#5B7CFA]/[0.04] dark:hover:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.03)] dark:shadow-none rounded-[20px] p-4 text-center transition-all flex flex-col items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="w-full flex items-center justify-between text-[10px] font-bold text-[#9898A2] tabular-nums">
                      <span>#{rad.number}</span>
                      <span>{rad.strokes}t</span>
                    </div>

                    <div className="flex items-baseline justify-center gap-1.5">
                      <span className="font-hanzi text-4xl font-bold text-[#141418] dark:text-[#F5F5F7] group-hover:text-[#5B7CFA] transition-colors">
                        {rad.symbol}
                      </span>
                      {rad.variant && (
                        <span className="font-hanzi text-lg font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                          /{rad.variant}
                        </span>
                      )}
                    </div>

                    <div className="w-full">
                      <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7] leading-tight truncate">
                        {rad.namePt}
                      </p>
                      <p className="text-[11px] text-[#5B7CFA] font-medium mt-0.5">
                        {rad.pinyin}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {displayedRadicals.length < filteredRadicals.length && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 48)}
                    className="px-5 py-2.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] hover:text-[#5B7CFA] transition-colors cursor-pointer"
                  >
                    Carregar mais (+48)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredRadicals.length)}
                    className="px-5 py-2.5 rounded-full bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/18 border border-[#5B7CFA]/30 text-xs font-semibold text-[#5B7CFA] hover:bg-[#5B7CFA] hover:text-white transition-colors cursor-pointer"
                  >
                    Mostrar todos ({filteredRadicals.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 2: FOCUSED RADICAL CONSTRUCTOR ==================== */}
      {subMode === "builder" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-[#16161B] rounded-[24px] p-6 border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                Selecione 2 radicais para sintetizar um caractere composto
              </p>
              <button
                type="button"
                onClick={() => setSelectedPair([])}
                className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
              >
                Limpar
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {builderRadicals.map((rad) => {
                const picked = selectedPair.includes(rad.symbol);
                return (
                  <button
                    key={rad.id}
                    type="button"
                    onClick={() => handleToggleBuilderRadical(rad.symbol)}
                    className={`px-3.5 h-12 rounded-2xl font-hanzi text-xl font-bold transition-colors border cursor-pointer flex items-center gap-1 ${
                      picked
                        ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7] shadow-xs"
                        : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                    }`}
                  >
                    <span>{rad.symbol}</span>
                    {rad.variant && (
                      <span
                        className={`text-xs ${
                          picked
                            ? "opacity-75"
                            : "text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        ({rad.variant})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#ECECF0] dark:border-white/[0.08] space-y-2.5">
              <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                Combinações clássicas:
              </p>
              <div className="flex flex-wrap gap-2">
                {RADICAL_COMBINATIONS.map((comb) => (
                  <button
                    key={comb.id}
                    type="button"
                    onClick={() => {
                      setSelectedPair(comb.radicals);
                      speakChinese(comb.resultHanzi, { rate: speechRate });
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold font-hanzi border transition-colors cursor-pointer ${
                      matchedCombination?.id === comb.id
                        ? "bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] border-[#5B7CFA]/35"
                        : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                    }`}
                  >
                    {comb.radicals[0]} + {comb.radicals[1]} = {comb.resultHanzi}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-6 sm:p-7 space-y-5">
            <p className="text-xs font-semibold text-[#5B7CFA]">Resultado da Síntese</p>

            <div className="flex items-center justify-center gap-3 py-2">
              <div className="w-16 h-16 rounded-2xl bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] font-hanzi text-3xl font-bold text-[#141418] dark:text-[#F5F5F7] flex items-center justify-center">
                {selectedPair[0] || "?"}
              </div>
              <Plus className="w-5 h-5 text-[#5B7CFA]" />
              <div className="w-16 h-16 rounded-2xl bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] font-hanzi text-3xl font-bold text-[#141418] dark:text-[#F5F5F7] flex items-center justify-center">
                {selectedPair[1] || "?"}
              </div>
              <span className="text-xl font-bold text-[#9898A2]">=</span>
              <div
                className={`w-20 h-20 rounded-2xl font-hanzi text-5xl font-bold flex items-center justify-center ${
                  matchedCombination
                    ? "bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] border-2 border-[#5B7CFA]/35"
                    : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#9898A2] border border-dashed border-[#D8D8E0] dark:border-white/15"
                }`}
              >
                {matchedCombination ? matchedCombination.resultHanzi : "?"}
              </div>
            </div>

            {matchedCombination ? (
              <div className="space-y-3 pt-4 border-t border-[#ECECF0] dark:border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-lg font-display font-bold text-[#141418] dark:text-[#F5F5F7]">
                      {matchedCombination.pinyin} · {matchedCombination.meaningPt}
                    </p>
                    <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                      HSK {matchedCombination.hskLevel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakChinese(matchedCombination.resultHanzi, { rate: speechRate })
                    }
                    aria-label="Ouvir resultado"
                    className="p-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#5B7CFA] hover:bg-[#5B7CFA]/12 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed break-words">
                  {matchedCombination.etymologyPt}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {matchedCombination.family.map((fam) => (
                    <button
                      key={fam.hanzi}
                      type="button"
                      onClick={() => {
                        speakChinese(fam.hanzi, { rate: speechRate });
                        addWordToReview(
                          { hanzi: fam.hanzi, pinyin: fam.pinyin, meaning: fam.meaning },
                          matchedCombination.hskLevel
                        );
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA] text-xs text-[#141418] dark:text-[#F5F5F7] cursor-pointer"
                    >
                      <strong className="font-hanzi mr-1">{fam.hanzi}</strong>
                      {fam.meaning}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] text-center pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
                Combine pares clássicos como 日 + 月, 女 + 子, 水 + 青 ou 人 + 木.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: DYNAMIC SHUFFLED RADICAL QUIZ ==================== */}
      {subMode === "quiz" && currentQuiz && (
        <div className="max-w-2xl mx-auto">
          {quizDone ? (
            <div className="bg-white dark:bg-[#16161B] rounded-[24px] p-8 text-center space-y-4 border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#4CE0B3]/20 text-[#0F766E] dark:text-[#4CE0B3] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                Rodada Concluída ({quizCorrectCount}/{quizQuestions.length})
              </h2>
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                Cada nova rodada sorteia radicais inéditos dos 214 Kangxi com alternativas embaralhadas.
              </p>
              <button
                type="button"
                onClick={startFreshQuiz}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Nova Rodada Sem Repetições
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#16161B] rounded-[24px] p-6 sm:p-8 border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none space-y-6">
              <div className="flex items-center justify-between text-xs text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                <span className="font-semibold text-[#141418] dark:text-[#F5F5F7] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#5B7CFA]" />
                  Questão {quizIdx + 1} de {quizQuestions.length}
                </span>
                <span>Acertos: {quizCorrectCount}</span>
              </div>

              <div className="flex items-center gap-5 bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-5">
                <div className="w-20 h-20 rounded-2xl bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 border border-[#5B7CFA]/30 font-hanzi text-5xl font-bold flex items-center justify-center text-[#5B7CFA] shrink-0">
                  {currentQuiz.targetSymbol}
                </div>
                <div className="space-y-1 min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#141418] dark:text-[#F5F5F7] break-words">
                    {currentQuiz.promptPt}
                  </h2>
                  <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] break-words">
                    Dica: {currentQuiz.hintPt}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuiz.options.map((opt, idx) => {
                  const letter = ["A", "B", "C", "D"][idx] ?? "";
                  const isPicked = quizPick === opt;
                  const isRight = opt === currentQuiz.correctAnswer;
                  let style =
                    "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]";
                  if (quizPick) {
                    if (isRight)
                      style =
                        "bg-[#4CE0B3]/15 text-[#0F766E] dark:text-[#4CE0B3] border-[#4CE0B3]";
                    else if (isPicked)
                      style =
                        "bg-[#FEF2F2] dark:bg-[#2A1417] text-[#B91C1C] dark:text-[#F87171] border-[#EF4444]";
                    else
                      style =
                        "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#9898A2] opacity-55 border-transparent";
                  }
                  return (
                    <button
                      key={`${opt}-${idx}`}
                      type="button"
                      disabled={Boolean(quizPick)}
                      onClick={() => handleQuizAnswer(opt)}
                      className={`p-4 rounded-[20px] text-left text-sm font-semibold border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${style}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/10 text-[11px] font-bold text-[#6E6E77] dark:text-[#9898A2] flex items-center justify-center shrink-0">
                          {letter}
                        </span>
                        <span className="break-words">{opt}</span>
                      </span>
                      {quizPick && isRight && (
                        <CheckCircle2 className="w-4 h-4 text-[#10B981] dark:text-[#4CE0B3] shrink-0" />
                      )}
                      {quizPick && isPicked && !isRight && (
                        <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {quizPick && (
                <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#6E6E77] dark:text-[#C8C8D0] flex-1 leading-relaxed break-words">
                    {currentQuiz.explanationPt}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="px-5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 cursor-pointer"
                  >
                    {quizIdx + 1 >= quizQuestions.length ? "Ver Resultado" : "Próximo"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== RICH KANGXI RADICAL DETAIL MODAL ==================== */}
      <AnimatePresence>
        {modalRadical && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="radical-modal-title"
            data-testid="radical-detail-modal"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141418]/45 backdrop-blur-xs overflow-y-auto"
            onClick={() => setModalRadical(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-2xl p-6 space-y-5 my-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <span className="w-16 h-16 rounded-2xl bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 border border-[#5B7CFA]/30 text-[#5B7CFA] font-hanzi text-4xl font-bold flex items-center justify-center shrink-0">
                    {modalRadical.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#5B7CFA]">
                      <span>Kangxi #{modalRadical.number}</span>
                      <span>·</span>
                      <span>
                        {modalRadical.strokes} {modalRadical.strokes === 1 ? "traço" : "traços"}
                      </span>
                      {modalRadical.variant && (
                        <>
                          <span>·</span>
                          <span className="font-hanzi">Variante: {modalRadical.variant}</span>
                        </>
                      )}
                    </div>
                    <h2
                      id="radical-modal-title"
                      className="font-display text-xl font-extrabold text-[#141418] dark:text-[#F5F5F7] mt-0.5 break-words"
                    >
                      {modalRadical.namePt}{" "}
                      <span className="text-sm font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                        ({modalRadical.pinyin})
                      </span>
                    </h2>
                    <p className="text-xs font-medium text-[#6E6E77] dark:text-[#C8C8D0] mt-0.5 break-words">
                      {modalRadical.meaningPt}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalRadical(null)}
                  aria-label="Fechar detalhes do radical"
                  className="p-2 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F2F2F5] dark:hover:bg-[#1E1E24] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[18px] p-4 text-xs text-[#141418] dark:text-[#E5E5EA] leading-relaxed break-words">
                  <strong className="block text-[11px] uppercase tracking-wider text-[#6E6E77] dark:text-[#9898A2] mb-1">
                    Significado Original & Evolução
                  </strong>
                  {modalRadical.evolutionPt}
                </div>

                <div className="bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/16 border border-[#5B7CFA]/25 rounded-[18px] p-4 text-xs text-[#141418] dark:text-[#E5E5EA] leading-relaxed break-words">
                  <strong className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#5B7CFA] mb-1">
                    <Lightbulb className="w-3.5 h-3.5" />
                    Como deduzir o sentido das palavras
                  </strong>
                  {modalRadical.deductionPt}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                    Exemplos reais com este radical ({modalRadical.examples.length})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakChinese(modalRadical.symbol, { rate: speechRate })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B7CFA] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Ouvir radical
                  </button>
                </div>

                <div className="space-y-2">
                  {modalRadical.examples.map((ex) => (
                    <div
                      key={ex.hanzi}
                      className="flex items-center justify-between gap-2 px-4 py-3 rounded-[18px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08]"
                    >
                      <button
                        type="button"
                        onClick={() => speakChinese(ex.hanzi, { rate: speechRate })}
                        className="flex items-center gap-3 text-left cursor-pointer min-w-0"
                      >
                        <span className="font-hanzi text-2xl font-bold text-[#141418] dark:text-[#F5F5F7] shrink-0">
                          {ex.hanzi}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#5B7CFA]">
                            {ex.pinyin}
                          </p>
                          <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] break-words">
                            {ex.meaning}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          addWordToReview({
                            hanzi: ex.hanzi,
                            pinyin: ex.pinyin,
                            meaning: ex.meaning,
                          })
                        }
                        aria-label={`Salvar ${ex.hanzi} para revisão`}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[11px] font-semibold text-[#141418] dark:text-[#E5E5EA] hover:border-[#5B7CFA] hover:text-[#5B7CFA] transition-colors shrink-0 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Revisar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
