import React, { forwardRef, useId } from "react";
import { StoryCardMetrics, StoryCardTheme } from "../../services/storyImageGenerator";
import { MandaIcon } from "./MandaLogo";

export interface ShareStoryCardProps {
  metrics: StoryCardMetrics;
  showFocusBlob?: boolean;
  cardTheme?: StoryCardTheme;
  className?: string;
}

/**
 * Full-resolution 1080x1920 (9:16) manda 漫màn达dá Story card.
 * Faithfully reproduces the reference layout:
 * - Pure neutral #FFFFFF (or Obsidian #141418 dark option) canvas
 * - Top discreet labels ("HSK MILESTONE" / "STREAK" + "漫màn达dá · HSK X")
 * - Bold 2-line editorial display headline ("HSK 3 / Unlocked." or "X Days / Streak.")
 * - Vertical soft edge typography ("STREAK · STREAK · STREAK" / "FOCUS · FOCUS · FOCUS")
 * - 4 soft airbrush/aura organic SVG blobs (#5B7CFA, #C5A3FF, Lilac-Blue gradient, #4CE0B3 with white pill eyes ||)
 * - Clean footer with subtle hairline divider, squircle logo + manda 漫màn达dá, and Obsidian streak pill
 */
export const ShareStoryCard = forwardRef<HTMLDivElement, ShareStoryCardProps>(
  function ShareStoryCard(
    { metrics, showFocusBlob, cardTheme = "light", className = "" },
    ref
  ) {
    const uid = useId().replace(/:/g, "");
    const includeFocusBlob = showFocusBlob ?? metrics.isAppBlockerActive;
    const isDarkCard = cardTheme === "dark";
    const watermarkLine = `${metrics.watermarkWord} · ${metrics.watermarkWord} · ${metrics.watermarkWord} · ${metrics.watermarkWord}`;

    const bgColor = isDarkCard ? "#141418" : "#FFFFFF";
    const primaryText = isDarkCard ? "#F5F5F7" : "#141418";
    const secondaryText = isDarkCard ? "rgba(245,245,247,0.58)" : "rgba(20,20,24,0.58)";
    const watermarkColor = isDarkCard ? "rgba(245,245,247,0.065)" : "rgba(20,20,24,0.065)";
    const dividerColor = isDarkCard ? "rgba(255,255,255,0.12)" : "rgba(20,20,24,0.1)";

    return (
      <div
        ref={ref}
        data-testid="share-story-card"
        data-card-theme={cardTheme}
        style={{ backgroundColor: bgColor, color: primaryText }}
        className={`relative w-[1080px] h-[1920px] overflow-hidden select-none flex flex-col justify-between font-sans ${className}`}
      >
        {/* Right Vertical Soft Edge Typography ("STREAK · STREAK · STREAK" / "FOCUS · FOCUS · FOCUS") */}
        <div
          aria-hidden="true"
          className="absolute right-[18px] top-[148px] bottom-[150px] flex items-center justify-center pointer-events-none z-10 overflow-hidden"
        >
          <span
            style={{ color: watermarkColor }}
            className="font-display font-bold text-[68px] tracking-[0.28em] uppercase whitespace-nowrap [writing-mode:vertical-rl]"
          >
            {watermarkLine}
          </span>
        </div>

        {/* ==================== TOP EDITORIAL HEADER ==================== */}
        <header className="relative z-20 pl-[84px] pr-[112px] pt-[92px]">
          <div className="flex items-center justify-between gap-4">
            <span
              style={{ color: secondaryText }}
              className="text-[24px] font-semibold tracking-[0.18em] uppercase"
            >
              {metrics.kickerLabel}
            </span>
            <span
              style={{ color: secondaryText }}
              className="inline-flex items-baseline gap-2 text-[24px] font-semibold tracking-[0.06em]"
            >
              <span className="font-hanzi">
                漫<span className="font-sans text-[17px] opacity-80">màn</span>达
                <span className="font-sans text-[17px] opacity-80">dá</span>
              </span>
              <span>·</span>
              <span>HSK {metrics.hskLevel}</span>
            </span>
          </div>

          <div className="mt-[44px]">
            <h1
              style={{ color: primaryText }}
              className="font-display font-extrabold text-[148px] leading-[0.98] tracking-[-0.035em]"
            >
              {metrics.headlinePrimary}
            </h1>
            <p
              style={{ color: primaryText }}
              className="font-display font-extrabold text-[148px] leading-[0.98] tracking-[-0.035em]"
            >
              {metrics.headlineSecondary}
            </p>
          </div>
        </header>

        {/* ==================== MIDDLE 4 AIRBRUSH AURA BLOBS ==================== */}
        <main className="relative flex-1 w-full z-20">
          {/* Shared SVG filter & gradient defs for crisp 1080x1920 html-to-image capture */}
          <svg
            width="0"
            height="0"
            className="absolute pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              {/* Soft airbrush glow filters */}
              <filter id={`blob-halo-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="24" />
              </filter>
              <filter id={`blob-soft-${uid}`} x="-12%" y="-12%" width="124%" height="124%">
                <feGaussianBlur stdDeviation="5" />
              </filter>

              {/* 1. Aura Blue Blob Gradient */}
              <radialGradient id={`grad-blue-${uid}`} cx="38%" cy="35%" r="72%">
                <stop offset="0%" stopColor="#94ADFF" />
                <stop offset="52%" stopColor="#6D8BFF" />
                <stop offset="100%" stopColor="#5B7CFA" />
              </radialGradient>

              {/* 2. Soft Lilac Blob Gradient */}
              <radialGradient id={`grad-lilac-${uid}`} cx="50%" cy="42%" r="68%">
                <stop offset="0%" stopColor="#E6D5FF" />
                <stop offset="58%" stopColor="#C9A8FF" />
                <stop offset="100%" stopColor="#B890FA" />
              </radialGradient>

              {/* 3. Dreamy Lilac-Pink to Aura-Blue Gradient */}
              <linearGradient id={`grad-mix-${uid}`} x1="12%" y1="18%" x2="88%" y2="85%">
                <stop offset="0%" stopColor="#E9B8F7" />
                <stop offset="48%" stopColor="#D6C4FF" />
                <stop offset="100%" stopColor="#B9D0FF" />
              </linearGradient>

              {/* 4. Luminous Mint Blob Gradient */}
              <radialGradient id={`grad-mint-${uid}`} cx="46%" cy="44%" r="68%">
                <stop offset="0%" stopColor="#9FF2D8" />
                <stop offset="56%" stopColor="#5EE5BC" />
                <stop offset="100%" stopColor="#4CE0B3" />
              </radialGradient>
            </defs>
          </svg>

          {/* 1. Aura Blue Organic Blob (#5B7CFA) — Caracteres Dominados */}
          <div className="absolute left-[34px] top-[36px] w-[596px] h-[544px] flex items-center justify-center z-20">
            <svg
              viewBox="0 0 600 550"
              className="absolute inset-0 w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <path
                d="M 294 38 C 430 18, 560 90, 566 206 C 572 308, 502 454, 412 496 C 320 538, 250 454, 152 458 C 68 462, 22 390, 32 296 C 44 188, 158 58, 294 38 Z"
                fill="#5B7CFA"
                opacity={isDarkCard ? "0.42" : "0.34"}
                filter={`url(#blob-halo-${uid})`}
              />
              <path
                d="M 294 38 C 430 18, 560 90, 566 206 C 572 308, 502 454, 412 496 C 320 538, 250 454, 152 458 C 68 462, 22 390, 32 296 C 44 188, 158 58, 294 38 Z"
                fill={`url(#grad-blue-${uid})`}
                filter={`url(#blob-soft-${uid})`}
              />
            </svg>
            <div className="relative z-10 flex flex-col items-center text-center -mt-[14px]">
              <span className="font-display font-extrabold text-[154px] leading-none tracking-[-0.045em] text-[#141418] tabular-nums">
                {metrics.masteredChars}
              </span>
              <span className="mt-[18px] text-[24px] font-bold tracking-[0.16em] uppercase text-[#141418]">
                CARACTERES
              </span>
            </div>
          </div>

          {/* 2. Soft Lilac Organic Blob (#C5A3FF) — Lições Hoje */}
          <div className="absolute right-[52px] top-[238px] w-[468px] h-[468px] flex items-center justify-center z-30">
            <svg
              viewBox="0 0 470 470"
              className="absolute inset-0 w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <path
                d="M 235 46 C 288 18, 360 36, 378 96 C 392 142, 444 176, 434 236 C 424 294, 376 314, 356 368 C 334 426, 260 436, 206 404 C 154 374, 84 416, 52 362 C 20 308, 72 252, 60 190 C 46 122, 114 78, 174 88 C 202 92, 214 58, 235 46 Z"
                fill="#C5A3FF"
                opacity={isDarkCard ? "0.4" : "0.35"}
                filter={`url(#blob-halo-${uid})`}
              />
              <path
                d="M 235 46 C 288 18, 360 36, 378 96 C 392 142, 444 176, 434 236 C 424 294, 376 314, 356 368 C 334 426, 260 436, 206 404 C 154 374, 84 416, 52 362 C 20 308, 72 252, 60 190 C 46 122, 114 78, 174 88 C 202 92, 214 58, 235 46 Z"
                fill={`url(#grad-lilac-${uid})`}
                filter={`url(#blob-soft-${uid})`}
              />
            </svg>
            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="font-display font-extrabold text-[142px] leading-none tracking-[-0.045em] text-[#141418] tabular-nums">
                {metrics.lessonsToday}
              </span>
              <span className="mt-[14px] text-[22px] font-bold tracking-[0.14em] uppercase text-[#141418]">
                LIÇÕES HOJE
              </span>
            </div>
          </div>

          {/* 3. Soft Lilac/Aura-Blue Gradient Blob — Precisão (%) */}
          <div
            className={`absolute flex items-center justify-center z-20 ${
              includeFocusBlob
                ? "left-[36px] top-[528px] w-[522px] h-[514px]"
                : "left-[160px] top-[538px] w-[540px] h-[524px]"
            }`}
          >
            <svg
              viewBox="0 0 530 520"
              className="absolute inset-0 w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <path
                d="M 218 46 C 324 28, 464 114, 488 228 C 510 336, 424 446, 326 476 C 228 506, 152 462, 114 388 C 76 316, 18 288, 36 196 C 54 106, 128 60, 218 46 Z"
                fill="#C5A3FF"
                opacity={isDarkCard ? "0.35" : "0.28"}
                filter={`url(#blob-halo-${uid})`}
              />
              <path
                d="M 218 46 C 324 28, 464 114, 488 228 C 510 336, 424 446, 326 476 C 228 506, 152 462, 114 388 C 76 316, 18 288, 36 196 C 54 106, 128 60, 218 46 Z"
                fill={`url(#grad-mix-${uid})`}
                filter={`url(#blob-soft-${uid})`}
              />
            </svg>
            <div className="relative z-10 flex flex-col items-center text-center -mt-[12px]">
              <span className="font-display font-extrabold text-[134px] leading-none tracking-[-0.045em] text-[#141418] tabular-nums">
                {metrics.lastTestAccuracy}%
              </span>
              <span className="mt-[16px] text-[23px] font-bold tracking-[0.16em] uppercase text-[#141418]">
                PRECISÃO
              </span>
            </div>
          </div>

          {/* 4. Luminous Mint Organic Blob (#4CE0B3) with White Pill Eyes (||) — Tempo de Foco */}
          {includeFocusBlob && (
            <div className="absolute right-[44px] top-[682px] w-[498px] h-[446px] flex items-center justify-center z-30">
              <svg
                viewBox="0 0 500 450"
                className="absolute inset-0 w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 216 42 C 304 42, 418 22, 456 104 C 494 186, 444 304, 364 366 C 284 428, 174 432, 108 370 C 42 308, 16 202, 52 118 C 84 44, 154 42, 216 42 Z"
                  fill="#4CE0B3"
                  opacity={isDarkCard ? "0.42" : "0.36"}
                  filter={`url(#blob-halo-${uid})`}
                />
                <path
                  d="M 216 42 C 304 42, 418 22, 456 104 C 494 186, 444 304, 364 366 C 284 428, 174 432, 108 370 C 42 308, 16 202, 52 118 C 84 44, 154 42, 216 42 Z"
                  fill={`url(#grad-mint-${uid})`}
                  filter={`url(#blob-soft-${uid})`}
                />
                {/* Two signature crisp white vertical pill eyes (||) in the upper-right corner */}
                <rect x="354" y="96" width="16" height="44" rx="8" fill="#FFFFFF" />
                <rect x="388" y="96" width="16" height="44" rx="8" fill="#FFFFFF" />
              </svg>
              <div className="relative z-10 flex flex-col items-center text-center mt-[22px]">
                <span className="font-display font-extrabold text-[134px] leading-none tracking-[-0.045em] text-[#141418] tabular-nums">
                  {metrics.focusMinutes}m
                </span>
                <span className="mt-[14px] text-[22px] font-bold tracking-[0.14em] uppercase text-[#141418]">
                  TEMPO DE FOCO
                </span>
              </div>
            </div>
          )}
        </main>

        {/* ==================== EDITORIAL FOOTER ==================== */}
        <footer className="relative z-20 px-[80px] pb-[84px] pt-[20px]">
          <div
            style={{ borderColor: dividerColor }}
            className="border-t-[2px] pt-[46px] flex items-center justify-between gap-6"
          >
            <div className="flex items-center gap-[26px]">
              <MandaIcon
                size={96}
                variant={isDarkCard ? "dark" : "light"}
                className="!border-2"
              />
              <span
                style={{ color: primaryText }}
                className="inline-flex items-baseline gap-3 font-display text-[50px] font-extrabold tracking-[-0.025em] leading-none"
              >
                <span>manda</span>
                <span className="font-hanzi font-semibold text-[42px] opacity-90">
                  漫<span className="font-sans text-[28px] font-medium opacity-75">màn</span>达
                  <span className="font-sans text-[28px] font-medium opacity-75">dá</span>
                </span>
              </span>
            </div>

            {/* Obsidian Streak Pill */}
            <div
              style={{
                backgroundColor: isDarkCard ? "#F5F5F7" : "#141418",
                color: isDarkCard ? "#141418" : "#FFFFFF",
              }}
              className="inline-flex items-center justify-center px-[44px] py-[26px] rounded-full text-[30px] font-bold tracking-[-0.01em] shadow-[0_14px_30px_rgba(20,20,24,0.16)] whitespace-nowrap tabular-nums"
            >
              {metrics.streakPillLabel}
            </div>
          </div>
        </footer>
      </div>
    );
  }
);

/**
 * Mounts ShareStoryCard off-screen (`position: absolute; left: -9999px`) inside a
 * zero-size overflow-hidden fixed wrapper so `html-to-image` captures exact 1080x1920
 * pixels without ever triggering horizontal page scrollbars.
 */
export const OffscreenShareStoryCard = forwardRef<
  HTMLDivElement,
  ShareStoryCardProps
>(function OffscreenShareStoryCard(props, ref) {
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 w-0 h-0 overflow-hidden pointer-events-none select-none"
    >
      <div className="absolute -left-[9999px] top-0">
        <ShareStoryCard ref={ref} {...props} />
      </div>
    </div>
  );
});
