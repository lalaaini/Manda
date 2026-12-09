import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AdaptiveProfile,
  AppBlockerSettings,
  AppRoute,
  ErrorLogEntry,
  ExamResult,
  ExamSection,
  HanziItem,
  HSKLevel,
  LastActivity,
  PinyinMode,
  SRSRecord,
  SRSRating,
  WordSegment,
} from "../types";
import { SEED_HANZI } from "../data/seedHSK";
import {
  calculateNextSRS,
  clamp,
  updateProfileAfterExam,
} from "../services/adaptiveEngine";
import { SpeechRate } from "../services/speechService";
import {
  addErrorLogToDB,
  bulkSaveErrorLogsToDB,
  bulkSaveSRSToDB,
  clearAllLocalDB,
  getActiveAccountUid,
  loadPersistedState,
  saveCustomHanziToDB,
  savePinyinModeToDB,
  saveProfileToDB,
  saveSRSRecordToDB,
  setActiveAccountUid,
} from "../services/localDb";
import { sanitizeImportedBackup } from "../services/securityValidators";
import {
  auth,
  signInWithGoogle,
  signOutFirebase,
} from "../services/firebase";
import {
  pullCloudState,
  pushLocalStateToCloud,
  resetCloudUserProgress,
} from "../services/cloudSyncService";
import {
  checkAppBlockerPermissions,
  syncNativeAppBlockerRules,
} from "../native/appBlockerPlugin";

export type CloudSyncStatus = "offline" | "syncing" | "synced" | "error";

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const ONBOARDING_LS_KEY = "hanziflow_hasCompletedOnboarding";

function getLocalOnboardingFlag(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_LS_KEY) === "true";
  } catch {
    return false;
  }
}

function setLocalOnboardingFlag(done: boolean): void {
  try {
    if (done) window.localStorage.setItem(ONBOARDING_LS_KEY, "true");
    else window.localStorage.removeItem(ONBOARDING_LS_KEY);
  } catch {
    // Ignore storage quota / private mode issues
  }
}

function createInitialAppBlocker(): AppBlockerSettings {
  return {
    enabled: false,
    dailyGoalType: "lessons",
    dailyGoalTarget: 3,
    dailyGoalCompleted: 0,
    dailyGoalDate: getTodayIso(),
    blockedPackages: [
      "com.google.android.youtube",
      "com.google.android.apps.bard",
    ],
    usagePermissionGranted: false,
    accessibilityPermissionGranted: false,
  };
}

function createInitialProfile(): AdaptiveProfile {
  return {
    estimatedHSK: 1.0,
    targetHSK: 1,
    onboardingCompleted: false,
    hasCompletedOnboarding: false,
    tutorialSeen: false,
    streakDays: 0,
    lastStudyDate: "",
    skills: {
      listening: 0,
      reading: 0,
      writing: 0,
      characters: 0,
      vocabulary: 0,
    },
    weakPoints: [],
    sessions: [],
    examHistory: [],
    toneColorsEnabled: true,
    speechRate: 1.0,
    lastActivity: {
      title: "Comece sua 1ª lição de HSK 1",
      subtitle: "Pratique seus primeiros caracteres na lousa ou faça um simulado rápido",
      route: "hanzi",
      updatedAt: 0,
    },
    appBlocker: createInitialAppBlocker(),
  };
}

function isLegacySeedProfile(raw: Partial<AdaptiveProfile> | null): boolean {
  if (!raw || !Array.isArray(raw.sessions) || raw.sessions.length === 0) return false;
  const allSeed = raw.sessions.every((s) => typeof s.id === "string" && s.id.startsWith("seed-"));
  const noRealExams = !Array.isArray(raw.examHistory) || raw.examHistory.length === 0;
  return allSeed && noRealExams;
}

function normalizeProfile(raw: Partial<AdaptiveProfile> | null): AdaptiveProfile {
  const base = createInitialProfile();
  const lsDone = typeof window !== "undefined" ? getLocalOnboardingFlag() : false;

  if (!raw || isLegacySeedProfile(raw)) {
    return {
      ...base,
      hasCompletedOnboarding: lsDone,
      tutorialSeen: lsDone,
    };
  }

  const today = getTodayIso();
  const blocker = {
    ...base.appBlocker,
    ...(raw.appBlocker ?? {}),
  };
  // Reset daily goal counter if date rolled over
  if (blocker.dailyGoalDate !== today) {
    blocker.dailyGoalDate = today;
    blocker.dailyGoalCompleted = 0;
  }

  const completedOnboarding = Boolean(
    raw.hasCompletedOnboarding || raw.tutorialSeen || lsDone
  );

  return {
    ...base,
    ...raw,
    skills: {
      ...base.skills,
      ...(raw.skills ?? {}),
    },
    lastActivity: raw.lastActivity?.title ? raw.lastActivity : base.lastActivity,
    appBlocker: blocker,
    hasCompletedOnboarding: completedOnboarding,
    tutorialSeen: completedOnboarding,
  };
}

function createInitialSRS(): Record<string, SRSRecord> {
  return {};
}

interface ToastNotification {
  id: string;
  title: string;
  subtitle?: string;
  tone?: "coral" | "mint" | "cobalt";
}

interface LearningContextValue {
  dbHydrated: boolean;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  navigateToExam: (options?: {
    level?: HSKLevel;
    focus?: "all" | ExamSection;
    mode?: "quick" | "full" | "adaptive";
  }) => void;
  examPreset: {
    level?: HSKLevel;
    focus?: "all" | ExamSection;
    mode?: "quick" | "full" | "adaptive";
  } | null;
  clearExamPreset: () => void;

  pinyinMode: PinyinMode;
  setPinyinMode: (mode: PinyinMode) => void;
  toneColorsEnabled: boolean;
  toggleToneColors: () => void;
  speechRate: SpeechRate;
  setSpeechRate: (rate: SpeechRate) => void;

  profile: AdaptiveProfile;
  srsMap: Record<string, SRSRecord>;
  hanziDeck: HanziItem[];
  errorLogs: ErrorLogEntry[];
  knownWords: Set<string>;
  masteredCount: number;
  learningCount: number;
  dueReviewsCount: number;

  isWordMastered: (hanzi: string) => boolean;
  toggleWordMastery: (hanzi: string) => void;
  addWordToReview: (segment: WordSegment, hskLevel?: HSKLevel) => void;
  rateHanziSRS: (hanzi: string, rating: SRSRating) => void;
  addHanziItems: (items: HanziItem[]) => void;

  setLastActivity: (activity: Omit<LastActivity, "updatedAt">) => void;
  logError: (entry: Omit<ErrorLogEntry, "id" | "createdAt">) => void;
  updateAppBlocker: (patch: Partial<AppBlockerSettings>) => void;
  isDailyGoalMet: boolean;

  recordExamResult: (result: ExamResult) => void;
  recordPracticeSession: (params: {
    type: "hanzi" | "radical" | "tutor" | "diagnostic";
    accuracy: number;
    label: string;
    skillKey?: keyof AdaptiveProfile["skills"];
    weakPoint?: string;
  }) => void;
  completeOnboarding: (estimatedHSK: number, weakPoints?: string[]) => void;
  setManualHSKLevel: (level: HSKLevel) => void;

  diagnosticOpen: boolean;
  setDiagnosticOpen: (open: boolean) => void;
  tutorialOpen: boolean;
  setTutorialOpen: (open: boolean) => void;
  completeTutorial: () => void;
  shareModalOpen: boolean;
  setShareModalOpen: (open: boolean) => void;
  appBlockerOpen: boolean;
  setAppBlockerOpen: (open: boolean) => void;

  // Cloud Sync (Firebase)
  cloudUser: User | null;
  cloudSyncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  syncCloudNow: () => Promise<void>;

  toast: ToastNotification | null;
  showToast: (
    title: string,
    subtitle?: string,
    tone?: ToastNotification["tone"]
  ) => void;
  dismissToast: () => void;

  exportProgressJSON: () => string;
  importProgressJSON: (raw: string) => { ok: boolean; error?: string };
  resetProgress: () => void;
}

const LearningContext = createContext<LearningContextValue | null>(null);

export function LearningProvider({ children }: { children: React.ReactNode }) {
  const [dbHydrated, setDbHydrated] = useState(false);
  const [route, setRouteState] = useState<AppRoute>("home");
  const [examPreset, setExamPreset] =
    useState<LearningContextValue["examPreset"]>(null);
  const [diagnosticOpen, setDiagnosticOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [appBlockerOpen, setAppBlockerOpen] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const [pinyinMode, setPinyinModeState] = useState<PinyinMode>("new_only");
  const [profile, setProfile] = useState<AdaptiveProfile>(() =>
    createInitialProfile()
  );
  const [srsMap, setSrsMap] = useState<Record<string, SRSRecord>>(() =>
    createInitialSRS()
  );
  const [customHanzi, setCustomHanzi] = useState<HanziItem[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorLogEntry[]>([]);

  // Firebase Cloud Sync state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] =
    useState<CloudSyncStatus>("offline");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);

  const showToast = useCallback(
    (
      title: string,
      subtitle?: string,
      tone: ToastNotification["tone"] = "coral"
    ) => {
      const id = `toast-${Date.now()}`;
      setToast({ id, title, subtitle, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  // 1. Hydrate from IndexedDB (Dexie.js) on boot
  useEffect(() => {
    let active = true;
    void (async () => {
      const persisted = await loadPersistedState();
      if (!active) return;

      const wasLegacySeed = isLegacySeedProfile(persisted.profile);
      const hydratedProfile = normalizeProfile(persisted.profile);
      setProfile(hydratedProfile);
      if (persisted.pinyinMode) setPinyinModeState(persisted.pinyinMode);
      if (persisted.srsMap && !wasLegacySeed) {
        setSrsMap(persisted.srsMap);
      } else {
        setSrsMap({});
        if (wasLegacySeed) {
          await clearAllLocalDB();
          await saveProfileToDB(hydratedProfile);
        }
      }
      if (persisted.customHanzi) setCustomHanzi(persisted.customHanzi);
      if (persisted.errorLogs.length > 0 && !wasLegacySeed) {
        setErrorLogs(persisted.errorLogs);
      }

      // Persist clean defaults if DB was brand new
      if (!persisted.profile) {
        await saveProfileToDB(hydratedProfile);
      }

      // Check native Android Capacitor permissions if running inside APK
      const permStatus = await checkAppBlockerPermissions();
      if (active && permStatus.isNativeAndroid) {
        setProfile((prev) => ({
          ...prev,
          appBlocker: {
            ...prev.appBlocker,
            usagePermissionGranted: permStatus.usageAccessGranted,
            accessibilityPermissionGranted: permStatus.accessibilityEnabled,
          },
        }));
      }

      // Respect ?autostart=1 to skip first-visit onboarding modal in automated checks
      const params = new URLSearchParams(window.location.search);
      const skipIntro = params.get("autostart") === "1";
      if (!hydratedProfile.hasCompletedOnboarding && !skipIntro) {
        setTutorialOpen(true);
      }

      setDbHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Persist state changes to IndexedDB via Dexie.js
  useEffect(() => {
    if (!dbHydrated) return;
    void saveProfileToDB(profile);
  }, [profile, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    void savePinyinModeToDB(pinyinMode);
  }, [pinyinMode, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    void saveCustomHanziToDB(customHanzi);
  }, [customHanzi, dbHydrated]);

  // 3. Sync App Blocker rules to Android native Capacitor plugin whenever goal/settings update
  const isDailyGoalMet =
    profile.appBlocker.dailyGoalCompleted >= profile.appBlocker.dailyGoalTarget;

  useEffect(() => {
    if (!dbHydrated) return;
    const goalText =
      profile.appBlocker.dailyGoalType === "exam"
        ? `Complete ${profile.appBlocker.dailyGoalTarget} simulado HSK (${profile.appBlocker.dailyGoalCompleted}/${profile.appBlocker.dailyGoalTarget})`
        : `Conclua ${profile.appBlocker.dailyGoalTarget} lições hoje (${profile.appBlocker.dailyGoalCompleted}/${profile.appBlocker.dailyGoalTarget})`;

    void syncNativeAppBlockerRules({
      enabled: profile.appBlocker.enabled,
      blockedPackages: profile.appBlocker.blockedPackages,
      dailyGoalCompleted: isDailyGoalMet,
      goalSummaryPt: goalText,
    });
  }, [
    dbHydrated,
    profile.appBlocker.enabled,
    profile.appBlocker.blockedPackages,
    profile.appBlocker.dailyGoalType,
    profile.appBlocker.dailyGoalTarget,
    profile.appBlocker.dailyGoalCompleted,
    isDailyGoalMet,
  ]);

  // 4. Subscribe to Firebase Auth & pull cloud snapshot on login
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (!user) {
        setCloudSyncStatus("offline");
        return;
      }
      if (!dbHydrated) return;

      void (async () => {
        isPullingRef.current = true;
        setCloudSyncStatus("syncing");
        try {
          // Strict multi-user isolation: if a different account signs in on the same device,
          // clear the previous user's cached local DB before pulling the new account's data.
          const previousUid = await getActiveAccountUid();
          const switchedAccount = Boolean(previousUid && previousUid !== user.uid);
          if (switchedAccount) {
            await clearAllLocalDB();
            setProfile(createInitialProfile());
            setSrsMap(createInitialSRS());
            setCustomHanzi([]);
            setErrorLogs([]);
            setPinyinModeState("new_only");
          }
          await setActiveAccountUid(user.uid);

          const pulled = await pullCloudState(user.uid);
          if (pulled.found) {
            if (pulled.profilePatch) {
              setProfile((prev) =>
                normalizeProfile(
                  switchedAccount
                    ? pulled.profilePatch!
                    : { ...prev, ...pulled.profilePatch }
                )
              );
            }
            if (pulled.pinyinMode) {
              setPinyinModeState(pulled.pinyinMode);
            }
            if (pulled.srsMap) {
              setSrsMap((prev) => {
                const merged = switchedAccount ? {} : { ...prev };
                for (const [k, rec] of Object.entries(pulled.srsMap!)) {
                  if (
                    !merged[k] ||
                    rec.lastReviewedAt >= merged[k].lastReviewedAt
                  ) {
                    merged[k] = rec;
                  }
                }
                void bulkSaveSRSToDB(merged);
                return merged;
              });
            }
            if (pulled.errorLogs) {
              setErrorLogs((prev) => {
                const byId = new Map<string, ErrorLogEntry>();
                const base = switchedAccount ? pulled.errorLogs! : [...pulled.errorLogs!, ...prev];
                base.forEach((e) => byId.set(e.id, e));
                const merged = Array.from(byId.values())
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .slice(0, 100);
                void bulkSaveErrorLogsToDB(merged);
                return merged;
              });
            }
            setCloudSyncStatus("synced");
            setLastSyncedAt(Date.now());
          } else {
            // First time this user signs in: push clean state up & show welcome onboarding if needed
            const stateToPush = switchedAccount
              ? {
                  profile: createInitialProfile(),
                  pinyinMode: "new_only" as PinyinMode,
                  srsMap: {},
                  errorLogs: [],
                }
              : { profile, pinyinMode, srsMap, errorLogs };
            await pushLocalStateToCloud(user.uid, stateToPush);
            if (!stateToPush.profile.hasCompletedOnboarding) {
              setTutorialOpen(true);
            }
            setCloudSyncStatus("synced");
            setLastSyncedAt(Date.now());
          }
        } catch (err) {
          console.error("Cloud sync pull error:", err);
          setCloudSyncStatus("error");
        } finally {
          isPullingRef.current = false;
        }
      })();
    });

    return () => unsubscribe();
    // Intentionally keyed on dbHydrated so initial pull waits for Dexie hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbHydrated]);

  // 5. Debounced background cloud push when signed in (>= 2.5s debounce for quota efficiency)
  const latestStateRef = useRef({ profile, pinyinMode, srsMap, errorLogs });
  latestStateRef.current = { profile, pinyinMode, srsMap, errorLogs };

  useEffect(() => {
    if (!dbHydrated || !cloudUser || isPullingRef.current) return;
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      void (async () => {
        setCloudSyncStatus("syncing");
        try {
          await pushLocalStateToCloud(cloudUser.uid, latestStateRef.current);
          setCloudSyncStatus("synced");
          setLastSyncedAt(Date.now());
        } catch (err) {
          console.error("Cloud sync push error:", err);
          setCloudSyncStatus("error");
        }
      })();
    }, 2500);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [dbHydrated, cloudUser, profile, pinyinMode, srsMap, errorLogs]);

  const signInCloud = useCallback(async () => {
    try {
      const user = await signInWithGoogle();
      showToast(
        `Conectado como ${user.displayName || user.email}`,
        "Sincronização automática em nuvem ativada.",
        "mint"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login cancelado.";
      showToast("Não foi possível entrar", msg, "coral");
    }
  }, [showToast]);

  const signOutCloud = useCallback(async () => {
    await signOutFirebase();
    setCloudSyncStatus("offline");
    setLastSyncedAt(null);
    // Protect user privacy on shared devices: wipe cached account data locally on sign-out
    // (cloud copy remains safely stored under the user's private Firebase UID)
    const freshProfile = createInitialProfile();
    freshProfile.hasCompletedOnboarding = true;
    freshProfile.tutorialSeen = true;
    setProfile(freshProfile);
    setSrsMap(createInitialSRS());
    setCustomHanzi([]);
    setErrorLogs([]);
    setPinyinModeState("new_only");
    await clearAllLocalDB();
    await saveProfileToDB(freshProfile);
    showToast(
      "Sessão encerrada com segurança",
      "Cache local limpo neste aparelho. Seu progresso segue salvo na nuvem.",
      "cobalt"
    );
  }, [showToast]);

  const syncCloudNow = useCallback(async () => {
    if (!cloudUser) {
      await signInCloud();
      return;
    }
    setCloudSyncStatus("syncing");
    try {
      await pushLocalStateToCloud(cloudUser.uid, latestStateRef.current);
      setCloudSyncStatus("synced");
      setLastSyncedAt(Date.now());
      showToast(
        "Nuvem sincronizada",
        "Progresso, SRS e histórico de erros atualizados.",
        "mint"
      );
    } catch (err) {
      setCloudSyncStatus("error");
      showToast(
        "Falha ao sincronizar",
        err instanceof Error ? err.message : "Tente novamente.",
        "coral"
      );
    }
  }, [cloudUser, signInCloud, showToast]);

  const setPinyinMode = useCallback((mode: PinyinMode) => {
    setPinyinModeState(mode);
  }, []);

  const toggleToneColors = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      toneColorsEnabled: !prev.toneColorsEnabled,
    }));
  }, []);

  const setSpeechRate = useCallback((rate: SpeechRate) => {
    setProfile((prev) => ({ ...prev, speechRate: rate }));
  }, []);

  const setLastActivity = useCallback(
    (activity: Omit<LastActivity, "updatedAt">) => {
      setProfile((prev) => ({
        ...prev,
        lastActivity: {
          ...activity,
          updatedAt: Date.now(),
        },
      }));
    },
    []
  );

  const logError = useCallback(
    (entry: Omit<ErrorLogEntry, "id" | "createdAt">) => {
      const full: ErrorLogEntry = {
        ...entry,
        id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      };
      setErrorLogs((prev) => [full, ...prev].slice(0, 100));
      void addErrorLogToDB(full);
    },
    []
  );

  const updateAppBlocker = useCallback(
    (patch: Partial<AppBlockerSettings>) => {
      setProfile((prev) => ({
        ...prev,
        appBlocker: {
          ...prev.appBlocker,
          ...patch,
          dailyGoalDate: getTodayIso(),
        },
      }));
    },
    []
  );

  const incrementDailyGoal = useCallback(
    (kind: "exam" | "lessons") => {
      setProfile((prev) => {
        const today = getTodayIso();
        const currentCompleted =
          prev.appBlocker.dailyGoalDate === today
            ? prev.appBlocker.dailyGoalCompleted
            : 0;
        const shouldCount =
          prev.appBlocker.dailyGoalType === kind || kind === "exam";
        if (!shouldCount) return prev;
        const nextCompleted = currentCompleted + 1;
        return {
          ...prev,
          appBlocker: {
            ...prev.appBlocker,
            dailyGoalDate: today,
            dailyGoalCompleted: nextCompleted,
          },
        };
      });
    },
    []
  );

  const hanziDeck = useMemo(() => {
    const existingSet = new Set(SEED_HANZI.map((h) => h.hanzi));
    const uniqueCustom = customHanzi.filter((c) => !existingSet.has(c.hanzi));
    return [...uniqueCustom, ...SEED_HANZI];
  }, [customHanzi]);

  const knownWords = useMemo(() => {
    const set = new Set<string>();
    Object.values(srsMap).forEach((rec) => {
      if (rec.status === "mastered") set.add(rec.hanzi);
    });
    return set;
  }, [srsMap]);

  const masteredCount = knownWords.size;
  const learningCount = useMemo(
    () => Object.values(srsMap).filter((r) => r.status === "learning").length,
    [srsMap]
  );

  const dueReviewsCount = useMemo(() => {
    const now = Date.now();
    return Object.values(srsMap).filter(
      (r) => r.status !== "mastered" || r.nextReviewAt <= now
    ).length;
  }, [srsMap]);

  const isWordMastered = useCallback(
    (hanzi: string) => knownWords.has(hanzi),
    [knownWords]
  );

  const toggleWordMastery = useCallback((hanzi: string) => {
    const now = Date.now();
    setSrsMap((prev) => {
      const current = prev[hanzi];
      const nextRec: SRSRecord =
        current?.status === "mastered"
          ? {
              ...current,
              status: "learning",
              intervalDays: 1,
              nextReviewAt: now,
              lastReviewedAt: now,
            }
          : {
              hanzi,
              status: "mastered",
              intervalDays: 14,
              easeFactor: current?.easeFactor ?? 2.5,
              repetitions: Math.max(2, (current?.repetitions ?? 0) + 1),
              lastReviewedAt: now,
              nextReviewAt: now + 14 * 86_400_000,
            };
      void saveSRSRecordToDB(nextRec);
      return { ...prev, [hanzi]: nextRec };
    });
  }, []);

  const addWordToReview = useCallback(
    (segment: WordSegment, hskLevel: HSKLevel = profile.targetHSK) => {
      const now = Date.now();
      const newRec: SRSRecord = {
        hanzi: segment.hanzi,
        status: "learning",
        intervalDays: 0.5,
        easeFactor: srsMap[segment.hanzi]?.easeFactor ?? 2.4,
        repetitions: 0,
        lastReviewedAt: now,
        nextReviewAt: now,
      };
      setSrsMap((prev) => ({ ...prev, [segment.hanzi]: newRec }));
      void saveSRSRecordToDB(newRec);

      setCustomHanzi((prev) => {
        const exists =
          SEED_HANZI.some((h) => h.hanzi === segment.hanzi) ||
          prev.some((h) => h.hanzi === segment.hanzi);
        if (exists) return prev;
        const newItem: HanziItem = {
          id: `saved-${Date.now()}-${segment.hanzi}`,
          hanzi: segment.hanzi,
          pinyin: segment.pinyin,
          meaning: segment.meaning,
          hskLevel,
          radical: segment.hanzi[0] || "口",
          components: [`Salvo durante estudo (${segment.pinyin})`],
          mnemonic: `Palavra adicionada à fila SRS: "${segment.meaning}".`,
          strokes: 8,
          exampleHanzi: segment.hanzi,
          examplePinyin: segment.pinyin,
          exampleTranslation: segment.meaning,
          exampleSegments: [segment],
        };
        return [newItem, ...prev];
      });

      showToast(
        `"${segment.hanzi}" salvo para revisão`,
        "Aparecerá com Pinyin até você dominar.",
        "cobalt"
      );
    },
    [profile.targetHSK, srsMap, showToast]
  );

  const rateHanziSRS = useCallback(
    (hanzi: string, rating: SRSRating) => {
      const updated = calculateNextSRS(srsMap[hanzi], hanzi, rating);
      setSrsMap((prev) => ({ ...prev, [hanzi]: updated }));
      void saveSRSRecordToDB(updated);

      if (rating === "again") {
        logError({
          category: "pinyin",
          hanzi,
          detail: "Marcado como 'Errei' na revisão SRS.",
          grammarTag: "Revisão SRS",
        });
      }

      const scoreGain =
        rating === "easy"
          ? 95
          : rating === "good"
            ? 82
            : rating === "hard"
              ? 65
              : 40;
      const today = getTodayIso();
      setProfile((prev) => ({
        ...prev,
        streakDays:
          prev.lastStudyDate === today
            ? Math.max(1, prev.streakDays)
            : prev.streakDays + 1,
        lastStudyDate: today,
        lastActivity: {
          title: `Character Lab · ${hanzi}`,
          subtitle: "Continue a revisão de caracteres no estúdio",
          route: "hanzi",
          updatedAt: Date.now(),
        },
        skills: {
          ...prev.skills,
          characters:
            prev.skills.characters === 0
              ? scoreGain
              : Math.round(prev.skills.characters * 0.85 + scoreGain * 0.15),
          vocabulary:
            prev.skills.vocabulary === 0
              ? scoreGain
              : Math.round(prev.skills.vocabulary * 0.88 + scoreGain * 0.12),
        },
      }));

      incrementDailyGoal("lessons");

      if (updated.status === "mastered") {
        showToast(
          `"${hanzi}" dominado`,
          "Pinyin ocultado automaticamente no modo Só Novas.",
          "mint"
        );
      }
    },
    [srsMap, logError, incrementDailyGoal, showToast]
  );

  const addHanziItems = useCallback((items: HanziItem[]) => {
    setCustomHanzi((prev) => {
      const existing = new Set([
        ...SEED_HANZI.map((h) => h.hanzi),
        ...prev.map((h) => h.hanzi),
      ]);
      const fresh = items.filter((i) => !existing.has(i.hanzi));
      return [...fresh, ...prev];
    });
  }, []);

  const recordExamResult = useCallback(
    (result: ExamResult) => {
      result.detectedWeakPoints.forEach((tag) => {
        logError({
          category: "exam",
          hanzi: `HSK ${result.hskLevel}`,
          detail: `Ponto fraco detectado em ${result.examTitle}`,
          grammarTag: tag,
        });
      });

      setProfile((prev) => {
        const { updatedProfile, levelUpMessage } = updateProfileAfterExam(
          prev,
          result
        );
        const today = getTodayIso();
        const completedToday =
          prev.appBlocker.dailyGoalDate === today
            ? prev.appBlocker.dailyGoalCompleted + 1
            : 1;

        if (levelUpMessage) {
          window.setTimeout(() => {
            showToast("Subnível HSK desbloqueado", levelUpMessage, "coral");
          }, 300);
        }
        return {
          ...updatedProfile,
          lastActivity: {
            title: result.examTitle,
            subtitle: `Última nota: ${result.overallScore}/100 · HSK ${result.hskLevel}`,
            route: "exam",
            examLevel: result.hskLevel,
            updatedAt: Date.now(),
          },
          appBlocker: {
            ...prev.appBlocker,
            dailyGoalDate: today,
            dailyGoalCompleted: completedToday,
          },
        };
      });
    },
    [logError, showToast]
  );

  const recordPracticeSession = useCallback(
    (params: {
      type: "hanzi" | "radical" | "tutor" | "diagnostic";
      accuracy: number;
      label: string;
      skillKey?: keyof AdaptiveProfile["skills"];
      weakPoint?: string;
    }) => {
      const dateLabel = new Date().toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
      });
      const today = getTodayIso();
      setProfile((prev) => {
        const nextSkills = { ...prev.skills };
        const clampedAcc = clamp(params.accuracy, 0, 100);
        if (params.skillKey) {
          nextSkills[params.skillKey] =
            nextSkills[params.skillKey] === 0
              ? Math.round(clampedAcc)
              : Math.round(nextSkills[params.skillKey] * 0.75 + clampedAcc * 0.25);
        }
        const nextWeak = params.weakPoint
          ? Array.from(new Set([params.weakPoint, ...prev.weakPoints])).slice(
              0,
              8
            )
          : prev.weakPoints;

        const nextEstimated =
          clampedAcc >= 70
            ? Number(clamp(prev.estimatedHSK + 0.05, 1.0, 6.0).toFixed(2))
            : prev.estimatedHSK;

        return {
          ...prev,
          estimatedHSK: nextEstimated,
          targetHSK: clamp(Math.ceil(nextEstimated), 1, 9) as HSKLevel,
          streakDays:
            prev.lastStudyDate === today
              ? Math.max(1, prev.streakDays)
              : prev.streakDays + 1,
          lastStudyDate: today,
          skills: nextSkills,
          weakPoints: nextWeak,
          lastActivity: {
            title: params.label,
            subtitle: `Precisão: ${Math.round(clampedAcc)}%`,
            route:
              params.type === "tutor"
                ? "tutor"
                : params.type === "radical"
                  ? "radicals"
                  : params.type === "hanzi"
                    ? "hanzi"
                    : "exam",
            updatedAt: Date.now(),
          },
          sessions: [
            ...prev.sessions,
            {
              id: `sess-${Date.now()}`,
              dateLabel,
              timestamp: Date.now(),
              type: params.type,
              accuracy: clamp(Math.round(clampedAcc), 0, 100),
              hskLevel: Math.round(nextEstimated),
              label: params.label,
            },
          ].slice(-20),
        };
      });
      incrementDailyGoal("lessons");
    },
    [incrementDailyGoal]
  );

  const completeOnboarding = useCallback(
    (estimatedHSK: number, weakPoints: string[] = []) => {
      const clamped = Number(clamp(estimatedHSK, 1.0, 9.0).toFixed(1));
      const target = clamp(Math.ceil(clamped), 1, 9) as HSKLevel;
      const baseSkill = Math.round(35 + clamped * 6.5);
      setProfile((prev) => ({
        ...prev,
        estimatedHSK: clamped,
        targetHSK: target,
        onboardingCompleted: true,
        skills: {
          listening: clamp(baseSkill - 4, 30, 95),
          reading: clamp(baseSkill + 4, 30, 95),
          writing: clamp(baseSkill - 6, 30, 95),
          characters: clamp(baseSkill, 30, 95),
          vocabulary: clamp(baseSkill + 2, 30, 95),
        },
        weakPoints:
          weakPoints.length > 0
            ? Array.from(new Set([...weakPoints, ...prev.weakPoints])).slice(0, 6)
            : prev.weakPoints,
      }));
      setDiagnosticOpen(false);
      showToast(
        `Nível calibrado: HSK ${clamped.toFixed(1)}`,
        "Provas e exercícios ajustados ao seu nível atual.",
        "mint"
      );
    },
    [showToast]
  );

  const setManualHSKLevel = useCallback(
    (level: HSKLevel) => {
      completeOnboarding(level, []);
    },
    [completeOnboarding]
  );

  const completeTutorial = useCallback(() => {
    setTutorialOpen(false);
    setLocalOnboardingFlag(true);
    setProfile((prev) => ({
      ...prev,
      hasCompletedOnboarding: true,
      tutorialSeen: true,
    }));
  }, []);

  const navigateToExam = useCallback(
    (options?: {
      level?: HSKLevel;
      focus?: "all" | ExamSection;
      mode?: "quick" | "full" | "adaptive";
    }) => {
      setExamPreset(options ?? null);
      setRouteState("exam");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    []
  );

  const clearExamPreset = useCallback(() => setExamPreset(null), []);

  const exportProgressJSON = useCallback(() => {
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        profile,
        srsMap,
        customHanzi,
        pinyinMode,
        errorLogs,
      },
      null,
      2
    );
  }, [profile, srsMap, customHanzi, pinyinMode, errorLogs]);

  const importProgressJSON = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const validated = sanitizeImportedBackup(raw);
        if (!validated.ok) {
          return { ok: false, error: validated.error };
        }
        const {
          profile: safeProfile,
          srsMap: safeSrsMap,
          customHanzi: safeCustomHanzi,
          pinyinMode: safePinyinMode,
          errorLogs: safeErrorLogs,
        } = validated.data;
        const normalized = normalizeProfile(safeProfile);
        setProfile(normalized);
        if (safeSrsMap) {
          setSrsMap(safeSrsMap);
          void bulkSaveSRSToDB(safeSrsMap);
        }
        if (safeCustomHanzi) setCustomHanzi(safeCustomHanzi);
        if (safePinyinMode) setPinyinModeState(safePinyinMode);
        if (safeErrorLogs) {
          setErrorLogs(safeErrorLogs);
          void bulkSaveErrorLogsToDB(safeErrorLogs);
        }
        showToast(
          "Progresso importado",
          "Dados validados e restaurados no IndexedDB local.",
          "mint"
        );
        return { ok: true };
      } catch {
        return { ok: false, error: "Não foi possível ler o arquivo JSON." };
      }
    },
    [showToast]
  );

  const resetProgress = useCallback(() => {
    const freshProfile = createInitialProfile();
    freshProfile.hasCompletedOnboarding = true;
    freshProfile.tutorialSeen = true;
    const freshSRS = createInitialSRS();
    setProfile(freshProfile);
    setSrsMap(freshSRS);
    setCustomHanzi([]);
    setErrorLogs([]);
    setPinyinModeState("new_only");
    void (async () => {
      await clearAllLocalDB();
      await saveProfileToDB(freshProfile);
      await bulkSaveSRSToDB(freshSRS);
      await savePinyinModeToDB("new_only");
      if (cloudUser) {
        try {
          await resetCloudUserProgress(cloudUser.uid, freshProfile, "new_only");
        } catch {
          // Local reset still succeeds offline
        }
      }
    })();
    showToast(
      "Progresso zerado",
      "Estatísticas, lições, SRS e histórico foram apagados.",
      "cobalt"
    );
  }, [cloudUser, showToast]);

  const value: LearningContextValue = {
    dbHydrated,
    route,
    setRoute: (r) => {
      setRouteState(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    navigateToExam,
    examPreset,
    clearExamPreset,
    pinyinMode,
    setPinyinMode,
    toneColorsEnabled: profile.toneColorsEnabled,
    toggleToneColors,
    speechRate: profile.speechRate,
    setSpeechRate,
    profile,
    srsMap,
    hanziDeck,
    errorLogs,
    knownWords,
    masteredCount,
    learningCount,
    dueReviewsCount,
    isWordMastered,
    toggleWordMastery,
    addWordToReview,
    rateHanziSRS,
    addHanziItems,
    setLastActivity,
    logError,
    updateAppBlocker,
    isDailyGoalMet,
    recordExamResult,
    recordPracticeSession,
    completeOnboarding,
    setManualHSKLevel,
    diagnosticOpen,
    setDiagnosticOpen,
    tutorialOpen,
    setTutorialOpen,
    completeTutorial,
    shareModalOpen,
    setShareModalOpen,
    appBlockerOpen,
    setAppBlockerOpen,
    cloudUser,
    cloudSyncStatus,
    lastSyncedAt,
    signInCloud,
    signOutCloud,
    syncCloudNow,
    toast,
    showToast,
    dismissToast,
    exportProgressJSON,
    importProgressJSON,
    resetProgress,
  };

  return (
    <LearningContext.Provider value={value}>
      {children}
    </LearningContext.Provider>
  );
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) throw new Error("useLearning must be used inside LearningProvider");
  return ctx;
}
