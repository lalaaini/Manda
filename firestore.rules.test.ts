import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rulesText = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve("firebase-blueprint.json"), "utf8")
);

test("firestore.rules enforces Eight Pillars and covers all blueprint collections", () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /isValidId\(/);
  assert.match(rulesText, /isValidSyncProfile\(/);
  assert.match(rulesText, /isValidSRSItem\(/);
  assert.match(rulesText, /isValidErrorLog\(/);
  assert.match(rulesText, /hasProfileParent\(/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /resource\.data\.ownerId == request\.auth\.uid/);

  for (const collectionPath of Object.keys(blueprint.firestore)) {
    assert.ok(
      rulesText.includes(`match ${collectionPath}`),
      `Missing match block for ${collectionPath}`
    );
  }
});

test("Dirty Dozen invariants: blueprint enforces strict field bounds", () => {
  const profileProps = blueprint.entities.UserSyncProfile.properties;
  assert.equal(profileProps.ownerId.maxLength, 128);
  assert.equal(profileProps.lastActivityTitle.maxLength, 140);
  assert.equal(blueprint.entities.UserSRSItem.properties.hanzi.maxLength, 24);
  assert.equal(blueprint.entities.UserErrorLog.properties.detail.maxLength, 240);
});
