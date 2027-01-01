// node --test supabase/tests/distance.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { distanceKm } from "../functions/_shared/distance.ts";

const oldSite = { lat: "5.105400", lng: "-1.286300" };
const newSite = { lat: 5.1168, lng: -1.2842 };

test("measures between two campus places", () => {
  assert.ok(Math.abs(distanceKm(oldSite, newSite) - 1.289) < 0.01);
  assert.equal(distanceKm(oldSite, newSite), distanceKm(newSite, oldSite));
});
test("is zero at the same place", () => assert.equal(distanceKm(oldSite, oldSite), 0));
test("gives null when a place has no location, so the zone estimate is used", () => {
  for (const missing of [null, undefined, {}, { lat: null, lng: null }, { lat: 5.1, lng: null }, { lat: "x", lng: 1 }]) {
    assert.equal(distanceKm(missing, newSite), null);
    assert.equal(distanceKm(newSite, missing), null);
  }
});
