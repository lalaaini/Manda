import React, { useId } from "react";

interface MandaIconProps {
  size?: number;
  variant?: "auto" | "light" | "dark" | "orb";
  className?: string;
}

/**
 * Brand icon for manda 漫màn达dá:
 * Apple-style squircle featuring the organic 2D aura creature (#5B7CFA, #C5A3FF, #4CE0B3)
 * with feathered soft glow and two white vertical pill eyes (||).
 * - Light mode: pure #FFFFFF squircle background with ultra-light shadow
 * - Dark mode: Obsidian #141418 squircle background
 * - Orb mode: circular avatar for AI Chat
 */
export function MandaIcon({
  size = 36,
  variant = "auto",
  className = "",
}: MandaIconProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `manda-aura-${uid}`;
  const mintId = `manda-mint-${uid}`;
  const blurId = `manda-glow-${uid}`;
  const softEdgeId = `manda-edge-${uid}`;

  const containerCls =
    variant === "orb"
      ? "rounded-full bg-[#FFFFFF] dark:bg-[#141418] border border-[#ECECF0] dark:border-white/10 shadow-[0_2px_10px_rgba(91,124,250,0.16)]"
      : variant === "dark"
        ? "rounded-[24%] bg-[#141418] border border-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
        : variant === "light"
          ? "rounded-[24%] bg-[#FFFFFF] border border-[#ECECF0] shadow-[0_4px_14px_rgba(20,20,24,0.06)]"
          : "rounded-[24%] bg-[#FFFFFF] dark:bg-[#141418] border border-[#ECECF0] dark:border-white/10 shadow-[0_4px_14px_rgba(20,20,24,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.45)]";

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${containerCls} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id={gradId} x1="15%" y1="75%" x2="88%" y2="15%">
            <stop offset="0%" stopColor="#5B7CFA" />
            <stop offset="52%" stopColor="#9B92FF" />
            <stop offset="100%" stopColor="#C5A3FF" />
          </linearGradient>
          <radialGradient id={mintId} cx="78%" cy="74%" r="58%">
            <stop offset="0%" stopColor="#4CE0B3" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#4CE0B3" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#4CE0B3" stopOpacity="0" />
          </radialGradient>
          <filter id={blurId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5.5" />
          </filter>
          <filter id={softEdgeId} x="-18%" y="-18%" width="136%" height="136%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>

        {/* Outer diffused aura halo */}
        <path
          d="M 55 24 C 66 15, 84 19, 86 35 C 88 47, 99 52, 97 65 C 95 76, 84 79, 80 89 C 75 101, 59 102, 48 94 C 38 87, 25 94, 21 82 C 17 71, 27 62, 24 50 C 20 35, 34 25, 45 28 C 49 29, 52 26, 55 24 Z"
          fill={`url(#${gradId})`}
          opacity="0.46"
          filter={`url(#${blurId})`}
        />

        {/* Main organic 2D creature body with dreamy feathered edge */}
        <g filter={`url(#${softEdgeId})`}>
          <path
            d="M 55 24 C 66 15, 84 19, 86 35 C 88 47, 99 52, 97 65 C 95 76, 84 79, 80 89 C 75 101, 59 102, 48 94 C 38 87, 25 94, 21 82 C 17 71, 27 62, 24 50 C 20 35, 34 25, 45 28 C 49 29, 52 26, 55 24 Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M 55 24 C 66 15, 84 19, 86 35 C 88 47, 99 52, 97 65 C 95 76, 84 79, 80 89 C 75 101, 59 102, 48 94 C 38 87, 25 94, 21 82 C 17 71, 27 62, 24 50 C 20 35, 34 25, 45 28 C 49 29, 52 26, 55 24 Z"
            fill={`url(#${mintId})`}
          />
        </g>

        {/* Crisp white vertical pill eyes (||) */}
        <rect x="47.5" y="47" width="8.5" height="21" rx="4.25" fill="#FFFFFF" />
        <rect x="64" y="47" width="8.5" height="21" rx="4.25" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

interface MandaWordmarkProps {
  compactOnMobile?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Editorial wordmark: lowercase "manda" + "漫màn达dá"
 * On compact mobile headers, displays only "manda" to preserve clean single-line breathing room.
 */
export function MandaWordmark({
  compactOnMobile = false,
  size = "md",
  className = "",
}: MandaWordmarkProps) {
  const sizeCls =
    size === "lg"
      ? "text-2xl sm:text-3xl"
      : size === "sm"
        ? "text-base"
        : "text-[18px]";

  return (
    <span
      className={`inline-flex items-baseline gap-1.5 font-display font-extrabold tracking-[-0.02em] leading-none whitespace-nowrap ${sizeCls} ${className}`}
    >
      <span>manda</span>
      <span
        className={`font-hanzi font-semibold tracking-normal opacity-85 text-[0.86em] ${
          compactOnMobile ? "hidden sm:inline" : "inline"
        }`}
      >
        漫<span className="font-sans text-[0.68em] font-medium opacity-75">màn</span>达
        <span className="font-sans text-[0.68em] font-medium opacity-75">dá</span>
      </span>
    </span>
  );
}
