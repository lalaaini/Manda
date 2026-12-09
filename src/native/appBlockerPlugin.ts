import { Capacitor, registerPlugin } from "@capacitor/core";

export interface AppBlockerPermissionStatus {
  usageAccessGranted: boolean;
  accessibilityEnabled: boolean;
  isNativeAndroid: boolean;
}

export interface AppBlockerRulePayload {
  enabled: boolean;
  blockedPackages: string[];
  dailyGoalCompleted: boolean;
  goalSummaryPt: string;
}

export interface AppBlockerPluginContract {
  checkPermissions(): Promise<AppBlockerPermissionStatus>;
  requestUsageAccessPermission(): Promise<{ opened: boolean }>;
  requestAccessibilityPermission(): Promise<{ opened: boolean }>;
  syncBlockRules(options: AppBlockerRulePayload): Promise<{ synced: boolean }>;
}

const NativeAppBlocker = registerPlugin<AppBlockerPluginContract>("AppBlocker");

export const DEFAULT_BLOCKABLE_APPS: Array<{
  packageName: string;
  label: string;
  category: string;
}> = [
  {
    packageName: "com.google.android.youtube",
    label: "YouTube",
    category: "Vídeo",
  },
  {
    packageName: "com.google.android.apps.bard",
    label: "Google Gemini",
    category: "IA",
  },
  {
    packageName: "com.instagram.android",
    label: "Instagram",
    category: "Social",
  },
  {
    packageName: "com.zhiliaoapp.musically",
    label: "TikTok",
    category: "Vídeo",
  },
  {
    packageName: "com.twitter.android",
    label: "X (Twitter)",
    category: "Social",
  },
];

export function isAndroidNativeRuntime(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function checkAppBlockerPermissions(): Promise<AppBlockerPermissionStatus> {
  if (!isAndroidNativeRuntime()) {
    return {
      usageAccessGranted: false,
      accessibilityEnabled: false,
      isNativeAndroid: false,
    };
  }
  try {
    return await NativeAppBlocker.checkPermissions();
  } catch {
    return {
      usageAccessGranted: false,
      accessibilityEnabled: false,
      isNativeAndroid: true,
    };
  }
}

export async function requestUsageAccess(): Promise<boolean> {
  if (!isAndroidNativeRuntime()) return false;
  try {
    const res = await NativeAppBlocker.requestUsageAccessPermission();
    return Boolean(res.opened);
  } catch {
    return false;
  }
}

export async function requestAccessibilityAccess(): Promise<boolean> {
  if (!isAndroidNativeRuntime()) return false;
  try {
    const res = await NativeAppBlocker.requestAccessibilityPermission();
    return Boolean(res.opened);
  } catch {
    return false;
  }
}

export async function syncNativeAppBlockerRules(
  payload: AppBlockerRulePayload
): Promise<boolean> {
  if (!isAndroidNativeRuntime()) return false;
  try {
    const res = await NativeAppBlocker.syncBlockRules(payload);
    return Boolean(res.synced);
  } catch {
    return false;
  }
}
