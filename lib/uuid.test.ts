// Run: npx tsx --test lib/uuid.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isUuid } from "./uuid";

test("isUuid accepts full uuids only", () => {
  assert.equal(isUuid("ad1ae250-7182-41b4-9b64-0822ef700926"), true);
  assert.equal(isUuid("AD1AE250-7182-41B4-9B64-0822EF700926"), true);
  for (const bad of ["3f40a4d", "17", "d43dbd6a-", "265e128d-ac13-4001-a009-6f3493a", "", "city-torchlight-procession", null, undefined]) {
    assert.equal(isUuid(bad), false, String(bad));
  }
});
