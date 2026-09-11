import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { haversine, parseNearby } from "../src/lib/agent";

describe("agent helpers", () => {
  test("haversine: cùng điểm = 0; 1 độ vĩ ≈ 111km", () => {
    assert.equal(haversine(21, 105.8, 21, 105.8), 0);
    const d = haversine(0, 0, 1, 0);
    assert.ok(d > 110 && d < 112, `got ${d}`);
  });

  test("parseNearby: default radius 10 / limit 20", () => {
    assert.deepEqual(parseNearby(new URLSearchParams("lat=21&lng=105.8")), {
      lat: 21, lng: 105.8, radius: 10, limit: 20,
    });
  });

  test("parseNearby: clamp radius 100, limit 50; rác → default", () => {
    assert.deepEqual(parseNearby(new URLSearchParams("lat=21&lng=105.8&radius=999&limit=999")), {
      lat: 21, lng: 105.8, radius: 100, limit: 50,
    });
    assert.deepEqual(parseNearby(new URLSearchParams("lat=21&lng=105.8&radius=abc&limit=xyz")), {
      lat: 21, lng: 105.8, radius: 10, limit: 20,
    });
  });

  test("parseNearby: thiếu lat/lng → error", () => {
    assert.ok("error" in parseNearby(new URLSearchParams("lng=105.8")));
  });
});
