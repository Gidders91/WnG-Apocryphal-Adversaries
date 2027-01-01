import library from "./library.js";

// The effects in the packs refer to these scripts as [Script.id]. The system
// adds its own scripts the same way. It must be during "init", because Foundry
// prepares the world's actors before "setup".
Hooks.once("init", () => {
  foundry.utils.mergeObject(game.wng.config.effectScripts, library);
});

// The DN of an attack never drops below 1. The system adds range and called shots
// after the scripts, so this has to come after both.
Hooks.on("wrath-and-glory:createRollDialog", (dialog) => {
  if (!dialog.weapon && !dialog.power && !dialog.ability) return;
  const { computeFields } = dialog;
  dialog.computeFields = async function () {
    await computeFields.call(this);
    const { difficulty } = this.fields;
    if (difficulty == null || difficulty >= 1) return;
    this.tooltips.add("difficulty", 1 - difficulty, "Never below 1");
    this.fields.difficulty = 1;
  };
});

// A keyword typed for a placeholder, such as [LEGION] on a Threat, is the one of this module if it has one. The system takes the
// first keyword of that name, which may be another module's rule for player characters: fault 19 in docs/system-faults.txt
Hooks.once("ready", () => {
  const { utility } = game.wng;
  const { getKeywordItem } = utility;
  utility.getKeywordItem = async function (name, system, img) {
    if (["threat", "vehicle"].includes(system?.parent?.actor?.type)) {
      const pack = game.packs.get("wng-apocryphal-adversaries.apocryphal-adversaries-items");
      const index = await pack.getIndex({ fields: ["system.group"] });
      const own = index.find((i) => i.type == "keyword" && i.system.group == system.group && i.name.toUpperCase() == name.trim().toUpperCase());
      if (own) return pack.getDocument(own._id);
    }
    return getKeywordItem.call(this, name, system, img);
  };
});
