import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidAndroidPackageName,
  sanitizeImportedBackup,
} from "./securityValidators";

test("isValidAndroidPackageName accepts standard Android package IDs and rejects malformed/injection strings", () => {
  assert.equal(isValidAndroidPackageName("com.google.android.youtube"), true);
  assert.equal(isValidAndroidPackageName("com.netflix.mediaclient"), true);
  assert.equal(isValidAndroidPackageName("invalid"), false);
  assert.equal(isValidAndroidPackageName("com..bad"), false);
  assert.equal(isValidAndroidPackageName("com.evil;rm -rf /"), false);
  assert.equal(isValidAndroidPackageName("<script>alert(1)</script>"), false);
});

test("sanitizeImportedBackup strips prototype-pollution keys and clamps out-of-range values", () => {
  const maliciousJson = JSON.stringify({
    profile: {
      estimatedHSK: 99,
      targetHSK: -5,
      streakDays: 999999,
      skills: { listening: 500, reading: -10, writing: 50, characters: 10, vocabulary: 20 },
      appBlocker: {
        enabled: true,
        dailyGoalTarget: 999,
        blockedPackages: [
          "com.google.android.youtube",
          "invalid package; drop",
          "<img src=x onerror=alert(1)>",
        ],
      },
    },
    pinyinMode: "malicious_mode",
    srsMap: JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"bad":1},"你好":{"hanzi":"你好","status":"mastered","intervalDays":99999,"easeFactor":99,"repetitions":5,"nextReviewAt":1000,"lastReviewedAt":1000}}'
    ),
  });

  const res = sanitizeImportedBackup(maliciousJson);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.profile.estimatedHSK, 9);
  assert.equal(res.data.profile.targetHSK, 1);
  assert.equal(res.data.profile.streakDays, 10000);
  assert.equal(res.data.profile.skills?.listening, 100);
  assert.equal(res.data.profile.skills?.reading, 0);
  assert.deepEqual(res.data.profile.appBlocker?.blockedPackages, [
    "com.google.android.youtube",
  ]);
  assert.equal(res.data.pinyinMode, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.srsMap ?? {}, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.srsMap ?? {}, "constructor"), false);
  assert.equal(res.data.srsMap?.["你好"]?.intervalDays, 3650);
  assert.equal(res.data.srsMap?.["你好"]?.easeFactor, 4.0);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test("sanitizeImportedBackup rejects oversized payloads over 512 KB", () => {
  const huge = "a".repeat(600 * 1024);
  const res = sanitizeImportedBackup(huge);
  assert.equal(res.ok, false);
});
