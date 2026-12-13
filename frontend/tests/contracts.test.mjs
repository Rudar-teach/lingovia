import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

test("Dashboard and Session TypeScript contracts include account_id, demo, and completion summary fields", () => {
  const apiSource = fs.readFileSync(path.join(root, "lib", "api.ts"), "utf8");
  assert.match(apiSource, /account_id\?:\s*string/);
  assert.match(apiSource, /demo\?:\s*boolean/);
  assert.match(apiSource, /daily_xp\?:\s*number/);
  assert.match(apiSource, /goal\?:\s*number/);
  assert.match(apiSource, /next_skill\?:\s*string\s*\|\s*null/);
  assert.match(apiSource, /timed_board\?:/);
  assert.match(apiSource, /mode\?:\s*"normal"\s*\|\s*"timed"\s*\|\s*"legendary"/);
});

test("Static export ships all core pages after build", () => {
  const outDir = path.join(root, "out");
  for (const rel of [
    "index.html",
    "learn/index.html",
    "field/index.html",
    "guides/index.html",
    "policies/index.html",
    "pack/index.html",
  ]) {
    assert.equal(
      fs.existsSync(path.join(outDir, rel)),
      true,
      `Expected ${rel} in static export`,
    );
  }
});
