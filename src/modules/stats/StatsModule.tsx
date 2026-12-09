import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BarChart3,
  Compass,
  Download,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { generateProgressInsights } from "../../services/adaptiveEngine";

const PILLAR_COLORS: Record<string, string> = {
  listening: "bg-[#5B7CFA]",
  reading: "bg-[#C5A3FF]",
  writing: "bg-[#4CE0B3]",
  characters: "bg-[#5B7CFA]",
};

export function StatsModule() {
  const {
    profile,
    masteredCount,
    learningCount,
    dueReviewsCount,
    errorLogs,
    setRoute,
    navigateToExam,
    setDiagnosticOpen,
    setShareModalOpen,
    cloudUser,
    cloudSyncStatus,
    signInCloud,
    syncCloudNow,
    exportProgressJSON,
    importProgressJSON,
    resetProgress,
    showToast,
  } = useLearning();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const insights = useMemo(
    () => generateProgressInsights(profile, masteredCount, dueReviewsCount),
    [profile, masteredCount, dueReviewsCount]
  );

  const chartData = useMemo(() => {
    return profile.sessions.map((s) => ({
      name: s.dateLabel,
      precisao: s.accuracy,
      label: s.label,
    }));
  }, [profile.sessions]);

  const handleExport = () => {
    const json = exportProgressJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `manda-progresso-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Backup exportado", "Seu progresso em JSON foi baixado.", "mint");
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importProgressJSON(String(reader.result ?? ""));
      if (!result.ok && result.error) {
        showToast("Falha na importação", result.error, "coral");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleNextRecommendedAction = () => {
    if (insights.nextActionRoute === "hanzi") {
      setRoute("hanzi");
    } else {
      const focus =
        insights.weakest.key === "listening" ||
        insights.weakest.key === "reading" ||
        insights.weakest.key === "writing"
          ? insights.weakest.key
          : "all";
      navigateToExam({
        level: profile.targetHSK,
        mode: "adaptive",
        focus,
      });
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-16 space-y-7">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF]">
            {cloudUser
              ? cloudSyncStatus === "syncing"
                ? "Salvando na nuvem..."
                : "Salvo na nuvem"
              : "Salvo neste aparelho"}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            Estatísticas & Progresso
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (cloudUser ? void syncCloudNow() : void signInCloud())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] transition-colors cursor-pointer"
          >
            {cloudUser ? "Salvar na nuvem" : "Entrar e salvar na nuvem"}
          </button>
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full manda-aura-gradient text-[#141418] text-xs font-bold hover:brightness-[1.03] transition-all cursor-pointer"
          >
            Compartilhar Story
          </button>
          <button
            type="button"
            onClick={() => setDiagnosticOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#5B7CFA]" />
            Recalibrar HSK
          </button>
        </div>
      </div>

      {/* ==================== CLEAN BENTO GRID ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Hero Proficiency Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-7 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF]">
                Nível HSK Atual
              </p>
              <div className="flex items-baseline gap-3">
                <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#141418] dark:text-[#F5F5F7] tabular-nums">
                  HSK {profile.estimatedHSK.toFixed(1)}
                </span>
                <span className="text-sm text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                  meta HSK {insights.nextLevel}
                </span>
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">Sequência</p>
              <p className="font-display text-2xl font-extrabold text-[#15805D] dark:text-[#4CE0B3] tabular-nums">
                {profile.streakDays} {profile.streakDays === 1 ? "dia seguido" : "dias seguidos"}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6E6E77] dark:text-[#9898A2]">
                Progresso até HSK {insights.nextLevel}
              </span>
              <span className="font-bold text-[#141418] dark:text-[#F5F5F7] tabular-nums">
                {insights.pctToNext}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#F2F2F5] dark:bg-[#22222A] rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${insights.pctToNext}%` }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="h-full manda-aura-gradient rounded-full"
              />
            </div>
            <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed pt-1">
              {insights.heroSummary}
            </p>
          </div>
        </motion.div>

        {/* Card 2: Living Vocabulary Counter */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
          className="lg:col-span-5 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div>
            <p className="text-xs font-semibold text-[#15805D] dark:text-[#4CE0B3]">Vocabulário Vivo</p>
            <h2 className="font-display text-xl font-bold text-[#141418] dark:text-[#F5F5F7] tracking-tight mt-1">
              Suas palavras sincronizadas com o Pinyin inteligente
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-[#E6FAF3] dark:bg-[#122D26] border border-[#4CE0B3]/30 rounded-[18px] p-4">
              <p className="font-display text-3xl font-extrabold text-[#15805D] dark:text-[#4CE0B3] tabular-nums">
                {masteredCount}
              </p>
              <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                Dominadas
              </p>
            </div>
            <div className="bg-[#EEF1FF] dark:bg-[#202642] border border-[#5B7CFA]/30 rounded-[18px] p-4">
              <p className="font-display text-3xl font-extrabold text-[#5B7CFA] dark:text-[#8BA3FF] tabular-nums">
                {learningCount}
              </p>
              <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                Aprendendo
              </p>
            </div>
            <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] rounded-[18px] p-4">
              <p className="font-display text-3xl font-extrabold text-[#141418] dark:text-[#F5F5F7] tabular-nums">
                {dueReviewsCount}
              </p>
              <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                Revisar hoje
              </p>
            </div>
          </div>

          {/* Export / Import JSON Backup */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[#1A1A1A] text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[#1A1A1A] text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Importar
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F3F4F6] text-[#333333] text-[11px] font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                aria-label="Reiniciar progresso local"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Zerar
              </button>
            )}
          </div>
        </motion.div>

        {/* Card 3: 4 Visual Skill Pillars */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">4 Pilares de Proficiência</p>
            <h2 className="font-display text-lg font-bold text-[#141418] dark:text-[#F5F5F7] mt-0.5">
              Equilíbrio das suas habilidades
            </h2>
          </div>

          <div className="space-y-4">
            {insights.pillars.map((pillar) => (
              <div key={pillar.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#141418] dark:text-[#F5F5F7]">{pillar.label}</span>
                  <span className="font-bold tabular-nums text-[#141418] dark:text-[#F5F5F7]">
                    {pillar.score}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#F2F2F5] dark:bg-[#22222A] rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pillar.score}%` }}
                    transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full ${PILLAR_COLORS[pillar.key]}`}
                  />
                </div>
              </div>
            ))}
          </div>

          {profile.weakPoints.length > 0 && (
            <div className="pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
              <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] mb-1">
                Pontos para reforçar agora:
              </p>
              <p className="text-xs font-medium text-[#141418] dark:text-[#F5F5F7] leading-relaxed">
                {profile.weakPoints.join(" · ")}
              </p>
            </div>
          )}
        </div>

        {/* Card 4: Recent Evolution Area Chart (Recharts) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">Evolução Recente</p>
              <h2 className="font-display text-lg font-bold text-[#141418] dark:text-[#F5F5F7] mt-0.5">
                Média de acertos por sessão (%)
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15805D] dark:text-[#4CE0B3] tabular-nums">
              <TrendingUp className="w-4 h-4" />
              {chartData.length} {chartData.length === 1 ? "sessão" : "sessões"}
            </span>
          </div>

          {chartData.length === 0 ? (
            <div className="w-full h-[230px] rounded-[20px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-dashed border-[#D1D5DB] dark:border-white/15 flex flex-col items-center justify-center text-center p-6 space-y-2">
              <BarChart3 className="w-8 h-8 text-[#9CA3AF]" />
              <p className="text-sm font-semibold text-[#141418] dark:text-[#F5F5F7]">
                Nenhuma sessão concluída ainda
              </p>
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] max-w-sm">
                Complete sua primeira prática no Character Lab ou um Simulado HSK para ver seu gráfico real de evolução aqui.
              </p>
            </div>
          ) : (
            <div className="w-full h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mandaArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5B7CFA" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#5B7CFA" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.22)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#9898A2" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#9898A2" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#16161B",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      color: "#F5F5F7",
                      fontSize: "12px",
                      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.25)",
                    }}
                    formatter={(value: unknown) => [`${value}%`, "Precisão"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="precisao"
                    stroke="#5B7CFA"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#mandaArea)"
                    activeDot={{ r: 5, fill: "#5B7CFA", stroke: "#FFFFFF", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Card 5: Onde você brilha */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#15805D] dark:text-[#4CE0B3]">Onde você brilha</p>
            <h3 className="font-display text-xl font-bold text-[#141418] dark:text-[#F5F5F7]">
              {profile.sessions.length === 0
                ? "Pronto para começar sua trilha"
                : `${insights.strongest.label} em destaque (${insights.strongest.score}%)`}
            </h3>
            <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
              {insights.shineText}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute("tutor")}
            className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#5B7CFA]" />
            Praticar no AI Chat
          </button>
        </div>

        {/* Card 6: Próximo passo recomendado */}
        <div className="lg:col-span-6 bg-[#F8F8FA] dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF]">Próximo passo recomendado</p>
            <h3 className="font-display text-xl font-bold text-[#141418] dark:text-[#F5F5F7]">
              {profile.sessions.length === 0
                ? "Complete sua primeira lição no HSK 1"
                : `Eleve ${insights.weakest.label} para destravar HSK ${insights.nextLevel}`}
            </h3>
            <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
              {insights.nextStepText}
            </p>
          </div>
          <button
            type="button"
            onClick={handleNextRecommendedAction}
            className="self-start inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            {insights.nextActionLabel}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Recent Exams Table if any */}
      {profile.examHistory.length > 0 && (
        <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#141418] dark:text-[#F5F5F7]">
            Histórico de Simulados Concluídos
          </h2>
          <div className="divide-y divide-[#ECECF0] dark:divide-white/[0.08]">
            {profile.examHistory.slice(0, 6).map((ex) => (
              <div
                key={ex.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#141418] dark:text-[#F5F5F7]">{ex.examTitle}</p>
                  <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                    HSK {ex.hskLevel} ·{" "}
                    {new Date(ex.completedAt).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span
                    className={`text-xs font-semibold ${
                      ex.passed ? "text-[#15805D] dark:text-[#4CE0B3]" : "text-[#5B7CFA] dark:text-[#8BA3FF]"
                    }`}
                  >
                    {ex.passed ? "Aprovado" : "Em evolução"}
                  </span>
                  <span className="font-display text-lg font-extrabold text-[#141418] dark:text-[#F5F5F7]">
                    {ex.overallScore}/100
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error History Log */}
      <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-6 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#141418] dark:text-[#F5F5F7]">
            Pontos para Revisar
          </h2>
          <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
            {errorLogs.length} registros
          </span>
        </div>
        {errorLogs.length === 0 ? (
          <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
            Nenhum erro registrado ainda. Erros de traço na lousa, revisões e questões erradas em simulados aparecerão aqui automaticamente.
          </p>
        ) : (
          <div className="divide-y divide-[#ECECF0] dark:divide-white/[0.08]">
            {errorLogs.slice(0, 8).map((err) => (
              <div
                key={err.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-hanzi text-base font-bold px-2.5 py-1 rounded-lg bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7]">
                    {err.hanzi || "—"}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141418] dark:text-[#F5F5F7] truncate">{err.detail}</p>
                    <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                      {err.grammarTag} · {err.category}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                  {new Date(err.createdAt).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
