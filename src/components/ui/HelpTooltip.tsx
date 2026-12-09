import React, { useState } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { HelpCircle } from "lucide-react";

interface HelpTooltipProps {
  title?: string;
  content: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable accessible Help Tooltip (?) powered by Radix UI.
 * Clean light popover with subtle border & shadow, supporting desktop hover and mobile tap.
 */
export function HelpTooltip({
  title,
  content,
  side = "top",
  align = "center",
  className = "",
  ariaLabel,
}: HelpTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip.Root open={open} onOpenChange={setOpen} delayDuration={180}>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          aria-label={ariaLabel || (title ? `Ajuda sobre ${title}` : "Mais informações")}
          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:text-[#5B7CFA] hover:bg-[#5B7CFA]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFA] transition-colors shrink-0 cursor-pointer ${className}`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={16}
          avoidCollisions
          className="z-[85] max-w-[min(280px,calc(100vw-2rem))] rounded-[16px] bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] px-3.5 py-2.5 shadow-lg border border-[#ECECF0] dark:border-white/10 text-xs leading-relaxed break-words select-none"
        >
          {title && (
            <p className="font-bold text-[#141418] dark:text-[#F5F5F7] mb-1 text-[11px] break-words">
              {title}
            </p>
          )}
          <p className="text-[#6E6E77] dark:text-[#9898A2] break-words">{content}</p>
          <Tooltip.Arrow className="fill-white dark:fill-[#16161B]" width={10} height={5} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
