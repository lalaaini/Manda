import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Download,
  Flame,
  GraduationCap,
  Loader2,
  Moon,
  Share2,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import {
  buildStoryMetrics,
  buildStoryShareCaption,
  downloadStoryFromElement,
  shareStoryFromElement,
  StoryCardTheme,
  StoryHeadlineMode,
  StoryWatermarkWord,
} from "../../services/storyImageGenerator";
import { OffscreenShareStoryCard, ShareStoryCard } from "./ShareStoryCard";

export function ShareProgressModal() {
  const {
    shareModalOpen,
    setShareModalOpen,
    profile,
    masteredCount,
    cloudUser,
    showToast,
  } = useLearning();

  const [headlineMode, setHeadlineMode] = useState<StoryHeadlineMode>(
    profile.streakDays > 0 ? "streak" : "hsk"
  );
  const [watermarkWord, setWatermarkWord] = useState<StoryWatermarkWord>(
    profile.appBlocker.enabled ? "FOCUS" : "STREAK"
  );
  const [cardTheme, setCardTheme] = useState<StoryCardTheme>("light");
  const [includeFocusBlob, setIncludeFocusBlob] = useState<boolean>(
    profile.appBlocker.enabled
  );
  const [busyAction, setBusyAction] = useState<"share" | "download" | null>(null);

  const exportCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!shareModalOpen) return;
    setHeadlineMode(profile.streakDays > 0 ? "streak" : "hsk");
    setIncludeFocusBlob(profile.appBlocker.enabled);
    setWatermarkWord(profile.appBlocker.enabled ? "FOCUS" : "STREAK");
  }, [shareModalOpen, profile.streakDays, profile.appBlocker.enabled]);

  const metrics = useMemo(
    () =>
      buildStoryMetrics(profile, masteredCount, cloudUser, {
        headlineMode,
        watermarkWord,
      }),
    [profile, masteredCount, cloudUser, headlineMode, watermarkWord]
  );

  const handleShare = async () => {
    if (!exportCardRef.current) return;
    setBusyAction("share");
    try {
      const outcome = await shareStoryFromElement(
        exportCardRef.current,
        buildStoryShareCaption(metrics),
        cardTheme
      );
      if (outcome === "downloaded") {
        showToast(
          "Story 1080×1920 salvo",
          "Envie o PNG diretamente no Instagram Stories ou WhatsApp.",
          "mint"
        );
      } else {
        showToast(
          "Compartilhamento aberto",
          "Seu Story manda está pronto para publicar.",
          "mint"
        );
      }
    } catch {
      showToast(
        "Erro ao gerar Story",
        "Não foi possível exportar a imagem agora. Tente novamente.",
        "coral"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async () => {
    if (!exportCardRef.current) return;
    setBusyAction("download");
    try {
      await downloadStoryFromElement(exportCardRef.current, cardTheme);
      showToast(
        "Story salvo em PNG",
        "Resolução nativa 1080×1920px (9:16).",
        "mint"
      );
    } catch {
      showToast(
        "Erro ao baixar PNG",
        "Não foi possível gerar o arquivo. Tente novamente.",
        "coral"
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AnimatePresence>
      {shareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-story-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
        >
          {/* Off-screen full 1080x1920 DOM node captured by html-to-image */}
          <OffscreenShareStoryCard
            ref={exportCardRef}
            metrics={metrics}
            showFocusBlob={includeFocusBlob}
            cardTheme={cardTheme}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-3xl bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 my-auto"
          >
            {/* Left Column: Exact scaled 9:16 live preview (216x384 on mobile, 270x480 on desktop) */}
            <div className="md:col-span-6 bg-[#F3F4F6] dark:bg-[#0E0E11] p-5 sm:p-6 flex items-center justify-center border-b md:border-b-0 md:border-r border-[#ECECF0] dark:border-white/[0.08]">
              <div
                data-testid="share-story-preview"
                className={`relative w-[216px] h-[384px] sm:w-[270px] sm:h-[480px] rounded-[22px] sm:rounded-[24px] overflow-hidden shadow-xl border shrink-0 ${
                  cardTheme === "dark"
                    ? "bg-[#141418] border-white/12"
                    : "bg-white border-[#141418]/10"
                }`}
              >
                <div className="origin-top-left scale-[0.2] sm:scale-[0.25] w-[1080px] h-[1920px] pointer-events-none">
                  <ShareStoryCard
                    metrics={metrics}
                    showFocusBlob={includeFocusBlob}
                    cardTheme={cardTheme}
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Clean Editorial Controls */}
            <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5B7CFA]">
                      Story 9:16 · 1080×1920px
                    </p>
                    <h2
                      id="share-story-title"
                      className="font-display text-xl font-extrabold text-[#141418] dark:text-[#F5F5F7] mt-0.5"
                    >
                      Compartilhar Story
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShareModalOpen(false)}
                    aria-label="Fechar janela de compartilhamento"
                    className="p-1.5 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] hover:text-[#141418] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Card Theme Selector (Light Pure White vs Dark Obsidian) */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#6E6E77] dark:text-[#9898A2] uppercase tracking-wider">
                    Tema do Card
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="story-theme-light"
                      onClick={() => setCardTheme("light")}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        cardTheme === "light"
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                          : "bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Claro (#FFFFFF)
                    </button>
                    <button
                      type="button"
                      data-testid="story-theme-dark"
                      onClick={() => setCardTheme("dark")}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        cardTheme === "dark"
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                          : "bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      Noturno (#141418)
                    </button>
                  </div>
                </div>

                {/* Headline selector */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#6E6E77] dark:text-[#9898A2] uppercase tracking-wider">
                    Destaque no Topo
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setHeadlineMode("streak")}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        headlineMode === "streak"
                          ? "bg-[#5B7CFA]/15 text-[#5B7CFA] border-[#5B7CFA]"
                          : "bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      {metrics.streakDays} Days Streak
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadlineMode("hsk")}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        headlineMode === "hsk"
                          ? "bg-[#5B7CFA]/15 text-[#5B7CFA] border-[#5B7CFA]"
                          : "bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      HSK {metrics.hskLevel} Unlocked
                    </button>
                  </div>
                </div>

                {/* Edge Watermark selector */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#6E6E77] dark:text-[#9898A2] uppercase tracking-wider">
                    Tipografia Lateral
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(["STREAK", "FOCUS"] as StoryWatermarkWord[]).map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => setWatermarkWord(word)}
                        className={`py-2 px-3 rounded-full text-xs font-bold tracking-widest border transition-colors cursor-pointer ${
                          watermarkWord === word
                            ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                            : "bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                        }`}
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Focus Blob Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeFocusBlob}
                  onClick={() => setIncludeFocusBlob((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-[18px] bg-[#F8F8FA] dark:bg-[#1F1F26] border border-[#ECECF0] dark:border-white/[0.08] hover:border-[#4CE0B3] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#4CE0B3]/20 text-[#0F6E56] dark:text-[#4CE0B3] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                        Blob Menta · Tempo de Foco
                      </p>
                      <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] truncate">
                        {profile.appBlocker.enabled
                          ? `Modo Foco ativo (${metrics.focusMinutes}m hoje)`
                          : `Opcional · ${metrics.focusMinutes}m registrados hoje`}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                      includeFocusBlob
                        ? "bg-[#4CE0B3] border-[#4CE0B3] text-[#141418]"
                        : "bg-white dark:bg-[#16161B] border-[#D1D5DB] dark:border-white/20 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleShare()}
                  className="w-full py-3 rounded-full manda-aura-gradient text-[#141418] text-xs font-extrabold hover:brightness-105 disabled:opacity-50 transition-all inline-flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(91,124,250,0.22)] cursor-pointer"
                >
                  {busyAction === "share" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  {busyAction === "share"
                    ? "Gerando Story 1080×1920..."
                    : "Compartilhar (WhatsApp / Stories)"}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleDownload()}
                  className="w-full py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {busyAction === "download" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Baixar Imagem PNG (1080×1920)
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
