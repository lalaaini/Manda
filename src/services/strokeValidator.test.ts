import test from "node:test";
import assert from "node:assert/strict";
import {
  computeBrushWidth,
  mapHanziCoordToCanvas,
  resamplePath,
  validateUserStroke,
} from "./strokeValidator";

test("computeBrushWidth varies stroke thickness with stylus pressure", () => {
  const light = computeBrushWidth({
    pressure: 0.15,
    pointerType: "pen",
    velocityPxPerMs: 0.5,
  });
  const heavy = computeBrushWidth({
    pressure: 0.92,
    pointerType: "pen",
    velocityPxPerMs: 0.5,
  });
  assert.ok(heavy > light * 2, `Expected heavy (${heavy}) > 2x light (${light})`);
});

test("mapHanziCoordToCanvas maps MakeMeAHanzi Y-up coordinates into Canvas Y-down space", () => {
  const topLeft = mapHanziCoordToCanvas(0, 900, 280, 20);
  const bottomRight = mapHanziCoordToCanvas(1024, -124, 280, 20);
  assert.equal(Math.round(topLeft.x), 20);
  assert.equal(Math.round(topLeft.y), 20);
  assert.equal(Math.round(bottomRight.x), 260);
  assert.equal(Math.round(bottomRight.y), 260);
});

test("validateUserStroke accepts matching left-to-right horizontal stroke and rejects reversed stroke", () => {
  const target = [
    { x: 40, y: 140 },
    { x: 140, y: 140 },
    { x: 240, y: 140 },
  ];

  const goodStroke = [
    { x: 45, y: 138 },
    { x: 142, y: 142 },
    { x: 235, y: 141 },
  ];
  const reversedStroke = [
    { x: 235, y: 140 },
    { x: 140, y: 140 },
    { x: 45, y: 140 },
  ];
  const wrongPositionStroke = [
    { x: 45, y: 40 },
    { x: 140, y: 40 },
    { x: 235, y: 40 },
  ];

  const resGood = validateUserStroke(goodStroke, target, 280);
  assert.equal(resGood.valid, true);
  assert.ok(resGood.score >= 80);

  const resRev = validateUserStroke(reversedStroke, target, 280);
  assert.equal(resRev.valid, false);

  const resWrong = validateUserStroke(wrongPositionStroke, target, 280);
  assert.equal(resWrong.valid, false);
});

test("resamplePath returns exact point count", () => {
  const pts = resamplePath(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    16
  );
  assert.equal(pts.length, 16);
  assert.equal(Math.round(pts[15].x), 100);
});
