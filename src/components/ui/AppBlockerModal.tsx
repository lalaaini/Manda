import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Eye,
  Lock,
  Plus,
  ShieldAlert,
  Smartphone,
  Unlock,
  X,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import {
  DEFAULT_BLOCKABLE_APPS,
  isAndroidNativeRuntime,
  requestAccessibilityAccess,
  requestUsageAccess,
} from "../../native/appBlockerPlugin";

export function AppBlockerModal() {
  const {
    appBlockerOpen,
    setAppBlockerOpen,
    profile,
    updateAppBlocker,
    isDailyGoalMet,
    setRoute,
    navigateToExam,
    showToast,
  } = useLearning();

  const [customPkg, setCustomPkg] = useState("");
  const [previewBlockedApp, setPreviewBlockedApp] = useState<string | null>(null);
  const isNative = isAndroidNativeRuntime();

  const settings = profile.appBlocker;

  const togglePackage = (pkg: string) => {
    const exists = settings.blockedPackages.includes(pkg);
    const next = exists
      ? settings.blockedPackages.filter((p) => p !== pkg)
      : [...settings.blockedPackages, pkg].slice(0, 20);
    updateAppBlocker({ blockedPackages: next });
  };

  const handleAddCustomPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customPkg.trim().toLowerCase();
    if (!cleaned || !cleaned.includes(".")) {
      showToast("Pacote inválido", "Use o formato Android (ex: com.reddit.frontpage).", "coral");
      return;
    }
    if (!settings.blockedPackages.includes(cleaned)) {
      updateAppBlocker({
        blockedPackages: [...settings.blockedPackages, cleaned].slice(0, 20),
      });
    }
    setCustomPkg("");
  };

  const handleRequestUsage = async () => {
    if (isNative) {
      await requestUsageAccess();
    } else {
      showToast(
        "Permissão nativa Android",
        "No APK compilado com Capacitor, este botão abre Configurações > Acesso ao Uso.",
        "cobalt"
      );
    }
  };

  const handleRequestAccessibility = async () => {
    if (isNative) {
      await requestAccessibilityAccess();
    } else {
      showToast(
        "Permissão nativa Android",
        "No APK compilado com Capacitor, este botão abre Configurações > Acessibilidade.",
        "cobalt"
      );
    }
  };

  return (
    <AnimatePresence>
      {appBlockerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-blocker-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/10 shadow-2xl"
          >
            {/* Simulated Android Interception Overlay Preview */}
            {previewBlockedApp ? (
              <div className="p-8 bg-[#141418] text-white text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-[#5B7CFA] text-white flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#4CE0B3]">
                    manda 漫màn达dá · Modo Foco
                  </p>
                  <h3 className="font-display text-2xl font-extrabold">
                    {previewBlockedApp} bloqueado por enquanto
                  </h3>
                  <p className="text-sm text-white/75 max-w-md mx-auto">
                    Conclua sua meta diária ({settings.dailyGoalCompleted}/
                    {settings.dailyGoalTarget}{" "}
                    {settings.dailyGoalType === "exam"
                      ? "simulado HSK"
                      : "lições/revisões"}
                    ) para liberar o acesso automaticamente hoje.
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewBlockedApp(null);
                      setAppBlockerOpen(false);
                      if (settings.dailyGoalType === "exam") {
                        navigateToExam({
                          level: profile.targetHSK,
                          mode: "quick",
                          focus: "all",
                        });
                      } else {
                        setRoute("hanzi");
                      }
                    }}
                    className="px-6 py-3 rounded-full bg-[#FF5A26] text-white text-xs font-bold hover:bg-white hover:text-[#0E0E10] transition-colors cursor-pointer"
                  >
                    Cumprir meta agora
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewBlockedApp(null)}
                    className="px-5 py-3 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/20 cursor-pointer"
                  >
                    Voltar às configurações
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#5B7CFA] inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      Modo Foco · Bloqueador de Apps
                    </p>
                    <h2
                      id="app-blocker-title"
                      className="font-display text-2xl font-extrabold text-[#141418] dark:text-[#F5F5F7] mt-0.5"
                    >
                      Modo Foco & Meta Diária
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppBlockerOpen(false)}
                    aria-label="Fechar Modo Foco"
                    className="p-1.5 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F4F4F7] dark:hover:bg-[#1E1E24] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Status Banner */}
                <div
                  className={`rounded-2xl p-4 flex items-center justify-between gap-3 ${
                    isDailyGoalMet
                      ? "bg-[#22C55E]/15 text-[#15803D]"
                      : "bg-[#0E0E10] text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isDailyGoalMet ? (
                      <Unlock className="w-5 h-5 shrink-0" />
                    ) : (
                      <Lock className="w-5 h-5 shrink-0 text-[#E9FF59]" />
                    )}
                    <div>
                      <p className="text-xs font-bold">
                        {isDailyGoalMet
                          ? "Meta diária concluída — apps liberados hoje!"
                          : `Bloqueio ativo (${settings.dailyGoalCompleted}/${settings.dailyGoalTarget} concluídos)`}
                      </p>
                      <p className="text-[11px] opacity-80">
                        {isNative
                          ? "Conectado ao bloqueador nativo do aparelho."
                          : "Suas regras ficam salvas automaticamente no aparelho e na nuvem."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateAppBlocker({ enabled: !settings.enabled })}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer shrink-0 ${
                      settings.enabled
                        ? "bg-[#5B7CFA] text-white"
                        : "bg-white text-[#141418]"
                    }`}
                  >
                    {settings.enabled ? "Ativo" : "Pausado"}
                  </button>
                </div>

                {/* Daily Goal Selector */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                    Meta para desbloquear apps
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateAppBlocker({ dailyGoalType: "exam", dailyGoalTarget: 1 })
                      }
                      className={`p-3.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                        settings.dailyGoalType === "exam"
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-transparent"
                          : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <p className="text-xs font-bold">1 Simulado HSK</p>
                      <p className="text-[11px] opacity-75 mt-0.5">
                        Concluir 1 prova completa ou rápida
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAppBlocker({ dailyGoalType: "lessons", dailyGoalTarget: 3 })
                      }
                      className={`p-3.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                        settings.dailyGoalType === "lessons"
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-transparent"
                          : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08]"
                      }`}
                    >
                      <p className="text-xs font-bold">3 Lições / Revisões</p>
                      <p className="text-[11px] opacity-75 mt-0.5">
                        Escrita de caracteres, radicais ou revisões
                      </p>
                    </button>
                  </div>
                </div>

                {/* Monitored Android Packages */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#0E0E10]">
                    Pacotes Android bloqueados até cumprir a meta
                  </p>
                  <div className="space-y-1.5">
                    {DEFAULT_BLOCKABLE_APPS.map((app) => {
                      const active = settings.blockedPackages.includes(app.packageName);
                      return (
                        <button
                          key={app.packageName}
                          type="button"
                          onClick={() => togglePackage(app.packageName)}
                          className={`w-full px-4 py-2.5 rounded-2xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                            active
                              ? "bg-[#FF5A26]/8 border-[#FF5A26]/30"
                              : "bg-[#F6F7F9] border-black/[0.06]"
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-[#0E0E10]">
                              {app.label}
                            </p>
                            <p className="text-[11px] font-mono text-[#6E6E77]">
                              {app.packageName}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                              active
                                ? "bg-[#FF5A26] text-white"
                                : "bg-white text-[#6E6E77]"
                            }`}
                          >
                            {active ? "Bloqueado" : "Liberado"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom package input */}
                  <form onSubmit={handleAddCustomPackage} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={customPkg}
                      onChange={(e) => setCustomPkg(e.target.value)}
                      placeholder="Adicionar pacote (ex: com.reddit.frontpage)"
                      aria-label="Adicionar pacote Android personalizado"
                      className="flex-1 px-4 py-2 rounded-full bg-[#F6F7F9] border border-black/[0.08] text-xs text-[#0E0E10] placeholder:text-[#6E6E77] focus:outline-none focus:border-[#0E0E10]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#0E0E10] text-white text-xs font-bold hover:bg-[#FF5A26] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar
                    </button>
                  </form>
                </div>

                {/* Android Permissions */}
                <div className="bg-[#F6F7F9] rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-bold text-[#0E0E10] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#2563EB]" />
                    Permissões Nativas Android (APK)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRequestUsage()}
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.08] text-left hover:border-[#0E0E10] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-bold text-[#0E0E10] flex items-center justify-between">
                        Acesso ao Uso
                        {settings.usagePermissionGranted && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                        )}
                      </p>
                      <p className="text-[11px] text-[#6E6E77] mt-0.5">
                        PACKAGE_USAGE_STATS
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleRequestAccessibility()}
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.08] text-left hover:border-[#0E0E10] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-bold text-[#0E0E10] flex items-center justify-between">
                        Acessibilidade
                        {settings.accessibilityPermissionGranted && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                        )}
                      </p>
                      <p className="text-[11px] text-[#6E6E77] mt-0.5">
                        HanziFocusAccessibilityService
                      </p>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewBlockedApp("YouTube")}
                    className="w-full py-2 rounded-full bg-white border border-black/[0.08] text-xs font-bold text-[#0E0E10] hover:bg-[#0E0E10] hover:text-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pré-visualizar tela de bloqueio (YouTube)
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
