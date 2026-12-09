import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Cloud,
  CloudOff,
  Compass,
  Flame,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Settings,
  Share2,
  Sun,
  User,
  X,
} from "lucide-react";
import { AppRoute } from "../../types";
import { useLearning } from "../../context/LearningContext";
import { useTheme } from "../../context/ThemeContext";
import { MandaIcon, MandaWordmark } from "../ui/MandaLogo";
import { PinyinControl } from "../ui/PinyinControl";
import { HelpTooltip } from "../ui/HelpTooltip";
import { PWAInstallButton } from "../ui/PWAInstallButton";

interface NavItem {
  id: AppRoute;
  label: string;
}

const TOP_NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Seu espaço" },
  { id: "exam", label: "Estudo" },
  { id: "hanzi", label: "Character Lab" },
  { id: "radicals", label: "Radical Lab" },
  { id: "tutor", label: "AI Chat" },
  { id: "stats", label: "Estatísticas" },
];

interface AppLayoutProps {
  children: React.ReactNode;
}

/**
 * Sticky translucent glass top header for manda 漫màn达dá:
 * - Left: Aura squircle icon + manda 漫màn达dá wordmark (compact "manda" on mobile)
 * - Center: Pill-segmented navigation links matching the UI Kit
 * - Right: Streak pill, Light/Dark theme toggle, Install button, Settings & Profile
 */
export function AppLayout({ children }: AppLayoutProps) {
  const {
    route,
    setRoute,
    profile,
    setDiagnosticOpen,
    setShareModalOpen,
    setTutorialOpen,
    cloudUser,
    signInCloud,
    signOutCloud,
  } = useLearning();

  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNavigate = (target: AppRoute) => {
    setRoute(target);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const streakLabel =
    profile.streakDays === 1
      ? "1 dia seguido"
      : `${profile.streakDays} dias seguidos`;

  return (
    <div className="min-h-screen bg-[#F8F8FA] dark:bg-[#0E0E11] text-[#141418] dark:text-[#F5F5F7] flex flex-col transition-colors duration-200">
      {/* ==================== STICKY TRANSLUCENT TOP HEADER ==================== */}
      <header className="sticky top-0 z-40 h-16 bg-white/82 dark:bg-[#0E0E11]/82 backdrop-blur-[20px] border-b border-[#ECECF0] dark:border-white/[0.08]">
        <div className="max-w-[1280px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* LEFT ZONE: Aura Squircle Logo + manda 漫màn达dá */}
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="inline-flex items-center gap-2.5 text-[#141418] dark:text-[#F5F5F7] whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <MandaIcon
              size={34}
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <MandaWordmark compactOnMobile />
          </button>

          {/* CENTER ZONE: Pill Segmented Navigation (Desktop) */}
          <nav
            aria-label="Navegação principal"
            className="hidden xl:flex items-center gap-1 p-1 rounded-full bg-[#F3F4F6]/90 dark:bg-white/[0.06] border border-[#ECECF0]/80 dark:border-white/[0.06]"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] shadow-[0_2px_8px_rgba(20,20,24,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
                      : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Compact Desktop Nav (lg to xl) */}
          <nav
            aria-label="Navegação principal compacta"
            className="hidden lg:flex xl:hidden items-center gap-0.5 p-1 rounded-full bg-[#F3F4F6]/90 dark:bg-white/[0.06] border border-[#ECECF0]/80 dark:border-white/[0.06]"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white dark:bg-[#1F1F26] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                      : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* RIGHT ZONE: Streak indicator, Theme Toggle, Install, Settings, Profile, Mobile Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            {profile.streakDays > 0 && (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                title="Compartilhar sua sequência"
                className="hidden 2xl:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#4CE0B3]/16 dark:bg-[#4CE0B3]/15 text-[#0F6E56] dark:text-[#4CE0B3] text-xs font-bold whitespace-nowrap shrink-0 hover:bg-[#4CE0B3]/25 transition-colors cursor-pointer tabular-nums"
              >
                <Flame className="w-3.5 h-3.5 fill-current" />
                {streakLabel}
              </button>
            )}

            {/* Discreet Light / Dark Theme Toggle */}
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={isDark ? "Ativar modo claro" : "Ativar modo noturno"}
              title={isDark ? "Modo claro" : "Modo noturno"}
              className="w-9 h-9 rounded-full border border-[#ECECF0] dark:border-white/[0.08] bg-white dark:bg-[#16161B] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F26] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <PWAInstallButton
              variant="header"
              onOpenApkGuide={() => handleNavigate("settings")}
            />

            {/* Settings Icon Button */}
            <button
              type="button"
              onClick={() => handleNavigate("settings")}
              aria-label="Configurações"
              aria-current={route === "settings" ? "page" : undefined}
              title="Configurações"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                route === "settings"
                  ? "bg-[#141418] dark:bg-[#F5F5F7] border-[#141418] dark:border-[#F5F5F7] text-white dark:text-[#141418]"
                  : "bg-white dark:bg-[#16161B] border-[#ECECF0] dark:border-white/[0.08] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F26]"
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Profile Popover Trigger */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label="Perfil e preferências rápidas"
                aria-expanded={profileMenuOpen}
                className={`h-9 px-3 rounded-full border flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                  profileMenuOpen
                    ? "bg-[#141418] dark:bg-[#F5F5F7] border-[#141418] dark:border-[#F5F5F7] text-white dark:text-[#141418]"
                    : "bg-white dark:bg-[#16161B] border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F26]"
                }`}
              >
                {cloudUser?.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt={cloudUser.displayName || "Perfil"}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 opacity-75" />
                )}
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {cloudUser
                    ? cloudUser.displayName?.split(" ")[0] || "Conta"
                    : "Perfil"}
                </span>
              </button>

              {/* Profile Dropdown Menu */}
              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#16161B] rounded-[22px] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_14px_40px_rgba(20,20,24,0.12)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.5)] p-4 space-y-3.5 z-50"
                  >
                    {/* User & Level Summary */}
                    <div className="pb-3 border-b border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7] truncate">
                          {cloudUser
                            ? cloudUser.displayName || cloudUser.email
                            : "Conta local"}
                        </p>
                        <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] tabular-nums">
                          HSK {Math.floor(profile.estimatedHSK)} · {streakLabel}
                        </p>
                      </div>
                      {cloudUser && (
                        <span className="px-2 py-0.5 rounded-full bg-[#4CE0B3]/18 text-[#0F6E56] dark:text-[#4CE0B3] text-[10px] font-bold shrink-0">
                          Salvo na nuvem
                        </span>
                      )}
                    </div>

                    {/* Quick Pinyin Selector */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-bold text-[#6E6E77] dark:text-[#9898A2]">
                          Pinyin Inteligente
                        </span>
                        <HelpTooltip
                          title="Modo de Pinyin"
                          content="Tudo: mostra Pinyin sempre. Novas: oculta Pinyin nas palavras que você já dominou. Ocultar: esconde tudo (toque para espiar)."
                          side="left"
                        />
                      </div>
                      <PinyinControl compact layoutId="profile-pinyin-pill" />
                    </div>

                    {/* Quick Actions */}
                    <div className="space-y-1 pt-1 border-t border-[#ECECF0] dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setShareModalOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-full text-left text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#5B7CFA]" />
                        Compartilhar Story
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setDiagnosticOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-full text-left text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#5B7CFA]" />
                        Calibrar nível HSK
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setTutorialOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-full text-left text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-[#6E6E77] dark:text-[#9898A2]" />
                        Guia rápido
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavigate("settings")}
                        className="w-full px-3 py-2 rounded-full text-left text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#6E6E77] dark:text-[#9898A2]" />
                        Configurações & Modo Foco
                      </button>
                    </div>

                    {/* Cloud Sync Auth Action */}
                    <div className="pt-2 border-t border-[#ECECF0] dark:border-white/[0.08]">
                      {cloudUser ? (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            void signOutCloud();
                          }}
                          className="w-full px-3 py-2 rounded-full text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sair da conta Google
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            void signInCloud();
                          }}
                          className="w-full px-3.5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] hover:opacity-90 text-white dark:text-[#141418] text-xs font-bold flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                        >
                          <Cloud className="w-3.5 h-3.5" />
                          Entrar com Google
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Discreet Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu de navegação"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-9 h-9 rounded-full border border-[#ECECF0] dark:border-white/[0.08] bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F26] flex items-center justify-center transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* ==================== MOBILE HAMBURGER MENU DRAWER ==================== */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="lg:hidden overflow-hidden bg-white dark:bg-[#16161B] border-b border-[#ECECF0] dark:border-white/[0.08] shadow-lg"
            >
              <nav
                aria-label="Menu mobile"
                className="px-4 py-3 space-y-1"
              >
                {TOP_NAV_ITEMS.map((item) => {
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                          : "text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleNavigate("settings")}
                  aria-current={route === "settings" ? "page" : undefined}
                  className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                    route === "settings"
                      ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418]"
                      : "text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06]"
                  }`}
                >
                  Configurações
                </button>

                <div className="pt-3 mt-2 border-t border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between gap-2 px-1 pb-1">
                  <PinyinControl compact layoutId="mobile-pinyin-pill" />
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (cloudUser) handleNavigate("settings");
                      else void signInCloud();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#4CE0B3]/18 text-[#0F6E56] dark:text-[#4CE0B3] text-xs font-bold cursor-pointer"
                  >
                    {cloudUser ? (
                      <Cloud className="w-3.5 h-3.5" />
                    ) : (
                      <CloudOff className="w-3.5 h-3.5" />
                    )}
                    {cloudUser ? "Salvo na nuvem" : "Entrar"}
                  </button>
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ==================== MAIN CONTENT WORKSPACE ==================== */}
      <main className="flex-1 pb-14">{children}</main>
    </div>
  );
}
