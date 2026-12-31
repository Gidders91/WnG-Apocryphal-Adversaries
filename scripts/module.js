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
