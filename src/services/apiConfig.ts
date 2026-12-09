const API_BASE_STORAGE_KEY = "hanziflow_api_base_url";

export const DEFAULT_NATIVE_API_BASE_URL =
  "https://ais-pre-6fxzaa4ah4ozrp4ijuzv2b-334326489.us-west2.run.app";

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1" || lower === "[::1]";
}

function isBlockedMetadataOrPrivateIp(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "169.254.169.254" || lower === "metadata.google.internal") {
    return true;
  }
  return false;
}

/**
 * Normalizes and validates an API base URL.
 * Enforces HTTPS for all remote hosts; permits HTTP only on local loopback for development.
 * Rejects cloud metadata endpoints, embedded credentials, and non-HTTP(S) schemes.
 */
export function normalizeApiBaseUrl(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed || trimmed.length > 256) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "";
  }

  if (parsed.username || parsed.password) {
    return "";
  }

  if (isBlockedMetadataOrPrivateIp(parsed.hostname)) {
    return "";
  }

  if (parsed.protocol === "https:") {
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
  }

  if (parsed.protocol === "http:" && isLoopbackHost(parsed.hostname)) {
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
  }

  return "";
}

export interface ResolveApiUrlOptions {
  isNative: boolean;
  storedBaseUrl?: string | null;
  envBaseUrl?: string | null;
  defaultNativeBaseUrl?: string;
}

export function resolveApiUrl(
  path: string,
  options: ResolveApiUrlOptions
): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const stored = normalizeApiBaseUrl(options.storedBaseUrl);
  if (stored) {
    return `${stored}${cleanPath}`;
  }

  const envUrl = normalizeApiBaseUrl(options.envBaseUrl);
  if (envUrl) {
    return `${envUrl}${cleanPath}`;
  }

  if (options.isNative) {
    const fallback = normalizeApiBaseUrl(
      options.defaultNativeBaseUrl ?? DEFAULT_NATIVE_API_BASE_URL
    );
    if (fallback) {
      return `${fallback}${cleanPath}`;
    }
  }

  return cleanPath;
}

export function getStoredApiBaseUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeApiBaseUrl(window.localStorage.getItem(API_BASE_STORAGE_KEY));
  } catch {
    return "";
  }
}

export function setStoredApiBaseUrl(rawUrl: string): string {
  const normalized = normalizeApiBaseUrl(rawUrl);
  if (typeof window !== "undefined") {
    try {
      if (normalized) {
        window.localStorage.setItem(API_BASE_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(API_BASE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}
