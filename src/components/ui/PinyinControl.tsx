import React from "react";
import { motion } from "framer-motion";
import { Palette } from "lucide-react";
import { PinyinMode } from "../../types";
import { useLearning } from "../../context/LearningContext";

interface PinyinControlProps {
  compact?: boolean;
  showToneToggle?: boolean;
  layoutId?: string;
}

const OPTIONS: Array<{ id: PinyinMode; label: string; shortLabel: string }> = [
  { id: "all", label: "Mostrar Tudo", shortLabel: "Tudo" },
  { id: "new_only", label: "Só Novas", shortLabel: "Novas" },
  { id: "hidden", label: "Ocultar", shortLabel: "Ocultar" },
];

export function PinyinControl({
  compact = false,
  showToneToggle = false,
  layoutId = "pinyin-pill-global",
}: PinyinControlProps) {
  const { pinyinMode, setPinyinMode, toneColorsEnabled, toggleToneColors } = useLearning();

  return (
    <div className="inline-flex items-center gap-2 shrink-0 flex-wrap">
      <div
        role="group"
        aria-label="Controle global de Pinyin"
        className="inline-flex items-center p-1 rounded-full bg-[#F3F4F6] dark:bg-white/[0.06] border border-[#ECECF0] dark:border-white/[0.08]"
      >
        {OPTIONS.map((opt) => {
          const active = pinyinMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPinyinMode(opt.id)}
              aria-pressed={active}
              className={`relative px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "text-[#141418] dark:text-[#F5F5F7]"
                  : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className="absolute inset-0 bg-white dark:bg-[#272730] rounded-full shadow-xs border border-[#ECECF0]/80 dark:border-white/[0.08] -z-0"
                />
              )}
              <span className="relative z-10">{compact ? opt.shortLabel : opt.label}</span>
            </button>
          );
        })}
      </div>

      {showToneToggle && (
        <button
          type="button"
          onClick={toggleToneColors}
          aria-pressed={toneColorsEnabled}
          title="Alternar cores por tom no Pinyin"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            toneColorsEnabled
              ? "bg-[#5B7CFA]/14 text-[#5B7CFA] border-[#5B7CFA]/35"
              : "bg-white dark:bg-[#16161B] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Tons</span>
        </button>
      )}
    </div>
  );
}
