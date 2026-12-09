import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  AdaptiveProfile,
  AppRoute,
  ErrorLogEntry,
  HSKLevel,
  PinyinMode,
  SRSRecord,
} from "../types";

/**
 * Encodes any Chinese Hanzi word into a deterministic, Firestore-safe document ID
 * matching `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
 */
export function encodeHanziDocId(hanzi: string): string {
  const hex = Array.from(hanzi.slice(0, 12))
    .map((ch) => ch.codePointAt(0)?.toString(16) ?? "0")
    .join("_");
  return `w_${hex}`.slice(0, 120);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
}

export interface CloudSyncPayload {
  profile: AdaptiveProfile;
  pinyinMode: PinyinMode;
  srsMap: Record<string, SRSRecord>;
  errorLogs: ErrorLogEntry[];
}

export interface CloudPullResult {
  found: boolean;
  profilePatch?: Partial<AdaptiveProfile>;
  pinyinMode?: PinyinMode;
  srsMap?: Record<string, SRSRecord>;
  errorLogs?: ErrorLogEntry[];
}

function buildSanitizedProfileFields(
  uid: string,
  profile: AdaptiveProfile,
  pinyinMode: PinyinMode
) {
  const safeRoute: AppRoute = ["home", "exam", "hanzi", "tutor", "stats"].includes(
    profile.lastActivity?.route
  )
    ? profile.lastActivity.route
    : "home";

  const safeGoalType =
    profile.appBlocker?.dailyGoalType === "exam" ? "exam" : "lessons";

  return {
    ownerId: uid,
    estimatedHSK: clampNum(profile.estimatedHSK, 1, 9),
    targetHSK: clampNum(Math.round(profile.targetHSK), 1, 9) as HSKLevel,
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    tutorialSeen: Boolean(profile.hasCompletedOnboarding || profile.tutorialSeen),
    streakDays: clampNum(Math.round(profile.streakDays), 0, 10000),
    lastStudyDate: String(profile.lastStudyDate || "").slice(0, 20),
    pinyinMode: (["all", "new_only", "hidden"].includes(pinyinMode)
      ? pinyinMode
      : "new_only") as PinyinMode,
    toneColorsEnabled: Boolean(profile.toneColorsEnabled),
    speechRate: clampNum(profile.speechRate, 0.5, 2.0),
    skills: {
      listening: clampNum(Math.round(profile.skills.listening), 0, 100),
      reading: clampNum(Math.round(profile.skills.reading), 0, 100),
      writing: clampNum(Math.round(profile.skills.writing), 0, 100),
      characters: clampNum(Math.round(profile.skills.characters), 0, 100),
      vocabulary: clampNum(Math.round(profile.skills.vocabulary), 0, 100),
    },
    weakPoints: (profile.weakPoints || [])
      .slice(0, 10)
      .map((s) => String(s).slice(0, 80)),
    lastActivityTitle: String(
      profile.lastActivity?.title || "Comece sua 1ª lição HSK 1"
    ).slice(0, 140),
    lastActivityRoute: safeRoute,
    dailyGoalType: safeGoalType,
    dailyGoalTarget: clampNum(
      Math.round(profile.appBlocker?.dailyGoalTarget ?? 3),
      1,
      20
    ),
    dailyGoalCompleted: clampNum(
      Math.round(profile.appBlocker?.dailyGoalCompleted ?? 0),
      0,
      100
    ),
    dailyGoalDate: String(
      profile.appBlocker?.dailyGoalDate || new Date().toISOString().slice(0, 10)
    ).slice(0, 20),
    blockedPackages: (profile.appBlocker?.blockedPackages || [])
      .slice(0, 20)
      .map((pkg) => String(pkg).slice(0, 120)),
  };
}

/**
 * Pushes local IndexedDB state to the authenticated user's private Firestore tree.
 * Enforces every volumetric and schema constraint declared in firebase-blueprint.json.
 */
export async function pushLocalStateToCloud(
  uid: string,
  payload: CloudSyncPayload
): Promise<void> {
  const profilePath = `users/${uid}/sync/profile`;
  const profileRef = doc(db, "users", uid, "sync", "profile");

  // 1. Ensure parent profile document exists first (Master Gate invariant)
  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  const fields = buildSanitizedProfileFields(uid, payload.profile, payload.pinyinMode);

  try {
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { ownerId: _ownerId, ...updatableFields } = fields;
      await updateDoc(profileRef, {
        ...updatableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE,
      profilePath
    );
  }

  // 2. Batch-sync up to 60 most recently reviewed SRS items (quota-efficient)
  const srsEntries = Object.values(payload.srsMap)
    .sort((a, b) => b.lastReviewedAt - a.lastReviewedAt)
    .slice(0, 60);

  if (srsEntries.length > 0) {
    const srsPath = `users/${uid}/srs`;
    try {
      const batch = writeBatch(db);
      for (const rec of srsEntries) {
        const docId = encodeHanziDocId(rec.hanzi);
        const ref = doc(db, "users", uid, "srs", docId);
        batch.set(ref, {
          ownerId: uid,
          hanzi: String(rec.hanzi).slice(0, 24),
          status: ["new", "learning", "mastered"].includes(rec.status)
            ? rec.status
            : "learning",
          intervalDays: clampNum(rec.intervalDays, 0, 3650),
          easeFactor: clampNum(rec.easeFactor, 1.1, 4.0),
          repetitions: clampNum(Math.round(rec.repetitions), 0, 10000),
          nextReviewAt: Math.max(0, Math.round(rec.nextReviewAt)),
          lastReviewedAt: Math.max(0, Math.round(rec.lastReviewedAt)),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, srsPath);
    }
  }

  // 3. Append up to 15 recent error logs (immutable create-only)
  const recentErrors = payload.errorLogs.slice(0, 15);
  if (recentErrors.length > 0) {
    const errPath = `users/${uid}/errors`;
    try {
      const existingErrorsSnap = await getDocs(
        query(
          collection(db, "users", uid, "errors"),
          where("ownerId", "==", uid),
          limit(50)
        )
      );
      const existingIds = new Set(existingErrorsSnap.docs.map((d) => d.id));
      const newErrors = recentErrors.filter(
        (e) => !existingIds.has(sanitizeId(e.id))
      );

      if (newErrors.length > 0) {
        const batch = writeBatch(db);
        for (const item of newErrors) {
          const docId = sanitizeId(item.id);
          const ref = doc(db, "users", uid, "errors", docId);
          batch.set(ref, {
            ownerId: uid,
            category: ["stroke", "exam", "pinyin", "grammar"].includes(
              item.category
            )
              ? item.category
              : "exam",
            hanzi: String(item.hanzi || "").slice(0, 40),
            detail: String(item.detail || "").slice(0, 240),
            grammarTag: String(item.grammarTag || "Geral").slice(0, 80),
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, errPath);
    }
  }
}

/**
 * Pulls the user's cloud profile, SRS records, and error logs from Firestore.
 */
export async function pullCloudState(uid: string): Promise<CloudPullResult> {
  const profilePath = `users/${uid}/sync/profile`;
  const profileRef = doc(db, "users", uid, "sync", "profile");

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  if (!profileSnap.exists()) {
    return { found: false };
  }

  const data = profileSnap.data();

  // Pull SRS records (bounded with limit + ownerId filter)
  const srsMap: Record<string, SRSRecord> = {};
  const srsPath = `users/${uid}/srs`;
  try {
    const srsSnap = await getDocs(
      query(
        collection(db, "users", uid, "srs"),
        where("ownerId", "==", uid),
        limit(250)
      )
    );
    srsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.hanzi === "string") {
        srsMap[d.hanzi] = {
          hanzi: d.hanzi,
          status: d.status,
          intervalDays: Number(d.intervalDays ?? 1),
          easeFactor: Number(d.easeFactor ?? 2.5),
          repetitions: Number(d.repetitions ?? 0),
          nextReviewAt: Number(d.nextReviewAt ?? Date.now()),
          lastReviewedAt: Number(d.lastReviewedAt ?? Date.now()),
        };
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, srsPath);
  }

  // Pull error logs
  const errorLogs: ErrorLogEntry[] = [];
  const errPath = `users/${uid}/errors`;
  try {
    const errSnap = await getDocs(
      query(
        collection(db, "users", uid, "errors"),
        where("ownerId", "==", uid),
        limit(50)
      )
    );
    errSnap.forEach((docSnap) => {
      const d = docSnap.data();
      errorLogs.push({
        id: docSnap.id,
        category: d.category || "exam",
        hanzi: d.hanzi || "",
        detail: d.detail || "",
        grammarTag: d.grammarTag || "",
        createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, errPath);
  }

  return {
    found: true,
    pinyinMode: data.pinyinMode as PinyinMode,
    profilePatch: {
      estimatedHSK: Number(data.estimatedHSK ?? 1.0),
      targetHSK: Number(data.targetHSK ?? 1) as HSKLevel,
      onboardingCompleted: Boolean(data.onboardingCompleted),
      hasCompletedOnboarding: Boolean(data.tutorialSeen),
      tutorialSeen: Boolean(data.tutorialSeen),
      streakDays: Number(data.streakDays ?? 0),
      lastStudyDate: String(data.lastStudyDate || ""),
      toneColorsEnabled: Boolean(data.toneColorsEnabled ?? true),
      speechRate: (data.speechRate === 0.75 || data.speechRate === 1.15
        ? data.speechRate
        : 1.0) as 0.75 | 1.0 | 1.15,
      skills: data.skills ?? {
        listening: 0,
        reading: 0,
        writing: 0,
        characters: 0,
        vocabulary: 0,
      },
      weakPoints: Array.isArray(data.weakPoints) ? data.weakPoints : [],
      lastActivity: {
        title: String(data.lastActivityTitle || "Comece sua 1ª lição de HSK 1"),
        subtitle: "Salvo na nuvem",
        route: (data.lastActivityRoute || "hanzi") as AppRoute,
        updatedAt: Date.now(),
      },
      appBlocker: {
        enabled: Array.isArray(data.blockedPackages) && data.blockedPackages.length > 0,
        dailyGoalType: data.dailyGoalType === "exam" ? "exam" : "lessons",
        dailyGoalTarget: Number(data.dailyGoalTarget ?? 3),
        dailyGoalCompleted: Number(data.dailyGoalCompleted ?? 0),
        dailyGoalDate: String(
          data.dailyGoalDate || new Date().toISOString().slice(0, 10)
        ),
        blockedPackages: Array.isArray(data.blockedPackages)
          ? data.blockedPackages
          : ["com.google.android.youtube", "com.google.android.apps.bard"],
        usagePermissionGranted: false,
        accessibilityPermissionGranted: false,
      },
    },
    srsMap,
    errorLogs,
  };
}

/**
 * Resets a logged-in user's Firestore profile back to zeroed defaults and removes
 * persisted SRS & error log documents so progress reset stays consistent across devices.
 */
export async function resetCloudUserProgress(
  uid: string,
  freshProfile: AdaptiveProfile,
  pinyinMode: PinyinMode
): Promise<void> {
  await pushLocalStateToCloud(uid, {
    profile: freshProfile,
    pinyinMode,
    srsMap: {},
    errorLogs: [],
  });

  const collectionsToClear = ["srs", "errors"] as const;
  for (const colName of collectionsToClear) {
    try {
      const snap = await getDocs(
        query(
          collection(db, "users", uid, colName),
          where("ownerId", "==", uid),
          limit(250)
        )
      );
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
    } catch {
      // Non-fatal if offline or collection already empty
    }
  }
}
