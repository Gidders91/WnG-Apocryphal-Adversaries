// The packs that Foundry loads hold exactly what the sources say, so nobody forgets "npm run pack".
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { extractPack } from "@foundryvtt/foundryvtt-cli";
import yaml from "js-yaml";
import { root } from "./packs.mjs";

// Key order and Foundry's own "_stats" do not matter
const plain = (value) => {
  if (Array.isArray(value)) return value.map(plain);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).filter((key) => key !== "_stats").sort().map((key) => [key, plain(value[key])]));
};

for (const { name, path } of JSON.parse(readFileSync(join(root, "module.json"), "utf8")).packs) {
  test(`${name} is up to date`, async () => {
    // Work on a copy, because opening a pack changes its files
    const copy = mkdtempSync(join(tmpdir(), "packs-"));
    try {
      cpSync(join(root, path), join(copy, "pack"), { recursive: true });
      await extractPack(join(copy, "pack"), join(copy, "out"), { yaml: false, log: false });
      const packed = new Map(readdirSync(join(copy, "out")).map((file) => {
        const document = JSON.parse(readFileSync(join(copy, "out", file), "utf8"));
        return [document._key, document];
      }));
      const sources = join(root, "src", "packs", name);
      const files = readdirSync(sources).filter((file) => file.endsWith(".yml"));
      for (const file of files) {
        const source = yaml.load(readFileSync(join(sources, file), "utf8"));
        assert.deepEqual(plain(packed.get(source._key)), plain(source), `${file}: run "npm run pack"`);
      }
      assert.equal(packed.size, files.length);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });
}
