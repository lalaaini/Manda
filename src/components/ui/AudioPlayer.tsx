import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Lock, Play, Square, Unlock, Volume2 } from "lucide-react";
import { speakChinese, SpeechRate, stopSpeaking } from "../../services/speechService";
import { useLearning } from "../../context/LearningContext";

interface AudioPlayerProps {
  text: string;
  maxPlays?: number | null; // null = unlimited
  allowUnlock?: boolean;
  label?: string;
}

const RATES: SpeechRate[] = [0.75, 1.0, 1.15];

export function AudioPlayer({
  text,
  maxPlays = 2,
  allowUnlock = true,
  label = "Áudio Nativo zh-CN",
}: AudioPlayerProps) {
  const { speechRate, setSpeechRate } = useLearning();
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playCount, setPlayCount] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    setPlayCount(0);
    setProgress(0);
    setIsPlaying(false);
    setAudioError(null);
    return () => stopSpeaking();
  }, [text]);

  const limitReached =
    maxPlays !== null && !unlocked && playCount >= maxPlays && !isPlaying;

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopSpeaking();
      setIsPlaying(false);
      return;
    }
    if (limitReached) return;
    setAudioError(null);
    setPlayCount((c) => c + 1);
    speakChinese(text, {
      rate: speechRate,
      onStart: () => setIsPlaying(true),
      onProgress: (pct) => setProgress(pct),
      onEnd: () => setIsPlaying(false),
      onError: () => {
        setIsPlaying(false);
        setAudioError("Síntese de voz indisponível neste navegador.");
      },
    });
  };

  return (
    <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2 text-xs font-medium text-[#6E6E77] dark:text-[#9898A2]">
          <Volume2 className="w-4 h-4 text-[#5B7CFA]" />
          <span className="font-semibold text-[#141418] dark:text-[#F5F5F7]">{label}</span>
          {maxPlays !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {unlocked
                  ? `${playCount} reproduções (livre)`
                  : `${playCount}/${maxPlays} reproduções`}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => setSpeechRate(rate)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                speechRate === rate
                  ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                  : "bg-[#F4F4F7] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={limitReached}
          aria-label={isPlaying ? "Parar áudio" : "Reproduzir áudio em Mandarim"}
          className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
            limitReached
              ? "bg-[#ECECF0] dark:bg-[#24242C] text-[#6E6E77] cursor-not-allowed"
              : isPlaying
                ? "bg-[#5B7CFA] text-white"
                : "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] hover:opacity-90"
          }`}
        >
          {isPlaying ? (
            <Square className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Animated Waveform + Progress */}
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-1 h-7">
            {Array.from({ length: 24 }).map((_, i) => {
              const barPct = (i / 24) * 100;
              const active = barPct <= progress;
              const baseHeight = 28 + ((i * 19) % 62);
              return (
                <motion.span
                  key={i}
                  animate={
                    isPlaying
                      ? {
                          scaleY: [0.35, 1, 0.45, 0.9, 0.35],
                        }
                      : { scaleY: 0.45 }
                  }
                  transition={{
                    duration: 0.9 + (i % 4) * 0.15,
                    repeat: isPlaying ? Infinity : 0,
                    ease: "easeInOut",
                    delay: i * 0.03,
                  }}
                  style={{ height: `${baseHeight}%` }}
                  className={`flex-1 rounded-full origin-center transition-colors ${
                    active ? "bg-[#5B7CFA]" : "bg-[#ECECF0] dark:bg-white/15"
                  }`}
                />
              );
            })}
          </div>
          <div className="w-full h-1.5 bg-[#F2F2F5] dark:bg-[#22222A] rounded-full overflow-hidden">
            <div
              className="h-full manda-aura-gradient rounded-full transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {limitReached && allowUnlock && (
        <div className="mt-3 pt-3 border-t border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs">
          <span className="text-[#6E6E77] dark:text-[#9898A2] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Limite oficial de {maxPlays} reproduções atingido.
          </span>
          <button
            type="button"
            onClick={() => setUnlocked(true)}
            className="inline-flex items-center gap-1 font-semibold text-[#5B7CFA] hover:underline cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" />
            Desbloquear no modo treino
          </button>
        </div>
      )}

      {audioError && (
        <p className="mt-2 text-xs text-[#E11D48] dark:text-[#FB7185] font-medium">{audioError}</p>
      )}
    </div>
  );
}
