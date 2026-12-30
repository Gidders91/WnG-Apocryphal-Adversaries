// The same check as "npm run report", but in Foundry: loads every Threat and prepares each of its tests, first
// as the dialog opens and then with each option ticked. It rolls nothing, saves nothing and opens no window.
//
//   1. npm run report      writes tests/expected.json, the numbers to compare with
//   2. In a test world, target a token that is not a Threat's own, and run in the browser console:
//      await (await import("/modules/wng-apocryphal-adversaries/tests/live.js")).default()
const MODULE = "wng-apocryphal-adversaries";
const STATISTICS = ["defence", "resilience", "resolve", "conviction", "passiveAwareness"];

// Every number in the dialog's fields that is not a number
const broken = (fields, path = "") => Object.entries(fields ?? {}).flatMap(([key, value]) =>
  value && typeof value === "object" ? broken(value, `${path}${key}.`) : Number.isNaN(value) ? [path + key] : []);

// "only" limits the check to Threats with that text in their name
export default async function check(only = "") {
  const expected = await (await fetch(`/modules/${MODULE}/tests/expected.json`)).json();
  const problems = new Set();
  let where = "loading";
  const report = (text) => problems.add(`${where}: ${text}`);

  // The system catches most script errors and writes them to the console
  const { error } = console;
  console.error = (...args) => { report(args.map((a) => a?.message ?? a).filter((a) => typeof a === "string").join(" ").slice(0, 300)); error(...args); };
  const rejected = (event) => report(event.reason?.message ?? event.reason);
  window.addEventListener("unhandledrejection", rejected);

  try {
    for (const [name, count] of Object.entries(expected.packs)) {
      const pack = game.packs.get(`${MODULE}.${name}`);
      where = name;
      const documents = await pack.getDocuments();
      if (documents.length !== count) report(`${documents.length} of ${count} loaded`);
      for (const document of documents) {
        where = document.name;
        if (!document.name.includes(only)) continue;
        for (const [, id] of JSON.stringify(document.toObject()).matchAll(/\[Script\.(\w{16})\]/g)) {
          if (!game.wng.config.effectScripts[id]) report(`script ${id} does not exist`);
        }
        if (document.type === "threat") await checkThreat(document, expected.threats[document.id]);
      }
    }
  } finally {
    console.error = error;
    window.removeEventListener("unhandledrejection", rejected);
  }
  console.log(problems.size ? [...problems].join("\n") : "No problems found");
  return [...problems];

  async function checkThreat(actor, numbers) {
    for (const key of STATISTICS) {
      const { total } = actor.system.combat[key];
      if (total !== numbers[key]) report(`${key} is ${total}, expected ${numbers[key]}`);
    }

    // Stop where the system would open the dialog, and hand it over instead
    actor._setupTest = async (Dialog, Test, data, context, options) => {
      const setup = await Dialog.setupData(data, actor, context, options);
      return new Dialog(setup.data, setup.fields, setup.context);
    };
    const determination = numbers.determination + numbers.tierDice * game.settings.get("wrath-and-glory", "tier");
    const tests = [
      ["Determination", () => actor.setupGenericTest("determination")],
      ["Fear", () => actor.setupGenericTest("fear")],
      ["Corruption", () => actor.setupGenericTest("corruption")],
      ...actor.itemTypes.weapon.map((i) => [i.name, () => actor.setupWeaponTest(i)]),
      ...actor.itemTypes.psychicPower.map((i) => [i.name, () => actor.setupPowerTest(i)]),
    ];
    for (const [name, open] of tests) {
      where = `${actor.name}, ${name}`;
      try {
        const dialog = await open();
        await dialog._prepareContext({});
        for (const field of broken(dialog.fields)) report(`${field} is not a number`);
        if (name === "Determination" && dialog.fields.pool !== determination) report(`${dialog.fields.pool} dice, expected ${determination}`);

        const offered = dialog.data.scripts.flatMap((s, index) => (s.isHidden || s.isActive ? [] : [index]));
        for (const index of offered) {
          where = `${actor.name}, ${name}, ${dialog.data.scripts[index].Label}`;
          dialog.selectedScripts = [index];
          await dialog._prepareContext({});
          for (const field of broken(dialog.fields)) report(`${field} is not a number`);
        }
      } catch (problem) {
        report(problem.message);
      }
    }
  }
}
