// This module and wng-apocrypha each work alone, and share their weapon traits. The other tests for the pair are in wng-apocrypha.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { root } from "./packs.mjs";

const other = join(root, "..", "wng-apocrypha", "scripts", "TGInitialisation.js");
const skip = existsSync(other) ? false : "wng-apocrypha is not installed beside this module, or has no scripts";

test("the weapon traits are the same file in both modules", { skip }, () => {
  const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  assert.equal(read(join(root, "scripts", "TGInitialisation.js")), read(other), "copy the file to the other module");
});
