import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Cloud,
  LogOut,
  Menu,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AppRoute } from "../../types";
import { useLearning } from "../../context/LearningContext";
import { PinyinControl } from "./PinyinControl";

import { MandaIcon, MandaWordmark } from "./MandaLogo";

const NAV_ITEMS: Array<{ id: AppRoute; label: string }> = [
  { id: "home", label: "Seu espaço" },
  { id: "exam", label: "Estudo" },
  { id: "hanzi", label: "Character Lab" },
  { id: "tutor", label: "AI Chat" },
  { id: "stats", label: "Estatísticas" },
];

export function Header() {
  const {
    route,
    setRoute,
    profile,
    setDiagnosticOpen,
    setShareModalOpen,
    cloudUser,
    signInCloud,
    signOutCloud,
  } = useLearning();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-[20px] bg-white/85 dark:bg-[#0E0E11]/85 border-b border-[#ECECF0] dark:border-white/[0.08]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
        {/* Zone 1: Minimalist Wordmark */}
        <button
          type="button"
          onClick={() => {
            setRoute("home");
            setMobileMenuOpen(false);
          }}
          className="inline-flex items-center gap-2.5 text-[#141418] dark:text-[#F5F5F7] whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <MandaIcon size={32} />
          <MandaWordmark compactOnMobile />
        </button>

        {/* Zone 2: Clean Centered Text Navigation */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "text-[#0E0E10] font-semibold"
                    : "text-[#6E6E77] hover:text-[#0E0E10]"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#0E0E10] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Pinyin Control + Share + Cloud Sync + HSK Profile */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <PinyinControl compact layoutId="header-pinyin-pill" />

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            aria-label="Compartilhar Story de Progresso"
            className="p-2 rounded-full bg-[#F6F7F9] border border-black/[0.06] text-[#0E0E10] hover:bg-[#FF5A26] hover:text-white transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          {cloudUser ? (
            <button
              type="button"
              onClick={() => void signOutCloud()}
              aria-label="Desconectar sincronização na nuvem"
              title={`Conectado: ${cloudUser.email || cloudUser.displayName} (clique para sair)`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#22C55E]/15 text-[#15803D] text-xs font-bold hover:bg-[#0E0E10] hover:text-white transition-colors cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <LogOut className="w-3 h-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInCloud()}
              aria-label="Entrar com Google para sincronizar na nuvem"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F6F7F9] border border-black/[0.06] text-[#0E0E10] text-xs font-semibold hover:bg-[#2563EB] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              Entrar
            </button>
          )}

          <button
            type="button"
            onClick={() => setDiagnosticOpen(true)}
            aria-label={`Calibrar nível atual HSK ${profile.estimatedHSK.toFixed(1)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0E0E10] text-white text-xs font-semibold hover:bg-[#FF5A26] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <span>HSK {profile.estimatedHSK.toFixed(1)}</span>
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            aria-label="Compartilhar Progresso"
            className="p-2 rounded-full bg-[#F6F7F9] text-[#0E0E10]"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDiagnosticOpen(true)}
            className="px-3 py-1.5 rounded-full bg-[#0E0E10] text-white text-xs font-semibold tabular-nums whitespace-nowrap"
          >
            HSK {profile.estimatedHSK.toFixed(1)}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
            className="p-2 rounded-full border border-black/10 text-[#0E0E10] hover:bg-[#F6F7F9]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden overflow-hidden bg-white border-b border-black/[0.06]"
          >
            <div className="px-4 py-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {NAV_ITEMS.map((item) => {
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setRoute(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`px-4 py-2.5 rounded-2xl text-sm font-semibold text-left transition-colors ${
                        active
                          ? "bg-[#0E0E10] text-white"
                          : "bg-[#F6F7F9] text-[#0E0E10]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-black/[0.06] flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-medium text-[#6E6E77]">Modo Pinyin</span>
                <PinyinControl compact showToneToggle layoutId="mobile-pinyin-pill" />
              </div>
              <div className="pt-2 border-t border-black/[0.06] flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#6E6E77]">
                  {cloudUser ? `Nuvem: ${cloudUser.email}` : "Sincronização em Nuvem"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (cloudUser) {
                      void signOutCloud();
                    } else {
                      void signInCloud();
                    }
                    setMobileMenuOpen(false);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#0E0E10] text-white text-xs font-bold"
                >
                  {cloudUser ? "Sair da Nuvem" : "Entrar com Google"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
