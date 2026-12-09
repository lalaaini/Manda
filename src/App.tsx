import React from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { LearningProvider, useLearning } from "./context/LearningContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AppLayout } from "./components/layout/AppLayout";
import { HomeView } from "./components/ui/HomeView";
import { DiagnosticModal } from "./components/ui/DiagnosticModal";
import { OnboardingTutorialModal } from "./components/ui/OnboardingTutorialModal";
import { ShareProgressModal } from "./components/ui/ShareProgressModal";
import { AppBlockerModal } from "./components/ui/AppBlockerModal";
import { ExamModule } from "./modules/exam/ExamModule";
import { HanziModule } from "./modules/hanzi/HanziModule";
import { RadicalLab } from "./modules/hanzi/RadicalLab";
import { TutorModule } from "./modules/tutor/TutorModule";
import { StatsModule } from "./modules/stats/StatsModule";
import { SettingsModule } from "./modules/settings/SettingsModule";
import { OfflineIndicator } from "./components/ui/OfflineIndicator";

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F8FA] dark:bg-[#0E0E11] text-[#141418] dark:text-[#F5F5F7]">
          <div className="max-w-md w-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] rounded-[24px] p-6 space-y-4">
            <h1 className="font-display text-xl font-extrabold text-[#141418] dark:text-[#F5F5F7]">
              Algo inesperado aconteceu
            </h1>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed break-words">
              Ocorreu um erro inesperado ao exibir esta tela. Seus dados continuam protegidos — recarregue o aplicativo para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Recarregar manda 漫màn达dá
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const { route, toast, dismissToast } = useLearning();

  return (
    <>
      <AppLayout>
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {route === "home" && <HomeView />}
            {route === "exam" && <ExamModule />}
            {route === "hanzi" && <HanziModule />}
            {route === "radicals" && <RadicalLab />}
            {route === "tutor" && <TutorModule />}
            {route === "stats" && <StatsModule />}
            {route === "settings" && <SettingsModule />}
          </motion.div>
        </AnimatePresence>
      </AppLayout>

      <OnboardingTutorialModal />
      <DiagnosticModal />
      <ShareProgressModal />
      <AppBlockerModal />
      <OfflineIndicator />

      {/* Clean Adaptive Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-sm bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] rounded-[20px] p-4 shadow-[0_12px_36px_rgba(20,20,24,0.12)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] border border-[#ECECF0] dark:border-white/[0.08] flex items-start gap-3"
          >
            <div
              className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                toast.tone === "mint"
                  ? "bg-[#4CE0B3]"
                  : toast.tone === "cobalt"
                    ? "bg-[#5B7CFA]"
                    : "bg-[#EF4444]"
              }`}
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">{toast.title}</p>
              {toast.subtitle && (
                <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] mt-0.5 leading-snug">
                  {toast.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Fechar aviso"
              className="text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] p-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppErrorBoundary>
        <Tooltip.Provider delayDuration={180}>
          <LearningProvider>
            <AppShell />
          </LearningProvider>
        </Tooltip.Provider>
      </AppErrorBoundary>
    </ThemeProvider>
  );
}
