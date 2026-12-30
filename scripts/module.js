import library from "./library.js";

// The effects in the packs refer to these scripts as [Script.id]. The system
// adds its own scripts the same way. It must be during "init", because Foundry
// prepares the world's actors before "setup".
Hooks.once("init", () => {
  foundry.utils.mergeObject(game.wng.config.effectScripts, library);
});
