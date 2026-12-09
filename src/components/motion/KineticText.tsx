import React from "react";
import { motion } from "framer-motion";

interface KineticTextProps {
  text: string;
  className?: string;
  delayOffset?: number;
  as?: "h1" | "h2" | "h3" | "p";
}

export function KineticText({
  text,
  className = "",
  delayOffset = 0,
  as = "h1",
}: KineticTextProps) {
  const words = text.split(" ");
  const Tag = as;

  return (
    <Tag className={className} style={{ textWrap: "balance" }}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0.15, filter: "blur(6px)", y: 12 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          transition={{
            duration: 0.55,
            delay: delayOffset + idx * 0.055,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="inline-block mr-[0.26em] will-change-transform"
        >
          {word}
        </motion.span>
      ))}
    </Tag>
  );
}

interface FloatingStickerProps {
  children: React.ReactNode;
  rotate?: number;
  colorClass?: string;
  className?: string;
}

export function FloatingSticker({
  children,
  rotate = -4,
  colorClass = "bg-[#0E0E10] text-white",
  className = "",
}: FloatingStickerProps) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.9, rotate: rotate - 3 }}
      animate={{
        opacity: 1,
        scale: 1,
        rotate,
        y: [0, -3, 0],
      }}
      transition={{
        opacity: { duration: 0.35 },
        scale: { type: "spring", stiffness: 280, damping: 22 },
        y: { duration: 4, repeat: Infinity, ease: "easeInOut" },
      }}
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-sm whitespace-nowrap shrink-0 select-none ${colorClass} ${className}`}
    >
      {children}
    </motion.span>
  );
}

export interface FolderTabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
  subtitle?: string;
}

interface LayeredFolderTabsProps<T extends string> {
  tabs: FolderTabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  layoutIdPrefix?: string;
  children: React.ReactNode;
}

export function LayeredFolderTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  layoutIdPrefix = "folder-tab",
  children,
}: LayeredFolderTabsProps<T>) {
  return (
    <div className="w-full">
      {/* Clean Tabs Header */}
      <div
        role="tablist"
        aria-label="Alternar modo"
        className="flex items-end gap-2 pl-2 sm:pl-4 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative px-5 sm:px-6 py-3 rounded-t-2xl text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                isActive
                  ? "text-[#141418] dark:text-[#F5F5F7] z-20 translate-y-[1px]"
                  : "bg-[#F4F4F7] dark:bg-[#1C1C22] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] z-10"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`${layoutIdPrefix}-bg`}
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="absolute inset-0 bg-white dark:bg-[#16161B] border border-b-0 border-[#ECECF0] dark:border-white/[0.08] rounded-t-2xl -z-10"
                />
              )}
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`text-xs tabular-nums font-medium ${
                    isActive ? "text-[#5B7CFA]" : "text-[#6E6E77] dark:text-[#9898A2]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main folder body */}
      <div className="relative z-20 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] rounded-tl-xl p-5 sm:p-7">
        {children}
      </div>
    </div>
  );
}
