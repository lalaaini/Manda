import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_NATIVE_API_BASE_URL,
  normalizeApiBaseUrl,
  resolveApiUrl,
} from "./apiConfig";

test("normalizeApiBaseUrl allows HTTPS remote hosts and local HTTP loopback, rejects insecure remote HTTP and metadata hosts", () => {
  assert.equal(
    normalizeApiBaseUrl("  https://api.hanziflow.app///  "),
    "https://api.hanziflow.app"
  );
  assert.equal(
    normalizeApiBaseUrl("http://localhost:3000/"),
    "http://localhost:3000"
  );
  assert.equal(
    normalizeApiBaseUrl("http://127.0.0.1:3000/"),
    "http://127.0.0.1:3000"
  );
  // Plaintext remote HTTP must be rejected to prevent MITM interception in APK
  assert.equal(normalizeApiBaseUrl("http://192.168.1.50:3000/"), "");
  assert.equal(normalizeApiBaseUrl("http://insecure.example.com"), "");
  // Metadata hosts & embedded credentials must be rejected
  assert.equal(normalizeApiBaseUrl("https://169.254.169.254/latest/meta-data"), "");
  assert.equal(normalizeApiBaseUrl("https://user:pass@api.hanziflow.app"), "");
  assert.equal(normalizeApiBaseUrl("javascript:alert(1)"), "");
  assert.equal(normalizeApiBaseUrl(""), "");
});

test("resolveApiUrl keeps relative paths on web when no custom base URL is set", () => {
  assert.equal(
    resolveApiUrl("/api/gemini/exam", { isNative: false }),
    "/api/gemini/exam"
  );
  assert.equal(
    resolveApiUrl("api/health", { isNative: false }),
    "/api/health"
  );
});

test("resolveApiUrl uses default cloud backend inside native Capacitor APK", () => {
  assert.equal(
    resolveApiUrl("/api/gemini/exam", { isNative: true }),
    `${DEFAULT_NATIVE_API_BASE_URL}/api/gemini/exam`
  );
});

test("resolveApiUrl prioritizes valid user-stored HTTPS URL over env and default native URL", () => {
  assert.equal(
    resolveApiUrl("/api/gemini/tutor-chat", {
      isNative: true,
      storedBaseUrl: "https://custom.hanziflow.dev/",
      envBaseUrl: "https://env.hanziflow.dev",
    }),
    "https://custom.hanziflow.dev/api/gemini/tutor-chat"
  );
  assert.equal(
    resolveApiUrl("/api/gemini/tutor-chat", {
      isNative: false,
      envBaseUrl: "https://env.hanziflow.dev/",
    }),
    "https://env.hanziflow.dev/api/gemini/tutor-chat"
  );
});
