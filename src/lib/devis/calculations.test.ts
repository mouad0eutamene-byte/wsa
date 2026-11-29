import test from "node:test";
import assert from "node:assert/strict";
import {
  calcKitchenLine,
  calcOpeningLine,
  calcVoletLine,
  formatSize,
  inputFromMeters,
  metersFromInput,
} from "./calculations";

test("window bars + glass", () => {
  const result = calcOpeningLine({
    widthM: 1.2,
    heightM: 1.3,
    quantity: 1,
    barsAlongWidth: 4,
    barsAlongHeight: 6,
    barPrice: 1350,
    fillPricePerM2: 1500,
  });
  assert.equal(Math.round(result.widthBars), 6480);
  assert.equal(Math.round(result.heightBars), 10530);
  assert.equal(Math.round(result.fill), 2340);
  assert.equal(Math.round(result.lineTotal), 19350);
});

test("kitchen three lines allow zero", () => {
  const result = calcKitchenLine({
    bottomM: 3,
    topM: 2,
    doubleurM: 0,
    bottomPrice: 35000,
    topPrice: 30000,
    doubleurPrice: 15000,
  });
  assert.equal(result.bottomTotal, 105000);
  assert.equal(result.topTotal, 60000);
  assert.equal(result.doubleurTotal, 0);
  assert.equal(result.lineTotal, 165000);
});

test("volet area pricing", () => {
  const result = calcVoletLine({
    widthM: 2,
    heightM: 1.5,
    quantity: 1,
    pricePerM2: 4000,
  });
  assert.equal(result.areaM2, 3);
  assert.equal(result.lineTotal, 12000);
});

test("dimension unit cm ↔ m", () => {
  assert.equal(metersFromInput(120, "cm"), 1.2);
  assert.equal(metersFromInput(1.2, "m"), 1.2);
  assert.equal(inputFromMeters(1.2, "cm"), 120);
  assert.equal(formatSize(1.2, 1.3, "cm"), "120 × 130 سم");
  assert.equal(formatSize(1.2, 1.3, "m"), "1.2 × 1.3 م");
});
