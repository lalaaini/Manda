import Dexie, { type Table } from "dexie";
import {
  AdaptiveProfile,
  ErrorLogEntry,
  HanziItem,
  PinyinMode,
  SRSRecord,
} from "../types";

export interface KVRow {
  key: string;
  value: unknown;
  updatedAt: number;
}

class HanziFlowDB extends Dexie {
  kv!: Table<KVRow, string>;
  srs!: Table<SRSRecord, string>;
  errorLogs!: Table<ErrorLogEntry, string>;

  constructor() {
    super("HanziFlowLocalDB");
    this.version(1).stores({
      kv: "&key, updatedAt",
      srs: "&hanzi, status, nextReviewAt, lastReviewedAt",
      errorLogs: "&id, category, hanzi, createdAt",
    });
  }
}

export const localDb = new HanziFlowDB();

const LEGACY_KEYS = {
  profile: "hanziflow_profile_v1",
  srs: "hanziflow_srs_v1",
  pinyin: "hanziflow_pinyin_mode_v1",
  customHanzi: "hanziflow_custom_hanzi_v1",
};

function readLegacyLocalStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function clearLegacyLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of Object.values(LEGACY_KEYS)) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore restricted storage mode
  }
}

export interface PersistedLocalState {
  profile: AdaptiveProfile | null;
  pinyinMode: PinyinMode | null;
  customHanzi: HanziItem[] | null;
  srsMap: Record<string, SRSRecord> | null;
  errorLogs: ErrorLogEntry[];
}

/**
 * Loads all learner state from IndexedDB via Dexie.js.
 * Automatically migrates legacy localStorage records on first run so zero data is lost.
 */
export async function loadPersistedState(): Promise<PersistedLocalState> {
  try {
    const [profileRow, pinyinRow, customHanziRow, srsRows, errorRows] =
      await Promise.all([
        localDb.kv.get("profile"),
        localDb.kv.get("pinyinMode"),
        localDb.kv.get("customHanzi"),
        localDb.srs.toArray(),
        localDb.errorLogs.orderBy("createdAt").reverse().limit(100).toArray(),
      ]);

    let profile = (profileRow?.value as AdaptiveProfile | undefined) ?? null;
    let pinyinMode = (pinyinRow?.value as PinyinMode | undefined) ?? null;
    let customHanzi = (customHanziRow?.value as HanziItem[] | undefined) ?? null;
    let srsMap: Record<string, SRSRecord> | null = null;

    if (srsRows.length > 0) {
      srsMap = {};
      for (const rec of srsRows) {
        srsMap[rec.hanzi] = rec;
      }
    }

    // One-time seamless migration from legacy localStorage if IndexedDB is empty
    const now = Date.now();
    if (!profile) {
      const legacyProfile = readLegacyLocalStorage<AdaptiveProfile>(LEGACY_KEYS.profile);
      if (legacyProfile) {
        profile = legacyProfile;
        await localDb.kv.put({ key: "profile", value: legacyProfile, updatedAt: now });
      }
    }
    if (!pinyinMode) {
      const legacyPinyin = readLegacyLocalStorage<PinyinMode>(LEGACY_KEYS.pinyin);
      if (legacyPinyin) {
        pinyinMode = legacyPinyin;
        await localDb.kv.put({ key: "pinyinMode", value: legacyPinyin, updatedAt: now });
      }
    }
    if (!customHanzi) {
      const legacyCustom = readLegacyLocalStorage<HanziItem[]>(LEGACY_KEYS.customHanzi);
      if (legacyCustom) {
        customHanzi = legacyCustom;
        await localDb.kv.put({ key: "customHanzi", value: legacyCustom, updatedAt: now });
      }
    }
    if (!srsMap) {
      const legacySRS = readLegacyLocalStorage<Record<string, SRSRecord>>(LEGACY_KEYS.srs);
      if (legacySRS && Object.keys(legacySRS).length > 0) {
        srsMap = legacySRS;
        await localDb.srs.bulkPut(Object.values(legacySRS));
      }
    }

    // Remove legacy plaintext localStorage copies once migrated to IndexedDB
    clearLegacyLocalStorage();

    return {
      profile,
      pinyinMode,
      customHanzi,
      srsMap,
      errorLogs: errorRows,
    };
  } catch (err) {
    console.warn("IndexedDB load fallback:", err);
    return {
      profile: null,
      pinyinMode: null,
      customHanzi: null,
      srsMap: null,
      errorLogs: [],
    };
  }
}

export async function saveProfileToDB(profile: AdaptiveProfile): Promise<void> {
  await localDb.kv.put({ key: "profile", value: profile, updatedAt: Date.now() });
}

export async function savePinyinModeToDB(mode: PinyinMode): Promise<void> {
  await localDb.kv.put({ key: "pinyinMode", value: mode, updatedAt: Date.now() });
}

export async function saveCustomHanziToDB(items: HanziItem[]): Promise<void> {
  await localDb.kv.put({ key: "customHanzi", value: items, updatedAt: Date.now() });
}

export async function bulkSaveSRSToDB(srsMap: Record<string, SRSRecord>): Promise<void> {
  const list = Object.values(srsMap);
  if (list.length === 0) return;
  await localDb.srs.bulkPut(list);
}

export async function saveSRSRecordToDB(record: SRSRecord): Promise<void> {
  await localDb.srs.put(record);
}

export async function addErrorLogToDB(entry: ErrorLogEntry): Promise<void> {
  await localDb.errorLogs.put(entry);
}

export async function bulkSaveErrorLogsToDB(entries: ErrorLogEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await localDb.errorLogs.bulkPut(entries);
}

export async function getActiveAccountUid(): Promise<string | null> {
  try {
    const row = await localDb.kv.get("activeAccountUid");
    return typeof row?.value === "string" && row.value.length > 0
      ? row.value
      : null;
  } catch {
    return null;
  }
}

export async function setActiveAccountUid(uid: string | null): Promise<void> {
  try {
    if (uid) {
      await localDb.kv.put({
        key: "activeAccountUid",
        value: uid,
        updatedAt: Date.now(),
      });
    } else {
      await localDb.kv.delete("activeAccountUid");
    }
  } catch {
    // Ignore storage errors
  }
}

export async function clearAllLocalDB(): Promise<void> {
  clearLegacyLocalStorage();
  await Promise.all([
    localDb.kv.clear(),
    localDb.srs.clear(),
    localDb.errorLogs.clear(),
  ]);
}
