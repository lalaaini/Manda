import React, { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  List,
  Loader2,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { HanziItem, HSKLevel, SRSRating, WordStatus } from "../../types";
import { SmartHanziText } from "../../components/ui/SmartHanziText";
import { HelpTooltip } from "../../components/ui/HelpTooltip";
import { TianZiGeCanvas } from "./TianZiGeCanvas";
import { speakChinese } from "../../services/speechService";
import { expandHanziWithAI } from "../../services/geminiService";

const SRS_BUTTONS: Array<{
  id: SRSRating;
  label: string;
  hint: string;
  cls: string;
}> = [
  {
    id: "again",
    label: "Deu branco",
    hint: "Hoje",
    cls: "bg-[#FFD2C2] dark:bg-[#3A1E1B] text-[#141418] dark:text-[#FFBEB0] border border-transparent hover:brightness-95 dark:hover:brightness-110",
  },
  {
    id: "hard",
    label: "Quase lá",
    hint: "1d",
    cls: "bg-[#FFE2A6] dark:bg-[#382C16] text-[#141418] dark:text-[#FFE09E] border border-transparent hover:brightness-95 dark:hover:brightness-110",
  },
  {
    id: "good",
    label: "Foi bem",
    hint: "4d",
    cls: "bg-[#C7DCFF] dark:bg-[#1E2A45] text-[#141418] dark:text-[#B9D1FF] border border-transparent hover:brightness-95 dark:hover:brightness-110",
  },
  {
    id: "easy",
    label: "Moleza",
    hint: "Dominar",
    cls: "bg-[#B7F2D9] dark:bg-[#14362C] text-[#141418] dark:text-[#8DF0CD] border border-transparent hover:brightness-95 dark:hover:brightness-110",
  },
];

/**
 * Character Lab — Clean Light Mode 2-column workspace:
 * Left Column (~30%): Character, meaning, Pinyin, audio button, SRS rating & collapsible details accordion.
 * Right Column (~70%): Spacious, centered Calligraphy Canvas (460px) with auto-advance on completion.
 */
export function HanziModule() {
  const {
    hanziDeck,
    srsMap,
    rateHanziSRS,
    addHanziItems,
    recordPracticeSession,
    speechRate,
    profile,
    showToast,
  } = useLearning();

  const [hskFilter, setHskFilter] = useState<"all" | HSKLevel>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | WordStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(hanziDeck[0]?.id ?? "");
  const [deckDrawerOpen, setDeckDrawerOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);

  const getWordStatus = useCallback(
    (hanzi: string): WordStatus => {
      const rec = srsMap[hanzi];
      if (!rec) return "new";
      return rec.status;
    },
    [srsMap]
  );

  const filteredDeck = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hanziDeck.filter((item) => {
      if (hskFilter !== "all" && item.hskLevel !== hskFilter) return false;
      const st = getWordStatus(item.hanzi);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (q) {
        return (
          item.hanzi.includes(q) ||
          item.pinyin.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q) ||
          item.radical.includes(q)
        );
      }
      return true;
    });
  }, [hanziDeck, hskFilter, statusFilter, searchQuery, getWordStatus]);

  const activeIndex = useMemo(() => {
    const idx = filteredDeck.findIndex((item) => item.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [filteredDeck, selectedId]);

  const activeItem: HanziItem | null =
    filteredDeck[activeIndex] ?? hanziDeck[0] ?? null;

  const handleStep = useCallback(
    (delta: number) => {
      if (filteredDeck.length === 0) return;
      const nextIdx = (activeIndex + delta + filteredDeck.length) % filteredDeck.length;
      setSelectedId(filteredDeck[nextIdx].id);
    },
    [filteredDeck, activeIndex]
  );

  const handleRate = (rating: SRSRating) => {
    if (!activeItem) return;
    rateHanziSRS(activeItem.hanzi, rating);
    if (activeIndex + 1 < filteredDeck.length) {
      setSelectedId(filteredDeck[activeIndex + 1].id);
    }
  };

  const handleExpandDeck = async () => {
    setIsExpanding(true);
    try {
      const targetLvl: HSKLevel =
        hskFilter === "all" ? profile.targetHSK : hskFilter;
      const items = await expandHanziWithAI({
        hskLevel: targetLvl,
        exclude: hanziDeck.map((h) => h.hanzi),
        query: searchQuery.trim() || undefined,
      });
      if (items.length > 0) {
        addHanziItems(items);
        setSelectedId(items[0].id);
        setDeckDrawerOpen(false);
        showToast(
          `${items.length} novos caracteres adicionados`,
          `Baralho HSK ${targetLvl} expandido com IA.`,
          "mint"
        );
      }
    } catch (err) {
      showToast(
        "Expansão com IA indisponível",
        err instanceof Error ? err.message : "Tente novamente em instantes.",
        "coral"
      );
    } finally {
      setIsExpanding(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Compact Top Studio Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            Character Lab
          </h1>
          <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
            {filteredDeck.length > 0
              ? `${activeIndex + 1} de ${filteredDeck.length}`
              : "0 itens"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Caractere anterior"
              className="p-2 rounded-full text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F4F4F7] dark:hover:bg-[#1E1E24] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Próximo caractere"
              className="p-2 rounded-full text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F4F4F7] dark:hover:bg-[#1E1E24] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDeckDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            Trocar Caractere ({hanziDeck.length})
          </button>
        </div>
      </div>

      {/* ==================== 30% INFO / 70% GIANT CANVAS LAYOUT ==================== */}
      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT COLUMN (~30% = 4 cols): Character, Pinyin, Meaning, Audio & SRS */}
          <div className="lg:col-span-4 bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              {/* Metadata row */}
              <div className="flex items-center justify-between text-xs text-[#6E6E77] dark:text-[#9898A2]">
                <span className="font-semibold text-[#141418] dark:text-[#F5F5F7]">
                  HSK {activeItem.hskLevel} · {activeItem.strokes} traços
                </span>
                {getWordStatus(activeItem.hanzi) === "mastered" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#15805D] dark:text-[#4CE0B3]">
                    <Check className="w-3.5 h-3.5" />
                    Dominado
                  </span>
                ) : (
                  <span className="font-medium">
                    Radical <strong className="font-hanzi text-[#141418] dark:text-[#F5F5F7]">{activeItem.radical}</strong>
                  </span>
                )}
              </div>

              {/* Clean Character Focal Display */}
              <div className="py-5 text-center bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] space-y-2">
                <h2
                  data-testid="active-hanzi-word"
                  className="font-hanzi text-6xl sm:text-7xl font-bold text-[#141418] dark:text-[#F5F5F7] leading-none"
                >
                  {activeItem.hanzi}
                </h2>
                <p className="text-xl font-bold text-[#5B7CFA] dark:text-[#8BA3FF]">
                  {activeItem.pinyin}
                </p>
                <p className="text-base font-semibold text-[#141418] dark:text-[#F5F5F7]">
                  {activeItem.meaning}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => speakChinese(activeItem.hanzi, { rate: speechRate })}
                    aria-label={`Ouvir pronúncia de ${activeItem.hanzi}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] text-xs font-semibold hover:border-[#5B7CFA] transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-[#5B7CFA]" />
                    Ouvir Pronúncia
                  </button>
                </div>
              </div>

              {/* Collapsible Accordion for Decomposition, Mnemonic & Example */}
              <div className="border border-[#ECECF0] dark:border-white/[0.08] rounded-[18px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  aria-expanded={detailsOpen}
                  className="w-full px-4 py-3 bg-[#F8F8FA] dark:bg-[#1E1E24] hover:bg-[#F2F2F5] dark:hover:bg-[#24242C] flex items-center justify-between text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  <span>Decomposição, Mnemônico & Frase</span>
                  {detailsOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2]" />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {detailsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 space-y-3.5 text-xs bg-white dark:bg-[#16161B] border-t border-[#ECECF0] dark:border-white/[0.08]">
                        <div className="flex flex-wrap gap-1.5">
                          {activeItem.components.map((comp) => (
                            <span
                              key={comp}
                              className="px-2.5 py-1 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] font-medium text-[#141418] dark:text-[#F5F5F7]"
                            >
                              {comp}
                            </span>
                          ))}
                        </div>
                        <p className="text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                          <strong className="text-[#141418] dark:text-[#F5F5F7]">Mnemônico: </strong>
                          {activeItem.mnemonic}
                        </p>
                        <div className="p-3 rounded-xl bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2]">Exemplo</span>
                            <button
                              type="button"
                              onClick={() =>
                                speakChinese(activeItem.exampleHanzi, { rate: speechRate })
                              }
                              className="text-[11px] font-semibold text-[#5B7CFA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              Ouvir
                            </button>
                          </div>
                          <SmartHanziText
                            segments={activeItem.exampleSegments}
                            fallbackText={activeItem.exampleHanzi}
                            size="sm"
                          />
                          <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                            {activeItem.exampleTranslation}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom Review Rating Controls */}
            <div className="pt-4 border-t border-[#ECECF0] dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7] inline-flex items-center gap-1.5">
                  Como foi essa?
                  <HelpTooltip
                    title="Revisão espaçada"
                    content="Ao marcar 'Moleza' ou acertar revisões seguidas, a palavra fica dominada e o Pinyin some automaticamente no modo Só Novas."
                    side="top"
                  />
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {SRS_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleRate(btn.id)}
                    className={`py-3 px-3 rounded-[16px] text-center transition-all cursor-pointer ${btn.cls}`}
                  >
                    <span className="block text-xs font-bold">{btn.label}</span>
                    <span className="block text-[10px] opacity-70 mt-0.5">{btn.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (~70% = 8 cols): Large Centered Writing Studio */}
          <div className="lg:col-span-8 bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] p-5 sm:p-8 lg:p-10 flex items-center justify-center">
            <TianZiGeCanvas
              word={activeItem.hanzi}
              autoAdvance
              onCharacterComplete={(char, avgScore) => {
                recordPracticeSession({
                  type: "hanzi",
                  accuracy: avgScore,
                  label: `Character Lab · ${char} (${activeItem.pinyin})`,
                  skillKey: "characters",
                });
              }}
              onAutoAdvanceNext={() => handleStep(1)}
            />
          </div>
        </div>
      )}

      {/* ==================== DECK PICKER SLIDE-OVER DRAWER ==================== */}
      <AnimatePresence>
        {deckDrawerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Selecionar caractere do baralho"
            className="fixed inset-0 z-50 flex justify-end bg-[#1A1A1A]/30 backdrop-blur-xs"
            onClick={() => setDeckDrawerOpen(false)}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#16161B] h-full shadow-2xl border-l border-[#ECECF0] dark:border-white/[0.08] flex flex-col"
            >
              <div className="p-5 border-b border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#141418] dark:text-[#F5F5F7]">
                    Baralho de Caracteres
                  </h2>
                  <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                    {filteredDeck.length} caracteres disponíveis
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeckDrawerOpen(false)}
                  aria-label="Fechar baralho"
                  className="p-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#ECECF0] dark:hover:bg-[#24242C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 border-b border-[#ECECF0] dark:border-white/[0.08]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar Hanzi, Pinyin ou significado..."
                    aria-label="Buscar caracteres no baralho"
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#6E6E77] focus:outline-none focus:border-[#5B7CFA]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHskFilter("all")}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      hskFilter === "all"
                        ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                        : "bg-[#F4F4F7] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                    }`}
                  >
                    Todos
                  </button>
                  {([1, 2, 3, 4, 5, 6, 7, 8, 9] as HSKLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setHskFilter(lvl)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                        hskFilter === lvl
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                          : "bg-[#F4F4F7] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                      }`}
                    >
                      HSK {lvl}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(
                      [
                        { id: "all", label: "Todos" },
                        { id: "new", label: "Novo" },
                        { id: "learning", label: "Revisão" },
                        { id: "mastered", label: "Dominado" },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          statusFilter === st.id
                            ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#5B7CFA] dark:text-[#8BA3FF] border border-[#5B7CFA]/40"
                            : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isExpanding}
                  onClick={() => void handleExpandDeck()}
                  className="w-full py-2.5 rounded-full bg-[#EEF1FF] dark:bg-[#202642] border border-[#5B7CFA]/30 hover:bg-[#5B7CFA] hover:text-white text-[#5B7CFA] dark:text-[#8BA3FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isExpanding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {searchQuery.trim()
                    ? `Gerar ficha IA para "${searchQuery.trim()}"`
                    : "Expandir baralho com IA"}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {filteredDeck.map((item) => {
                  const st = getWordStatus(item.hanzi);
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setDeckDrawerOpen(false);
                      }}
                      className={`w-full px-4 py-3 rounded-[16px] text-left flex items-center justify-between gap-3 transition-colors border cursor-pointer ${
                        isSelected
                          ? "bg-[#EEF1FF] dark:bg-[#202642] border-[#5B7CFA]/40 text-[#141418] dark:text-[#F5F5F7]"
                          : "bg-white dark:bg-[#16161B] border-transparent hover:bg-[#F8F8FA] dark:hover:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="font-hanzi text-xl font-bold text-[#141418] dark:text-[#F5F5F7]">
                            {item.hanzi}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              isSelected ? "text-[#5B7CFA] dark:text-[#8BA3FF]" : "text-[#6E6E77] dark:text-[#9898A2]"
                            }`}
                          >
                            {item.pinyin}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] truncate">
                          {item.meaning}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          st === "mastered"
                            ? "text-[#15805D] dark:text-[#4CE0B3]"
                            : st === "learning"
                              ? "text-[#5B7CFA] dark:text-[#8BA3FF]"
                              : "text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        HSK {item.hskLevel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
