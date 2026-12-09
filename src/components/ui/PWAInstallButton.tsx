import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Download,
  Share,
  Smartphone,
  Terminal,
  X,
} from "lucide-react";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import { MandaIcon } from "./MandaLogo";

interface PWAInstallButtonProps {
  variant?: "header" | "card";
  onOpenApkGuide?: () => void;
}

type GuideTab = "android" | "ios" | "apk";

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "header",
  onOpenApkGuide,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>(
    isIOS ? "ios" : "android"
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setActiveTab(isIOS ? "ios" : "android");
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <>
      {variant === "header" ? (
        <button
          type="button"
          data-testid="pwa-install-header-btn"
          onClick={() => void handlePrimaryClick()}
          title="Instalar manda como app"
          className="h-9 px-3.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#5B7CFA]" />
          <span className="hidden sm:inline">Instalar</span>
        </button>
      ) : (
        <button
          type="button"
          data-testid="pwa-install-card-btn"
          onClick={() => void handlePrimaryClick()}
          className="w-full py-2.5 px-4 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-bold hover:opacity-90 inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {isInstallable
            ? "Instalar agora (1 clique)"
            : isIOS
              ? "Instalar no iPhone / iPad"
              : "Instalar no celular ou computador"}
        </button>
      )}

      {guideOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-modal-title"
            data-testid="pwa-install-modal"
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
            onClick={() => setGuideOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#16161B] rounded-[24px] border border-[#ECECF0] dark:border-white/[0.08] shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MandaIcon size={42} />
                  <div>
                    <h3
                      id="pwa-install-modal-title"
                      className="font-display text-base font-extrabold text-[#141418] dark:text-[#F5F5F7]"
                    >
                      Instalar manda 漫màn达dá
                    </h3>
                    <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                      Funciona em tela cheia e offline no seu celular
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Fechar guia de instalação"
                  className="w-8 h-8 rounded-full bg-[#F8F8FA] dark:bg-[#1F1F26] text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Platform Tabs */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-[#F3F4F6] dark:bg-white/[0.06]">
                  {(
                    [
                      { id: "android", label: "Android" },
                      { id: "ios", label: "iPhone / iPad" },
                      { id: "apk", label: "App Nativo" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`py-2 px-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === tab.id
                          ? "bg-white dark:bg-[#272730] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                          : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === "android" && (
                  <div className="space-y-3 text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                    <div className="p-3.5 rounded-[18px] bg-[#5B7CFA]/10 border border-[#5B7CFA]/25 text-[#141418] dark:text-[#F5F5F7] flex items-start gap-2.5">
                      <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-[#5B7CFA]" />
                      <p>
                        Instale direto pelo <strong>Chrome no Android</strong> — abre em tela
                        cheia e salva suas lições para estudar offline.
                      </p>
                    </div>
                    <ol className="space-y-2 list-decimal list-inside text-[#141418] dark:text-[#F5F5F7]">
                      <li>
                        Abra o manda no <strong>Google Chrome</strong> do celular.
                      </li>
                      <li>
                        Toque no menu <strong>⋮</strong> no canto superior direito.
                      </li>
                      <li>
                        Escolha <strong>“Instalar aplicativo”</strong> ou{" "}
                        <strong>“Adicionar à tela inicial”</strong>.
                      </li>
                    </ol>
                  </div>
                )}

                {activeTab === "ios" && (
                  <div className="space-y-3 text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                    <div className="p-3.5 rounded-[18px] bg-[#5B7CFA]/10 border border-[#5B7CFA]/25 text-[#141418] dark:text-[#F5F5F7] flex items-start gap-2.5">
                      <Share className="w-4 h-4 shrink-0 mt-0.5 text-[#5B7CFA]" />
                      <p>
                        No iPhone ou iPad, use o <strong>Safari</strong> para adicionar o
                        manda à tela de início.
                      </p>
                    </div>
                    <ol className="space-y-2 list-decimal list-inside text-[#141418] dark:text-[#F5F5F7]">
                      <li>
                        Abra o manda no navegador <strong>Safari</strong>.
                      </li>
                      <li>
                        Toque no ícone <strong>Compartilhar</strong> (quadrado com seta para cima).
                      </li>
                      <li>
                        Role e toque em <strong>“Adicionar à Tela de Início”</strong>.
                      </li>
                    </ol>
                  </div>
                )}

                {activeTab === "apk" && (
                  <div className="space-y-3 text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                    <div className="p-3.5 rounded-[18px] bg-[#4CE0B3]/14 border border-[#4CE0B3]/30 text-[#141418] dark:text-[#F5F5F7] flex items-start gap-2.5">
                      <Terminal className="w-4 h-4 shrink-0 mt-0.5 text-[#0F6E56] dark:text-[#4CE0B3]" />
                      <p>
                        A versão nativa para Android com Modo Foco já está preparada no projeto
                        e pronta para compilar.
                      </p>
                    </div>
                    <p className="text-[#141418] dark:text-[#F5F5F7]">
                      Acesse <strong>Configurações</strong> para ajustar o servidor de IA e ver
                      os comandos de compilação.
                    </p>
                    {onOpenApkGuide && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuideOpen(false);
                          onOpenApkGuide();
                        }}
                        className="w-full py-2.5 px-4 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        Abrir Configurações
                      </button>
                    )}
                  </div>
                )}

                {/* Copy URL & Close Footer */}
                <div className="pt-2 border-t border-[#ECECF0] dark:border-white/[0.08] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="flex-1 py-2.5 px-3 rounded-full bg-[#F8F8FA] dark:bg-[#1F1F26] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#4CE0B3]" />
                        Link copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(false)}
                    className="py-2.5 px-5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
