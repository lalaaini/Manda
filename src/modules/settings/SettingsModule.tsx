import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Terminal,
  Trash2,
  Unlock,
  Volume2,
  X,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import {
  AppBlockerPermissionStatus,
  checkAppBlockerPermissions,
  DEFAULT_BLOCKABLE_APPS,
  isAndroidNativeRuntime,
  requestAccessibilityAccess,
  requestUsageAccess,
} from "../../native/appBlockerPlugin";
import { SpeechRate } from "../../services/speechService";
import { HelpTooltip } from "../../components/ui/HelpTooltip";
import { PinyinControl } from "../../components/ui/PinyinControl";
import { PWAInstallButton } from "../../components/ui/PWAInstallButton";
import {
  DEFAULT_NATIVE_API_BASE_URL,
  getStoredApiBaseUrl,
  normalizeApiBaseUrl,
  setStoredApiBaseUrl,
} from "../../services/apiConfig";
import { isValidAndroidPackageName } from "../../services/securityValidators";

const CAPACITOR_COMMANDS = `# Requer Node 24+, Java 21 e Android SDK (ou use GitHub Actions: .github/workflows/build-android-apk.yml)
npm install
npm run android:prepare
cd android && ./gradlew assembleDebug
# APK pronto em: android/app/build/outputs/apk/debug/app-debug.apk`;

export function SettingsModule() {
  const {
    profile,
    updateAppBlocker,
    isDailyGoalMet,
    speechRate,
    setSpeechRate,
    setDiagnosticOpen,
    cloudUser,
    cloudSyncStatus,
    lastSyncedAt,
    signInCloud,
    signOutCloud,
    syncCloudNow,
    resetProgress,
    showToast,
  } = useLearning();

  const blocker = profile.appBlocker;
  const isNative = isAndroidNativeRuntime();

  const [permStatus, setPermStatus] = useState<AppBlockerPermissionStatus>({
    usageAccessGranted: blocker.usagePermissionGranted,
    accessibilityEnabled: blocker.accessibilityPermissionGranted,
    isNativeAndroid: isNative,
  });
  const [checkingPerms, setCheckingPerms] = useState(false);
  const [customPkg, setCustomPkg] = useState("");
  const [showOverlayPreview, setShowOverlayPreview] = useState(false);
  const [showApkGuide, setShowApkGuide] = useState(true);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [apiBaseInput, setApiBaseInput] = useState<string>(() => getStoredApiBaseUrl());

  const handleSaveApiBaseUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = apiBaseInput.trim();
    if (!raw) {
      setStoredApiBaseUrl("");
      showToast(
        "Servidor padrão restaurado",
        "O app usará o servidor padrão do manda 漫màn达dá.",
        "cobalt"
      );
      return;
    }
    const normalized = normalizeApiBaseUrl(raw);
    if (!normalized) {
      showToast(
        "URL não permitida",
        "Por segurança, informe um servidor HTTPS válido (ex: https://seu-servidor.run.app).",
        "coral"
      );
      return;
    }
    setStoredApiBaseUrl(normalized);
    setApiBaseInput(normalized);
    showToast("Servidor da IA salvo", normalized, "mint");
  };

  // Double-confirmation Progress Reset Modal state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetConfirmChecked, setResetConfirmChecked] = useState(false);

  const isResetUnlocked =
    resetConfirmText.trim().toUpperCase() === "RESETAR" && resetConfirmChecked;

  const handleOpenResetModal = () => {
    setResetConfirmText("");
    setResetConfirmChecked(false);
    setResetModalOpen(true);
  };

  const handleConfirmReset = () => {
    if (!isResetUnlocked) return;
    resetProgress();
    setResetModalOpen(false);
    setResetConfirmText("");
    setResetConfirmChecked(false);
  };

  const youtubeLocked =
    blocker.enabled && blocker.blockedPackages.includes("com.google.android.youtube");
  const geminiLocked =
    blocker.enabled && blocker.blockedPackages.includes("com.google.android.apps.bard");

  useEffect(() => {
    void checkAppBlockerPermissions().then((status) => {
      setPermStatus(status);
      if (status.isNativeAndroid) {
        updateAppBlocker({
          usagePermissionGranted: status.usageAccessGranted,
          accessibilityPermissionGranted: status.accessibilityEnabled,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefreshPermissions = async () => {
    setCheckingPerms(true);
    try {
      const status = await checkAppBlockerPermissions();
      setPermStatus(status);
      updateAppBlocker({
        usagePermissionGranted: status.usageAccessGranted,
        accessibilityPermissionGranted: status.accessibilityEnabled,
      });
      if (!status.isNativeAndroid) {
        showToast(
          "Prévia Web ativa",
          "No Android (APK Capacitor), este botão valida em tempo real Usage Access e Acessibilidade.",
          "cobalt"
        );
      } else if (status.usageAccessGranted && status.accessibilityEnabled) {
        showToast(
          "Permissões Android ativas!",
          "O serviço nativo de bloqueio está pronto.",
          "mint"
        );
      } else {
        showToast(
          "Permissões pendentes",
          "Conceda Acesso ao Uso e Acessibilidade nas configurações do Android.",
          "coral"
        );
      }
    } finally {
      setCheckingPerms(false);
    }
  };

  const handleOpenUsageAccess = async () => {
    const opened = await requestUsageAccess();
    if (!opened) {
      showToast(
        "Acesso ao Uso (Android APK)",
        "No APK instalado no celular, este botão abre diretamente Configurações → Acesso ao Uso.",
        "cobalt"
      );
    }
  };

  const handleOpenAccessibility = async () => {
    const opened = await requestAccessibilityAccess();
    if (!opened) {
      showToast(
        "Acessibilidade (Android APK)",
        "No APK instalado no celular, este botão abre Configurações → Acessibilidade → manda 漫màn达dá Modo Foco.",
        "cobalt"
      );
    }
  };

  const togglePackage = (pkg: string) => {
    const exists = blocker.blockedPackages.includes(pkg);
    const next = exists
      ? blocker.blockedPackages.filter((p) => p !== pkg)
      : [...blocker.blockedPackages, pkg];
    updateAppBlocker({ blockedPackages: next });
  };

  const handleAddCustomPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customPkg.trim().toLowerCase();
    if (!isValidAndroidPackageName(clean) || clean === "com.hanziflow.app") {
      showToast(
        "Nome de pacote inválido",
        "Use um identificador Android válido, ex: com.netflix.mediaclient",
        "coral"
      );
      return;
    }
    if (blocker.blockedPackages.length >= 20) {
      showToast(
        "Limite atingido",
        "Você pode monitorar até 20 aplicativos simultaneamente.",
        "coral"
      );
      return;
    }
    if (!blocker.blockedPackages.includes(clean)) {
      updateAppBlocker({ blockedPackages: [...blocker.blockedPackages, clean] });
    }
    setCustomPkg("");
    showToast("App adicionado à trava", clean, "mint");
  };

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_COMMANDS);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      showToast("Copie manualmente", "Selecione os comandos abaixo.", "cobalt");
    }
  };

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            Configurações & Trava de Apps
          </h1>
          <p className="text-xs sm:text-sm text-[#6E6E77] dark:text-[#9898A2] mt-1">
            Gerencie o bloqueador nativo do Android (Capacitor), preferências de estudo e sincronização.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
            isNative
              ? "bg-[#4CE0B3]/15 text-[#0F766E] dark:text-[#4CE0B3] border-[#4CE0B3]/35"
              : "bg-white dark:bg-[#16161B] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08]"
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          {isNative ? "Android Nativo (APK)" : "PWA Instalável · Projeto Android Pronto"}
        </span>
      </div>

      {/* ==================== SECTION 0: INSTALAR APP & GERAR APK ANDROID ==================== */}
      <section
        data-testid="mobile-app-apk-hub"
        className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                Instalar no Celular (App / APK Android)
              </h2>
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                Instale instantaneamente como app web ou gere o arquivo .apk nativo com Capacitor + Kotlin.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: Instant PWA */}
          <div className="rounded-[20px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                  1. App Instantâneo (PWA)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#4CE0B3]/18 text-[#0F766E] dark:text-[#4CE0B3] text-[11px] font-bold">
                  Pronto agora
                </span>
              </div>
              <p className="text-xs text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed">
                Instale direto no Android ou iPhone sem baixar nada de loja e sem computador.
                Abre em tela cheia, tem ícone na tela inicial e funciona offline neste aparelho.
              </p>
            </div>
            <PWAInstallButton variant="card" />
          </div>

          {/* Option 2: Native Android APK */}
          <div className="rounded-[20px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                  2. APK Nativo Android (.apk)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] text-[11px] font-bold">
                  Capacitor + Kotlin
                </span>
              </div>
              <p className="text-xs text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed">
                O projeto Capacitor + plugin Kotlin de Trava de Apps e o workflow automático do{" "}
                <strong className="text-[#141418] dark:text-[#F5F5F7]">GitHub Actions</strong> (
                <code className="font-mono text-[#141418] dark:text-[#F5F5F7]">build-android-apk.yml</code>) já estão
                prontos no repositório para gerar o{" "}
                <strong className="text-[#141418] dark:text-[#F5F5F7]">app-debug.apk</strong> sem precisar instalar Android Studio.
              </p>
            </div>

            <form onSubmit={handleSaveApiBaseUrl} className="space-y-2">
              <label
                htmlFor="apk-api-base-url"
                className="block text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2]"
              >
                URL do servidor da IA (usada dentro do APK)
              </label>
              <div className="flex gap-2">
                <input
                  id="apk-api-base-url"
                  data-testid="apk-api-base-input"
                  type="url"
                  value={apiBaseInput}
                  onChange={(e) => setApiBaseInput(e.target.value)}
                  placeholder={DEFAULT_NATIVE_API_BASE_URL}
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#9898A2] focus:border-[#5B7CFA] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 1: TRAVA DE APPS (ANDROID APP BLOCKER) ==================== */}
      <section className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                  Trava de Apps (Modo Foco Android)
                </h2>
                <HelpTooltip
                  title="Como funciona a Trava de Apps?"
                  content="No APK Android, o manda 漫màn达dá usa as permissões de Acesso ao Uso e Acessibilidade para interceptar apps de distração (como YouTube e Gemini) até você concluir sua meta diária de Mandarim."
                  side="bottom"
                />
              </div>
              <p className="text-xs text-[#6E6E77] dark:text-[#9898A2]">
                Meta de hoje: {blocker.dailyGoalCompleted}/{blocker.dailyGoalTarget}{" "}
                {blocker.dailyGoalType === "exam" ? "simulado HSK" : "lições/revisões"} ·{" "}
                <strong className={isDailyGoalMet ? "text-[#10B981] dark:text-[#4CE0B3]" : "text-[#5B7CFA]"}>
                  {isDailyGoalMet ? "Apps liberados hoje" : "Trava aguardando meta"}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={blocker.enabled}
            onClick={() => updateAppBlocker({ enabled: !blocker.enabled })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              blocker.enabled
                ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7] hover:opacity-90"
                : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
            }`}
          >
            {blocker.enabled ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                Trava Geral: Ativada
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                Trava Geral: Desativada
              </>
            )}
          </button>
        </div>

        {/* Live Visual Status Cards: YouTube & Gemini */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div
            className={`rounded-[20px] p-4 border flex items-center justify-between gap-3 transition-colors ${
              youtubeLocked
                ? "bg-[#4CE0B3]/10 border-[#4CE0B3]/35"
                : "bg-[#F8F8FA] dark:bg-[#1E1E24] border-[#ECECF0] dark:border-white/[0.08]"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  youtubeLocked ? "bg-[#4CE0B3]" : "bg-[#D8D8E0] dark:bg-[#3A3A48]"
                }`}
              />
              <div>
                <p className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                  Trava do YouTube:{" "}
                  <span
                    className={
                      youtubeLocked
                        ? "text-[#0F766E] dark:text-[#4CE0B3]"
                        : "text-[#6E6E77] dark:text-[#9898A2]"
                    }
                  >
                    {youtubeLocked ? "Ativada" : "Desativada"}
                  </span>
                </p>
                <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] font-mono">
                  com.google.android.youtube
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!blocker.enabled) updateAppBlocker({ enabled: true });
                togglePackage("com.google.android.youtube");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                youtubeLocked
                  ? "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#DC2626] hover:text-[#DC2626]"
                  : "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7] hover:opacity-90"
              }`}
            >
              {youtubeLocked ? "Desativar" : "Ativar"}
            </button>
          </div>

          <div
            className={`rounded-[20px] p-4 border flex items-center justify-between gap-3 transition-colors ${
              geminiLocked
                ? "bg-[#4CE0B3]/10 border-[#4CE0B3]/35"
                : "bg-[#F8F8FA] dark:bg-[#1E1E24] border-[#ECECF0] dark:border-white/[0.08]"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  geminiLocked ? "bg-[#4CE0B3]" : "bg-[#D8D8E0] dark:bg-[#3A3A48]"
                }`}
              />
              <div>
                <p className="text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                  Trava do Gemini:{" "}
                  <span
                    className={
                      geminiLocked
                        ? "text-[#0F766E] dark:text-[#4CE0B3]"
                        : "text-[#6E6E77] dark:text-[#9898A2]"
                    }
                  >
                    {geminiLocked ? "Ativada" : "Desativada"}
                  </span>
                </p>
                <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] font-mono">
                  com.google.android.apps.bard
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!blocker.enabled) updateAppBlocker({ enabled: true });
                togglePackage("com.google.android.apps.bard");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                geminiLocked
                  ? "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#DC2626] hover:text-[#DC2626]"
                  : "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7] hover:opacity-90"
              }`}
            >
              {geminiLocked ? "Desativar" : "Ativar"}
            </button>
          </div>
        </div>

        {/* Native Android Permissions + Step-by-Step Instructions */}
        <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B7CFA]" />
              <h3 className="font-display text-sm sm:text-base font-bold text-[#141418] dark:text-[#F5F5F7]">
                Permissões Nativas do Android
              </h3>
              <HelpTooltip
                title="Por que o Android exige 2 permissões?"
                content="1) Acesso ao Uso detecta qual app está em primeiro plano. 2) Acessibilidade exibe a tela de bloqueio automaticamente quando você abre um app restrito antes da meta."
                side="top"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOverlayPreview(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#E5E5EA] text-xs font-semibold hover:border-[#5B7CFA] hover:text-[#5B7CFA] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Simular tela de bloqueio
              </button>
              <button
                type="button"
                disabled={checkingPerms}
                onClick={() => void handleRefreshPermissions()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingPerms ? "animate-spin" : ""}`} />
                Verificar Permissões
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-[18px] bg-white dark:bg-[#16161B] p-4 border border-[#ECECF0] dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                    1. Acesso ao Uso (Usage Access)
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      permStatus.usageAccessGranted
                        ? "bg-[#4CE0B3]/18 text-[#0F766E] dark:text-[#4CE0B3]"
                        : "bg-[#5B7CFA]/12 text-[#5B7CFA]"
                    }`}
                  >
                    {permStatus.usageAccessGranted ? "Concedida" : "Pendente"}
                  </span>
                </div>
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                  Abre <strong className="text-[#141418] dark:text-[#F5F5F7]">Configurações → Acesso ao Uso</strong>.
                  Selecione <strong className="text-[#141418] dark:text-[#F5F5F7]">manda 漫màn达dá</strong> na lista e ative{" "}
                  <em>“Permitir acesso ao uso”</em>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleOpenUsageAccess()}
                className="w-full py-2.5 px-4 rounded-full bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/18 border border-[#5B7CFA]/30 text-[#5B7CFA] text-xs font-semibold hover:bg-[#5B7CFA] hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir Acesso ao Uso no Android
              </button>
            </div>

            <div className="rounded-[18px] bg-white dark:bg-[#16161B] p-4 border border-[#ECECF0] dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                    2. Serviço de Acessibilidade
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      permStatus.accessibilityEnabled
                        ? "bg-[#4CE0B3]/18 text-[#0F766E] dark:text-[#4CE0B3]"
                        : "bg-[#5B7CFA]/12 text-[#5B7CFA]"
                    }`}
                  >
                    {permStatus.accessibilityEnabled ? "Ativado" : "Pendente"}
                  </span>
                </div>
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                  Abre <strong className="text-[#141418] dark:text-[#F5F5F7]">Configurações → Acessibilidade → Apps instalados</strong>.
                  Toque em <strong className="text-[#141418] dark:text-[#F5F5F7]">manda 漫màn达dá Modo Foco</strong> e ative o serviço.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleOpenAccessibility()}
                className="w-full py-2.5 px-4 rounded-full bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/18 border border-[#5B7CFA]/30 text-[#5B7CFA] text-xs font-semibold hover:bg-[#5B7CFA] hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir Acessibilidade no Android
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] text-[#141418] dark:text-[#E5E5EA]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#4CE0B3]" />
              Passo 1: Ative Acesso ao Uso
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#4CE0B3]" />
              Passo 2: Ative Acessibilidade
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#4CE0B3]" />
              Passo 3: Conclua a meta diária para liberar os apps
            </span>
          </div>
        </div>

        {/* Daily Goal + All Monitored Apps Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E6E77] dark:text-[#9898A2]">
              Meta Diária para Desbloqueio
            </h3>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  updateAppBlocker({ dailyGoalType: "exam", dailyGoalTarget: 1 })
                }
                className={`w-full p-3.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                  blocker.dailyGoalType === "exam"
                    ? "bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/16 text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA]"
                    : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                }`}
              >
                <p className="text-xs font-bold">1 Simulado HSK por dia</p>
                <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                  Desbloqueia todos os apps ao concluir um simulado completo ou rápido.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateAppBlocker({ dailyGoalType: "lessons", dailyGoalTarget: 3 })
                }
                className={`w-full p-3.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                  blocker.dailyGoalType === "lessons"
                    ? "bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/16 text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA]"
                    : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                }`}
              >
                <p className="text-xs font-bold">3 Lições / Revisões por dia</p>
                <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2] mt-0.5">
                  Qualquer combinação de Caligrafia, Radical Lab ou AI Chat conta para a meta.
                </p>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E6E77] dark:text-[#9898A2]">
              Apps Monitorados ({blocker.blockedPackages.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEFAULT_BLOCKABLE_APPS.map((app) => {
                const selected = blocker.blockedPackages.includes(app.packageName);
                return (
                  <button
                    key={app.packageName}
                    type="button"
                    onClick={() => togglePackage(app.packageName)}
                    className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#5B7CFA]/10 dark:bg-[#5B7CFA]/16 text-[#141418] dark:text-[#F5F5F7] border-[#5B7CFA]"
                        : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{app.label}</p>
                      <p className="text-[10px] text-[#6E6E77] dark:text-[#9898A2] truncate">
                        {app.category}
                      </p>
                    </div>
                    {selected ? (
                      <Lock className="w-3.5 h-3.5 text-[#5B7CFA] shrink-0" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-[#9898A2] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddCustomPackage} className="flex gap-2 pt-1">
              <input
                type="text"
                value={customPkg}
                onChange={(e) => setCustomPkg(e.target.value)}
                placeholder="Adicionar pacote Android (ex: com.netflix.mediaclient)"
                aria-label="Adicionar nome de pacote Android"
                className="flex-1 px-3.5 py-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-xs text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#6E6E77] dark:placeholder:text-[#9898A2] focus:border-[#5B7CFA] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            </form>

            {blocker.blockedPackages.filter(
              (pkg) => !DEFAULT_BLOCKABLE_APPS.some((a) => a.packageName === pkg)
            ).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {blocker.blockedPackages
                  .filter(
                    (pkg) => !DEFAULT_BLOCKABLE_APPS.some((a) => a.packageName === pkg)
                  )
                  .map((pkg) => (
                    <span
                      key={pkg}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[11px] font-mono text-[#141418] dark:text-[#E5E5EA]"
                    >
                      {pkg}
                      <button
                        type="button"
                        onClick={() => togglePackage(pkg)}
                        aria-label={`Remover ${pkg}`}
                        className="text-[#6E6E77] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Capacitor APK Build Guide */}
        <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowApkGuide((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:bg-[#F2F2F5] dark:hover:bg-[#262630] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#5B7CFA]" />
              Guia de Empacotamento APK Android (Capacitor + Kotlin)
            </span>
            {showApkGuide ? (
              <ChevronUp className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#6E6E77] dark:text-[#9898A2]" />
            )}
          </button>

          <AnimatePresence>
            {showApkGuide && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-t border-[#ECECF0] dark:border-white/[0.08]"
              >
                <div className="p-5 space-y-3 text-xs text-[#6E6E77] dark:text-[#9898A2]">
                  <p>
                    Os módulos nativos Kotlin já estão gerados no repositório em{" "}
                    <code className="font-mono text-[#141418] dark:text-[#F5F5F7]">
                      android-native/AppBlockerPlugin.kt
                    </code>
                    ,{" "}
                    <code className="font-mono text-[#141418] dark:text-[#F5F5F7]">
                      android-native/HanziFocusAccessibilityService.kt
                    </code>{" "}
                    e{" "}
                    <code className="font-mono text-[#141418] dark:text-[#F5F5F7]">
                      android-native/CAPACITOR_SETUP.md
                    </code>
                    .
                  </p>
                  <div className="relative bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] rounded-2xl p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => void handleCopyCommands()}
                      className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F2F2F5] dark:bg-[#1E1E24] hover:bg-[#ECECF0] dark:hover:bg-[#2A2A34] text-[10px] font-sans font-semibold text-[#141418] dark:text-[#F5F5F7] cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="w-3 h-3 text-[#10B981] dark:text-[#4CE0B3]" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copiar
                        </>
                      )}
                    </button>
                    <pre>{CAPACITOR_COMMANDS}</pre>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* ==================== SECTION 2: STUDY PREFERENCES & CLOUD SYNC ==================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7]">
              Preferências de Estudo & Áudio
            </h2>
            <HelpTooltip
              title="Pinyin Inteligente & Velocidade"
              content="Ajuste quando o Pinyin aparece sobre os Hanzi e a velocidade da pronúncia nativa em mandarim. Tudo fica salvo automaticamente neste aparelho."
              side="left"
            />
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
              Exibição de Pinyin & Cores Tonais
            </p>
            <PinyinControl showToneToggle layoutId="settings-pinyin-pill" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2]">
              <Volume2 className="w-3.5 h-3.5" />
              Velocidade do Áudio Mandarim (zh-CN)
            </div>
            <div className="flex items-center gap-2">
              {([0.75, 1, 1.15] as SpeechRate[]).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSpeechRate(rate)}
                  className={`flex-1 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    speechRate === rate
                      ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-[#141418] dark:border-[#F5F5F7]"
                      : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#E5E5EA] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECECF0] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7]">
                Nível atual: HSK {profile.estimatedHSK.toFixed(1)}
              </p>
              <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                Ajuste manualmente ou refaça o diagnóstico
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiagnosticOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] hover:text-[#5B7CFA] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Calibrar
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#141418] dark:text-[#F5F5F7]">
                Onde seu progresso fica salvo
              </h2>
              <HelpTooltip
                title="Neste aparelho + Nuvem"
                content="Seu progresso fica salvo neste aparelho mesmo sem internet. Ao entrar com Google, tudo sincroniza automaticamente na nuvem entre celular e computador."
                side="left"
              />
            </div>

            <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[18px] p-4 border border-[#ECECF0] dark:border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2.5">
                {cloudUser ? (
                  <Cloud className="w-5 h-5 text-[#10B981] dark:text-[#4CE0B3] shrink-0" />
                ) : (
                  <CloudOff className="w-5 h-5 text-[#6E6E77] dark:text-[#9898A2] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#141418] dark:text-[#F5F5F7] truncate">
                    {cloudUser
                      ? cloudUser.displayName || cloudUser.email
                      : "Salvo neste aparelho"}
                  </p>
                  <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                    {cloudUser
                      ? cloudSyncStatus === "syncing"
                        ? "Sincronizando agora..."
                        : lastSyncedAt
                          ? `Salvo na nuvem às ${new Date(lastSyncedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                          : "Salvo na nuvem"
                      : "Entre com Google para sincronizar entre dispositivos"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {cloudUser ? (
              <>
                <button
                  type="button"
                  onClick={() => void syncCloudNow()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cloudSyncStatus === "syncing" ? "animate-spin" : ""}`}
                  />
                  Sincronizar agora
                </button>
                <button
                  type="button"
                  onClick={() => void signOutCloud()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void signInCloud()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Cloud className="w-4 h-4" />
                Entrar com Google (Salvar na nuvem)
              </button>
            )}
          </div>
        </section>
      </div>

      {/* ==================== SECTION 3: DANGER ZONE — RESETAR PROGRESSO ==================== */}
      <section className="bg-white dark:bg-[#16161B] border border-[#FECACA] dark:border-[#7F1D1D]/60 shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-none rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-2xl bg-[#FEF2F2] dark:bg-[#2A1417] text-[#DC2626] dark:text-[#F87171] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-base font-bold text-[#991B1B] dark:text-[#F87171]">
              Resetar Progresso
            </h2>
            <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed break-words">
              Apaga permanentemente sua sequência de dias, nível HSK 3.0, habilidades, palavras
              salvas e histórico de simulados (neste aparelho e na nuvem).
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="open-reset-progress-btn"
          onClick={handleOpenResetModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FEF2F2] dark:bg-[#2A1417] border border-[#FCA5A5] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] text-xs font-bold hover:bg-[#DC2626] hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Resetar Progresso
        </button>
      </section>

      {/* ==================== DOUBLE-CONFIRMATION PROGRESS RESET MODAL ==================== */}
      <AnimatePresence>
        {resetModalOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-progress-title"
            aria-describedby="reset-progress-desc"
            data-testid="reset-progress-modal"
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#141418]/55 backdrop-blur-xs"
            onClick={() => setResetModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#16161B] rounded-[24px] border-2 border-[#FCA5A5] dark:border-[#7F1D1D] shadow-2xl overflow-hidden"
            >
              <div className="bg-[#FEF2F2] dark:bg-[#2A1417] px-6 py-5 border-b border-[#FECACA] dark:border-[#7F1D1D]/70 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626] dark:text-[#F87171]">
                      Ação Irreversível
                    </p>
                    <h3
                      id="reset-progress-title"
                      className="font-display text-lg font-extrabold text-[#991B1B] dark:text-[#FEE2E2]"
                    >
                      Apagar todo o progresso?
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  aria-label="Cancelar reset de progresso"
                  className="p-1.5 rounded-full text-[#991B1B]/70 dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <p
                  id="reset-progress-desc"
                  className="text-xs sm:text-sm text-[#6E6E77] dark:text-[#C8C8D0] leading-relaxed"
                >
                  <strong className="text-[#991B1B] dark:text-[#F87171]">
                    Isso apagará todas as suas estatísticas, lições e histórico.
                  </strong>{" "}
                  Seu perfil voltará para o HSK 1 (0%), sequência zerada e lista de revisão limpa.
                </p>

                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#FEF2F2]/60 dark:bg-[#2A1417]/70 border border-[#FECACA] dark:border-[#7F1D1D]/60 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="reset-confirm-checkbox"
                    checked={resetConfirmChecked}
                    onChange={(e) => setResetConfirmChecked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#DC2626] rounded shrink-0"
                  />
                  <span className="text-xs font-medium text-[#7F1D1D] dark:text-[#FECACA] leading-snug">
                    Entendo que esta ação é permanente e não poderá ser desfeita.
                  </span>
                </label>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-confirm-input"
                    className="block text-xs font-semibold text-[#141418] dark:text-[#F5F5F7]"
                  >
                    Digite <strong className="font-mono text-[#DC2626] dark:text-[#F87171]">RESETAR</strong> para
                    confirmar:
                  </label>
                  <input
                    id="reset-confirm-input"
                    data-testid="reset-confirm-input"
                    type="text"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    placeholder="RESETAR"
                    autoComplete="off"
                    className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-sm font-mono font-bold tracking-wider text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#9898A2] focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetModalOpen(false)}
                    className="px-4 py-2.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#E5E5EA] hover:bg-[#F2F2F5] dark:hover:bg-[#2A2A34] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    data-testid="confirm-reset-progress-btn"
                    disabled={!isResetUnlocked}
                    onClick={handleConfirmReset}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirmar Reset Definitivo
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== ANDROID BLOCKING OVERLAY PREVIEW MODAL ==================== */}
      <AnimatePresence>
        {showOverlayPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141418]/45 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              role="dialog"
              aria-modal="true"
              aria-label="Prévia da tela de bloqueio Android"
              className="w-full max-w-sm bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] rounded-[24px] p-7 border border-[#ECECF0] dark:border-white/[0.08] shadow-2xl text-center space-y-5 relative"
            >
              <button
                type="button"
                onClick={() => setShowOverlayPreview(false)}
                aria-label="Fechar prévia"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] hover:bg-[#F2F2F5] dark:hover:bg-[#2A2A34] text-[#6E6E77] dark:text-[#9898A2] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#5B7CFA]/12 dark:bg-[#5B7CFA]/20 text-[#5B7CFA] flex items-center justify-center">
                <ShieldAlert className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#5B7CFA]">
                  manda 漫màn达dá · Modo Foco Ativo
                </p>
                <h3 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
                  YouTube bloqueado temporariamente
                </h3>
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] leading-relaxed">
                  Conclua sua meta diária ({blocker.dailyGoalCompleted}/{blocker.dailyGoalTarget}{" "}
                  {blocker.dailyGoalType === "exam" ? "simulado HSK" : "lições"}) para liberar este
                  aplicativo automaticamente.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowOverlayPreview(false)}
                className="w-full py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Voltar para o manda 漫màn达dá
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
