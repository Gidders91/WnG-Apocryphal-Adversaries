import library from "./library.js";

// The effects in the packs refer to these scripts as [Script.id]. The system
// adds its own scripts the same way during "init".
Hooks.once("setup", () => {
  foundry.utils.mergeObject(game.wng.config.effectScripts, library);
});
