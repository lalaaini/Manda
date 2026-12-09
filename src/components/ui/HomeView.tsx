import React, { useMemo } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  Cloud,
  CloudOff,
  Compass,
  Flame,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Lock,
  MessageSquare,
  PenTool,
  Play,
  RefreshCw,
  Share2,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { generateProgressInsights } from "../../services/adaptiveEngine";
import { HSK3_BANDS, getHSK3BandMeta, getHSK3LevelInfo } from "../../data/hsk3Meta";
import { HelpTooltip } from "./HelpTooltip";
import { MandaIcon } from "./MandaLogo";

export function HomeView() {
  const {
    profile,
    masteredCount,
    dueReviewsCount,
    setRoute,
    navigateToExam,
    setDiagnosticOpen,
    setTutorialOpen,
    setShareModalOpen,
    isDailyGoalMet,
    cloudUser,
    cloudSyncStatus,
    signInCloud,
    syncCloudNow,
  } = useLearning();

  const youtubeLocked =
    profile.appBlocker.enabled &&
    profile.appBlocker.blockedPackages.includes("com.google.android.youtube");
  const geminiLocked =
    profile.appBlocker.enabled &&
    profile.appBlocker.blockedPackages.includes("com.google.android.apps.bard");

  const insights = useMemo(
    () => generateProgressInsights(profile, masteredCount, dueReviewsCount),
    [profile, masteredCount, dueReviewsCount]
  );

  const currentFloorHSK = Math.max(1, Math.min(9, Math.floor(profile.estimatedHSK)));
  const currentBandMeta = getHSK3BandMeta(currentFloorHSK);
  const goalPct = Math.min(
    100,
    Math.round(
      (profile.appBlocker.dailyGoalCompleted /
        Math.max(1, profile.appBlocker.dailyGoalTarget)) *
        100
    )
  );

  const streakText =
    profile.streakDays === 1
      ? "1 dia seguido"
      : `${profile.streakDays} dias seguidos`;

  const handleContinueLastActivity = () => {
    const last = profile.lastActivity;
    if (last.route === "exam") {
      navigateToExam({
        level: last.examLevel ?? profile.targetHSK,
        mode: "adaptive",
        focus: "all",
      });
      return;
    }
    setRoute(last.route || "hanzi");
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9 pb-16 space-y-7">
      {/* ==================== TOP UTILITY ACTION BAR ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            Seu espaço
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            data-testid="dashboard-share-button"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full manda-aura-gradient text-xs font-bold text-[#141418] shadow-[0_6px_18px_rgba(91,124,250,0.22)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            Compartilhar Story
          </button>

          <button
            type="button"
            onClick={() => setTutorialOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F26] transition-colors cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#6E6E77] dark:text-[#9898A2]" />
            Guia rápido
          </button>

          <button
            type="button"
            onClick={() => setRoute("settings")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              isDailyGoalMet
                ? "bg-[#4CE0B3]/16 text-[#0F6E56] dark:text-[#4CE0B3] border-[#4CE0B3]/35 hover:bg-[#4CE0B3]/24"
                : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
            }`}
          >
            {isDailyGoalMet ? (
              <Unlock className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[#5B7CFA]" />
            )}
            Modo Foco · {profile.appBlocker.dailyGoalCompleted}/{profile.appBlocker.dailyGoalTarget}
          </button>
        </div>
      </div>

      {/* ==================== CLEAN HERO: RESUME + PROGRESS SUMMARY ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Primary Action Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="lg:col-span-8 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-7"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#5B7CFA]">
                Retomar de onde você parou
              </span>
              <span className="text-xs font-medium text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                {dueReviewsCount} {dueReviewsCount === 1 ? "revisão pendente" : "revisões pendentes"}
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7] leading-tight">
                {profile.lastActivity.title}
              </h2>
              <p className="text-sm text-[#6E6E77] dark:text-[#9898A2]">
                {profile.lastActivity.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleContinueLastActivity}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Continuar agora
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  navigateToExam({
                    level: profile.targetHSK,
                    mode: "quick",
                    focus: "all",
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white dark:bg-[#1F1F26] border border-[#ECECF0] dark:border-white/[0.1] text-[#141418] dark:text-[#F5F5F7] text-sm font-semibold hover:border-[#5B7CFA] transition-colors cursor-pointer whitespace-nowrap"
              >
                <GraduationCap className="w-4 h-4 text-[#5B7CFA]" />
                Simulado HSK {profile.targetHSK}
              </button>
            </div>
          </div>

          {/* Progress Summary directly below the Continue button */}
          <div className="pt-6 border-t border-[#ECECF0] dark:border-white/[0.08] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#C5A3FF]/25 dark:bg-[#C5A3FF]/20 text-[#5B3CA6] dark:text-[#D8C2FF] text-xs font-bold">
                    HSK {currentFloorHSK}
                  </span>
                  <span className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                    {currentBandMeta.labelPt} · <span className="font-hanzi">{currentBandMeta.cn}</span>
                  </span>
                  <span className="text-xs font-medium text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                    ({profile.estimatedHSK.toFixed(1)} / 9.0)
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4CE0B3]/16 dark:bg-[#4CE0B3]/14 text-xs font-bold text-[#0F6E56] dark:text-[#4CE0B3] tabular-nums">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  {streakText}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDiagnosticOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B7CFA] hover:underline cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Calibrar nível
                </button>
                <HelpTooltip
                  title="Nivelamento adaptativo"
                  content="O manda ajusta seu nível HSK automaticamente conforme você conclui lições, simulados e revisões — ou você pode calibrar manualmente aqui."
                  side="top"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                <span>
                  Bora estudar · HSK {currentFloorHSK} → HSK {insights.nextLevel}
                </span>
                <span className="font-bold text-[#141418] dark:text-[#F5F5F7]">{insights.pctToNext}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={insights.pctToNext}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progresso do nível HSK atual"
                className="w-full h-2.5 bg-[#F3F4F6] dark:bg-white/[0.08] rounded-full overflow-hidden"
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${insights.pctToNext}%` }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full manda-aura-gradient rounded-full"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right Side Column: Daily Focus Goal + Cloud Save */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* Daily Goal & Focus Card */}
          <div className="flex-1 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#5B7CFA]" />
                  Modo Foco
                  <HelpTooltip
                    title="Trava de distrações"
                    content="Bloqueia apps de distração (como YouTube e Gemini) no seu celular até você cumprir a meta diária de estudo de Mandarim."
                    side="left"
                  />
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    !profile.appBlocker.enabled
                      ? "bg-[#F3F4F6] dark:bg-white/[0.06] text-[#6E6E77] dark:text-[#9898A2]"
                      : isDailyGoalMet
                        ? "bg-[#4CE0B3]/18 text-[#0F6E56] dark:text-[#4CE0B3]"
                        : "bg-[#5B7CFA]/15 text-[#5B7CFA]"
                  }`}
                >
                  {!profile.appBlocker.enabled
                    ? "Desativado"
                    : isDailyGoalMet
                      ? "Meta batida"
                      : "Ativo"}
                </span>
              </div>

              <div className="flex items-baseline justify-between pt-1">
                <p className="font-display text-3xl font-extrabold text-[#141418] dark:text-[#F5F5F7] tabular-nums">
                  {profile.appBlocker.dailyGoalCompleted}/{profile.appBlocker.dailyGoalTarget}
                </p>
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                  {profile.appBlocker.dailyGoalType === "exam"
                    ? "simulados hoje"
                    : "lições hoje"}
                </p>
              </div>

              <div className="w-full h-2 bg-[#F3F4F6] dark:bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full manda-aura-gradient transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>

              <div className="space-y-1 pt-1 text-[11px] font-medium">
                <p className="flex items-center justify-between text-[#6E6E77] dark:text-[#9898A2]">
                  <span>YouTube</span>
                  <span className={youtubeLocked ? "text-[#0F6E56] dark:text-[#4CE0B3] font-semibold" : ""}>
                    {youtubeLocked ? "Bloqueado" : "Livre"}
                  </span>
                </p>
                <p className="flex items-center justify-between text-[#6E6E77] dark:text-[#9898A2]">
                  <span>Gemini</span>
                  <span className={geminiLocked ? "text-[#0F6E56] dark:text-[#4CE0B3] font-semibold" : ""}>
                    {geminiLocked ? "Bloqueado" : "Livre"}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRoute("settings")}
              className="w-full py-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1F1F26] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] transition-colors cursor-pointer"
            >
              Gerenciar Modo Foco
            </button>
          </div>

          {/* Discreet Cloud Save Card */}
          <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                {cloudUser ? (
                  <Cloud className="w-4 h-4 text-[#4CE0B3] shrink-0" />
                ) : (
                  <CloudOff className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2] shrink-0" />
                )}
                <span className="truncate">
                  {cloudUser
                    ? cloudUser.displayName || cloudUser.email
                    : "Salvo neste aparelho"}
                </span>
              </div>
              <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                {cloudUser
                  ? cloudSyncStatus === "syncing"
                    ? "Atualizando na nuvem..."
                    : "Salvo na nuvem"
                  : "Entre para sincronizar entre dispositivos"}
              </p>
            </div>

            {cloudUser ? (
              <button
                type="button"
                onClick={() => void syncCloudNow()}
                aria-label="Sincronizar agora"
                className="p-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1F1F26] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${cloudSyncStatus === "syncing" ? "animate-spin" : ""}`}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInCloud()}
                className="px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Entrar
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ==================== 4 DIRECT WORKSPACE MODULES ==================== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setRoute("hanzi")}
          className="group bg-white dark:bg-[#16161B] hover:border-[#5B7CFA] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[22px] p-5 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-10 h-10 rounded-2xl bg-[#5B7CFA]/12 text-[#5B7CFA] flex items-center justify-center">
              <PenTool className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
              {dueReviewsCount} pendentes
            </span>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7] group-hover:text-[#5B7CFA] transition-colors">
              Character Lab
            </h3>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-1 leading-relaxed">
              Caligrafia com pressão da caneta, validação em tempo real e revisão inteligente.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            navigateToExam({
              level: profile.targetHSK,
              mode: "adaptive",
              focus: "all",
            })
          }
          className="group bg-white dark:bg-[#16161B] hover:border-[#5B7CFA] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[22px] p-5 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-10 h-10 rounded-2xl bg-[#C5A3FF]/20 text-[#7C4DFF] dark:text-[#C5A3FF] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold text-[#5B7CFA] tabular-nums">
              HSK {profile.targetHSK}
            </span>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7] group-hover:text-[#5B7CFA] transition-colors">
              Simulados HSK
            </h3>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-1 leading-relaxed">
              Audição nativa, leitura, escrita e provas inéditas geradas por IA.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute("tutor")}
          className="group bg-white dark:bg-[#16161B] hover:border-[#5B7CFA] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[22px] p-5 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <MandaIcon size={40} variant="orb" />
            <span className="text-xs font-semibold text-[#0F6E56] dark:text-[#4CE0B3]">Voz + Texto</span>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7] group-hover:text-[#5B7CFA] transition-colors">
              AI Chat
            </h3>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-1 leading-relaxed">
              Converse em mandarim com roleplays reais e dicas na hora.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute("radicals")}
          className="group bg-white dark:bg-[#16161B] hover:border-[#5B7CFA] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[22px] p-5 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="w-10 h-10 rounded-2xl bg-[#4CE0B3]/18 text-[#0F6E56] dark:text-[#4CE0B3] flex items-center justify-center">
              <FlaskConical className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
              214 radicais
            </span>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7] group-hover:text-[#5B7CFA] transition-colors">
              Radical Lab
            </h3>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-1 leading-relaxed">
              Explore os 214 radicais Kangxi, monte caracteres e faça mini-quizzes.
            </p>
          </div>
        </button>
      </section>

      {/* ==================== DIRECT HSK 3.0 (1–9) LEVEL SELECTOR ==================== */}
      <section
        data-testid="hsk3-level-selector"
        className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-[#5B7CFA]" />
            <h2 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7]">
              Trilha HSK 1–9
            </h2>
          </div>
          <span className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
            Iniciante (1–3) · Intermediário (4–6) · Avançado (7–9)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {HSK3_BANDS.map((band) => (
            <div
              key={band.id}
              className="rounded-[20px] bg-[#F8F8FA] dark:bg-[#0E0E11] border border-[#ECECF0] dark:border-white/[0.08] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                  {band.labelPt}{" "}
                  <span className="font-normal text-[#6E6E77] dark:text-[#9898A2]">({band.rangeLabel})</span>
                </span>
                <span className="text-[11px] font-hanzi font-semibold px-2.5 py-0.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#6E6E77] dark:text-[#9898A2]">
                  {band.cn}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {band.levels.map((lvl) => {
                  const info = getHSK3LevelInfo(lvl);
                  const isCurrent = currentFloorHSK === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() =>
                        navigateToExam({ level: lvl, mode: "quick", focus: "all" })
                      }
                      className={`p-3 rounded-2xl text-left transition-colors border cursor-pointer ${
                        isCurrent
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                          : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                      }`}
                    >
                      <span className="font-display text-sm font-extrabold block">
                        HSK {lvl}
                      </span>
                      <p
                        className={`text-[10px] mt-1 tabular-nums leading-tight ${
                          isCurrent
                            ? "opacity-75"
                            : "text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        {info.wordsLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
