// Reads the pack sources and the script library for the tests.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import yaml from "js-yaml";
import library from "../scripts/library.js";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const MODULE = "wng-apocryphal-adversaries";
export { library };

const read = (pack) => {
  const dir = join(root, "src", "packs", `apocryphal-adversaries-${pack}`);
  return readdirSync(dir)
    .filter((file) => file.endsWith(".yml") && !file.startsWith("_"))
    .map((file) => yaml.load(readFileSync(join(dir, file), "utf8")));
};
// The folders of a compendium, each with the path that leads to it: "Necrons / Cryptek Arcana"
export function folders(pack) {
  const dir = join(root, "src", "packs", `apocryphal-adversaries-${pack}`);
  const all = readdirSync(dir).filter((file) => file.startsWith("_Folder_")).map((file) => yaml.load(readFileSync(join(dir, file), "utf8")));
  const path = ({ name, folder }) => (folder ? `${path(all.find((f) => f._id === folder))} / ${name}` : name);
  return all.map((f) => ({ ...f, path: path(f) }));
}
export const threats = read("threats");
export const items = read("items");

const find = (list, name, what) => {
  const found = list.filter((entry) => entry.name === name);
  if (!found.length) throw new Error(`no ${what} called ${name}`);
  return found[0];
};
export const threat = (name) => find(threats, name, "threat");
export const item = (name, owner) => find(owner ? threat(owner).items : items, name, "item");

// Every picture of an entry: its own, its token's, and those of its items and effects
export const pictures = ({ img, prototypeToken, items = [], effects = [] }) =>
  [img, prototypeToken?.texture?.src, ...[...items, ...effects].flatMap(pictures)].filter(Boolean);

// "[Script.id]" stands for a script in the library. The system's own scripts are not known here
export const code = (script) =>
  (script ?? "").replace(/^\[Script\.(\w{16})\]$/, (whole, id) => library[id] ?? `/* system script ${id} */`);

const AsyncFunction = (async () => {}).constructor;
export const run = (script, context, args = {}) => new Function("args", code(script)).call(context, args);
export const runAsync = (script, context, args = {}) => new AsyncFunction("args", code(script)).call(context, args);

// One script of an item, found by its label
export function script(from, label) {
  const scripts = from.effects.flatMap((effect) => effect.system.scriptData);
  const found = label ? scripts.find((s) => s.label === label) : scripts[0];
  if (!found) throw new Error(`${from.name} has no script "${label}"`);
  return found;
}
