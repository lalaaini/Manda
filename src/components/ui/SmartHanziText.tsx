import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Volume2, X } from "lucide-react";
import { WordSegment } from "../../types";
import { useLearning } from "../../context/LearningContext";
import { detectPinyinTone } from "../../services/adaptiveEngine";
import { speakChinese, SpeechRate } from "../../services/speechService";

interface SmartHanziTextProps {
  segments: WordSegment[];
  fallbackText?: string;
  strictMode?: boolean;
  hidePinyinOverride?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SmartHanziTextProps["size"]>, string> = {
  sm: "text-base leading-[2.2]",
  md: "text-xl leading-[2.3]",
  lg: "text-2xl sm:text-3xl leading-[2.35]",
  xl: "text-3xl sm:text-4xl leading-[2.4]",
};

function renderColoredPinyin(pinyin: string, useToneColors: boolean) {
  if (!useToneColors) return pinyin;
  const syllables = pinyin.split(/\s+/);
  return syllables.map((syl, idx) => {
    const tone = detectPinyinTone(syl);
    return (
      <span key={`${syl}-${idx}`} className={`tone-${tone}`}>
        {syl}
        {idx < syllables.length - 1 ? " " : ""}
      </span>
    );
  });
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  return isMobile;
}

interface WordDetailBodyProps {
  seg: WordSegment;
  mastered: boolean;
  speechRate: SpeechRate;
  onClose: () => void;
  onToggleMastery: () => void;
  onAddReview: () => void;
}

function WordDetailBody({
  seg,
  mastered,
  speechRate,
  onClose,
  onToggleMastery,
  onAddReview,
}: WordDetailBodyProps) {
  return (
    <div className="space-y-3 font-sans text-left">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-hanzi text-2xl font-bold text-[#141418] dark:text-[#F5F5F7] leading-tight">
              {seg.hanzi}
            </span>
            <span className="text-xs font-bold text-[#5B7CFA] dark:text-[#8BA3FF] break-words">
              {seg.pinyin}
            </span>
          </div>
          <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-1 leading-relaxed break-words">
            {seg.meaning || "Expressão em Mandarim"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes da palavra"
          className="p-1.5 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F4F4F7] dark:hover:bg-[#1E1E24] hover:text-[#141418] dark:hover:text-[#F5F5F7] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="pt-2.5 border-t border-[#ECECF0] dark:border-white/[0.08] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => speakChinese(seg.hanzi, { rate: speechRate })}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Ouvir
        </button>

        <button
          type="button"
          onClick={onToggleMastery}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
            mastered
              ? "bg-[#4CE0B3] text-[#141418] hover:brightness-95"
              : "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] hover:opacity-90"
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          {mastered ? "Já domino" : "Marcar dominada"}
        </button>

        {mastered && (
          <button
            type="button"
            onClick={onAddReview}
            title="Voltar para revisão"
            aria-label="Adicionar para revisão"
            className="p-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA] text-[#141418] dark:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive Mandarin text renderer with Smart Pinyin & tone coloring.
 * Uses Radix UI Popover (portaled to document.body with automatic viewport edge
 * collision detection) on desktop and a clean portaled Bottom Sheet on mobile —
 * eliminating any overflow clipping or overlap with main text.
 */
export function SmartHanziText({
  segments,
  fallbackText,
  strictMode = false,
  hidePinyinOverride = false,
  size = "md",
  className = "",
}: SmartHanziTextProps) {
  const {
    pinyinMode,
    toneColorsEnabled,
    isWordMastered,
    toggleWordMastery,
    addWordToReview,
    speechRate,
  } = useLearning();

  const isMobile = useIsMobileViewport();
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  if (!segments || segments.length === 0) {
    return (
      <span className={`font-hanzi break-words ${SIZE_CLASSES[size]} ${className}`}>
        {fallbackText}
      </span>
    );
  }

  const activeMobileSeg =
    isMobile && openIdx !== null ? segments[openIdx] ?? null : null;

  return (
    <>
      <div
        className={`font-hanzi inline-flex flex-wrap items-end gap-x-1 gap-y-1 max-w-full break-words ${SIZE_CLASSES[size]} ${className}`}
      >
        {segments.map((seg, idx) => {
          const isPunct = /^[，。！？、；：,.!?;:]+$/.test(seg.hanzi.trim());
          if (isPunct && idx > 0) {
            return null;
          }
          const nextSeg = segments[idx + 1];
          const trailingPunct =
            nextSeg && /^[，。！？、；：,.!?;:]+$/.test(nextSeg.hanzi.trim())
              ? nextSeg.hanzi
              : "";

          const isChinese = /[\u4e00-\u9fff]/.test(seg.hanzi);
          if (!isChinese || !seg.pinyin) {
            return (
              <span key={`${seg.hanzi}-${idx}`} className="select-text break-words">
                {seg.hanzi}
                {trailingPunct}
              </span>
            );
          }

          const mastered = isWordMastered(seg.hanzi);
          const showPinyin =
            !hidePinyinOverride &&
            (pinyinMode === "all" || (pinyinMode === "new_only" && !mastered));
          const isSelected = openIdx === idx;
          const canPeek = !strictMode && !hidePinyinOverride;

          const wordButton = (
            <button
              type="button"
              disabled={!canPeek}
              onClick={
                isMobile && canPeek
                  ? () => setOpenIdx(isSelected ? null : idx)
                  : undefined
              }
              aria-label={canPeek ? `Inspecionar palavra ${seg.hanzi}` : seg.hanzi}
              className={`group rounded-lg px-0.5 transition-colors inline-flex items-end ${
                canPeek
                  ? "cursor-pointer hover:bg-[#5B7CFA]/12 focus-visible:bg-[#5B7CFA]/12"
                  : "cursor-default"
              } ${isSelected ? "bg-[#5B7CFA]/18 text-[#5B7CFA] dark:text-[#8BA3FF]" : ""}`}
            >
              {showPinyin ? (
                <ruby className="hanzi-ruby">
                  {seg.hanzi}
                  <rt className="px-0.5">
                    {renderColoredPinyin(seg.pinyin, toneColorsEnabled)}
                  </rt>
                </ruby>
              ) : (
                <span className="border-b border-dashed border-[#D1D5DB] dark:border-white/25 group-hover:border-[#5B7CFA]">
                  {seg.hanzi}
                </span>
              )}
            </button>
          );

          return (
            <span
              key={`${seg.hanzi}-${idx}`}
              className="inline-flex items-end max-w-full"
            >
              {canPeek && !isMobile ? (
                <Popover.Root
                  open={isSelected}
                  onOpenChange={(nextOpen) => setOpenIdx(nextOpen ? idx : null)}
                >
                  <Popover.Trigger asChild>{wordButton}</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      side="top"
                      align="center"
                      sideOffset={10}
                      collisionPadding={16}
                      avoidCollisions
                      data-testid="vocab-popover-content"
                      className="z-[80] w-[280px] max-w-[calc(100vw-2rem)] rounded-[20px] bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] p-4 shadow-xl border border-[#ECECF0] dark:border-white/10 outline-none animate-in fade-in-0 zoom-in-95"
                    >
                      <WordDetailBody
                        seg={seg}
                        mastered={mastered}
                        speechRate={speechRate}
                        onClose={() => setOpenIdx(null)}
                        onToggleMastery={() => toggleWordMastery(seg.hanzi)}
                        onAddReview={() => addWordToReview(seg)}
                      />
                      <Popover.Arrow
                        className="fill-white dark:fill-[#16161B] stroke-[#ECECF0] dark:stroke-white/10"
                        width={12}
                        height={6}
                      />
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              ) : (
                wordButton
              )}

              {trailingPunct && (
                <span className="select-text leading-none pb-1">{trailingPunct}</span>
              )}
            </span>
          );
        })}
      </div>

      {/* Mobile Bottom Sheet via Portal (never clipped, thumb-friendly) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {activeMobileSeg && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Detalhes de ${activeMobileSeg.hanzi}`}
                data-testid="vocab-mobile-sheet"
                className="fixed inset-0 z-[90] flex items-end justify-center bg-[#1A1A1A]/35 backdrop-blur-xs sm:hidden"
                onClick={() => setOpenIdx(null)}
              >
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg bg-white dark:bg-[#16161B] rounded-t-[24px] border-t border-[#ECECF0] dark:border-white/10 shadow-2xl px-5 pt-3 pb-7"
                >
                  <div className="w-10 h-1 rounded-full bg-[#D1D5DB] dark:bg-white/20 mx-auto mb-4" />
                  <WordDetailBody
                    seg={activeMobileSeg}
                    mastered={isWordMastered(activeMobileSeg.hanzi)}
                    speechRate={speechRate}
                    onClose={() => setOpenIdx(null)}
                    onToggleMastery={() => toggleWordMastery(activeMobileSeg.hanzi)}
                    onAddReview={() => addWordToReview(activeMobileSeg)}
                  />
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
