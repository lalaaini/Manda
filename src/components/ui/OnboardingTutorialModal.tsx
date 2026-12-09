import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  PenTool,
  Sliders,
  Unlock,
  X,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { PinyinControl } from "./PinyinControl";
import { MandaIcon } from "./MandaLogo";

/**
 * 3-Step Welcome Onboarding Modal for new users of manda 漫màn达dá.
 */
export function OnboardingTutorialModal() {
  const {
    tutorialOpen,
    completeTutorial,
    profile,
    updateAppBlocker,
  } = useLearning();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (tutorialOpen) setStepIndex(0);
  }, [tutorialOpen]);

  const blocker = profile.appBlocker;
  const youtubeLocked =
    blocker.enabled && blocker.blockedPackages.includes("com.google.android.youtube");
  const geminiLocked =
    blocker.enabled && blocker.blockedPackages.includes("com.google.android.apps.bard");

  const togglePkg = (pkg: string) => {
    const exists = blocker.blockedPackages.includes(pkg);
    const next = exists
      ? blocker.blockedPackages.filter((p) => p !== pkg)
      : [...blocker.blockedPackages, pkg];
    updateAppBlocker({ enabled: true, blockedPackages: next });
  };

  const isLast = stepIndex === 2;

  return (
    <AnimatePresence>
      {tutorialOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-onboarding-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="w-full max-w-lg bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-[#ECECF0] dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <MandaIcon size={28} />
                <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
                  Boas-vindas · Passo {stepIndex + 1} de 3
                </span>
              </div>
              <button
                type="button"
                onClick={completeTutorial}
                aria-label="Fechar boas-vindas"
                className="p-1.5 rounded-full text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {stepIndex === 0 && (
                <div className="space-y-4">
                  <MandaIcon size={52} />
                  <div className="space-y-1.5">
                    <h2
                      id="welcome-onboarding-title"
                      className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]"
                    >
                      Oi! Esse é o manda{" "}
                      <span className="font-hanzi font-semibold opacity-85">
                        漫<span className="font-sans text-[0.7em] font-medium">màn</span>达
                        <span className="font-sans text-[0.7em] font-medium">dá</span>
                      </span>
                    </h2>
                    <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                      Seu espaço leve e sem distrações para estudar Mandarim do zero ao HSK 6.
                      Tudo começa zerado e evolui de verdade a cada lição concluída.
                    </p>
                  </div>

                  <div className="bg-[#F8F8FA] dark:bg-[#0E0E11] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] p-4 space-y-2.5">
                    {[
                      "Pratique caligrafia, 214 radicais, simulados HSK e conversas no AI Chat",
                      "Seu progresso fica salvo offline e sincroniza na nuvem quando quiser",
                      "Sua sequência de dias e nível sobem automaticamente a cada estudo",
                    ].map((line) => (
                      <div key={line} className="flex items-start gap-2.5 text-xs text-[#141418] dark:text-[#F5F5F7]">
                        <CheckCircle2 className="w-4 h-4 text-[#4CE0B3] shrink-0 mt-0.5" />
                        <span className="leading-snug font-medium">{line}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {stepIndex === 1 && (
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#4CE0B3]/18 text-[#0F6E56] dark:text-[#4CE0B3] flex items-center justify-center">
                    <PenTool className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h2
                      id="welcome-onboarding-title"
                      className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]"
                    >
                      Escreva no seu ritmo
                    </h2>
                    <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                      No Character Lab, pratique na grade Tian Zi Ge com caneta, dedo ou mouse.
                      A ordem oficial dos traços é validada em tempo real.
                    </p>
                  </div>

                  <div className="bg-[#F8F8FA] dark:bg-[#0E0E11] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] p-4 space-y-2.5">
                    {[
                      "Sensibilidade à pressão da caneta com variação natural do traço",
                      "Feedback visual e sonoro imediato em cada traço",
                      "Auto-avanço: completou o caractere, o próximo já entra na tela",
                    ].map((line) => (
                      <div key={line} className="flex items-start gap-2.5 text-xs text-[#141418] dark:text-[#F5F5F7]">
                        <CheckCircle2 className="w-4 h-4 text-[#5B7CFA] shrink-0 mt-0.5" />
                        <span className="leading-snug font-medium">{line}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {stepIndex === 2 && (
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#5B7CFA]/15 text-[#5B7CFA] flex items-center justify-center">
                    <Sliders className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h2
                      id="welcome-onboarding-title"
                      className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]"
                    >
                      Deixe com a sua cara
                    </h2>
                    <p className="text-sm text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                      Ajuste o Pinyin e o Modo Foco agora — você pode mudar tudo depois em Configurações.
                    </p>
                  </div>

                  {/* Interactive Pinyin setting */}
                  <div className="bg-[#F8F8FA] dark:bg-[#0E0E11] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                      Pinyin & Cores Tonais
                    </p>
                    <PinyinControl showToneToggle layoutId="onboarding-pinyin-pill" />
                  </div>

                  {/* Interactive Focus Mode setting */}
                  <div className="bg-[#F8F8FA] dark:bg-[#0E0E11] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                          Modo Foco (Trava de Apps)
                        </p>
                        <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                          Segura distrações até você bater a meta do dia
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={blocker.enabled}
                        onClick={() => updateAppBlocker({ enabled: !blocker.enabled })}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          blocker.enabled
                            ? "bg-[#4CE0B3] text-[#141418]"
                            : "bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.1] text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        {blocker.enabled ? "Ativado" : "Desativado"}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => togglePkg("com.google.android.youtube")}
                        className={`px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                          youtubeLocked
                            ? "bg-[#5B7CFA]/15 border-[#5B7CFA]/40 text-[#5B7CFA]"
                            : "bg-white dark:bg-[#16161B] border-[#ECECF0] dark:border-white/[0.08] text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        <span>YouTube</span>
                        {youtubeLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePkg("com.google.android.apps.bard")}
                        className={`px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                          geminiLocked
                            ? "bg-[#5B7CFA]/15 border-[#5B7CFA]/40 text-[#5B7CFA]"
                            : "bg-white dark:bg-[#16161B] border-[#ECECF0] dark:border-white/[0.08] text-[#6E6E77] dark:text-[#9898A2]"
                        }`}
                      >
                        <span>Gemini</span>
                        {geminiLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Footer Controls */}
              <div className="flex items-center justify-between pt-3 border-t border-[#ECECF0] dark:border-white/[0.08]">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setStepIndex(idx)}
                      aria-label={`Ir para etapa ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === stepIndex
                          ? "w-7 manda-aura-gradient"
                          : "w-2 bg-[#D1D5DB] dark:bg-white/20 hover:bg-[#9CA3AF]"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {stepIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Voltar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={completeTutorial}
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
                    >
                      Pular
                    </button>
                  )}

                  {isLast ? (
                    <button
                      type="button"
                      onClick={completeTutorial}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] hover:opacity-90 text-white dark:text-[#141418] text-xs font-bold transition-opacity cursor-pointer"
                    >
                      Bora estudar
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStepIndex((i) => Math.min(2, i + 1))}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] hover:opacity-90 text-white dark:text-[#141418] text-xs font-bold transition-opacity cursor-pointer"
                    >
                      Próximo
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
