// Umbral Entities (Drukhari PDF p.39), by the maintainer
// Turns the "In Area of Shadow" effect on or off as its token moves or the lighting changes, which adds Tier to Resilience.
// Works for any actor with that effect. Runs on the GM's client, for the scene the GM is viewing.
Hooks.once("ready", () => {

    const SHADOW = 0.5; // The darkness level from which a place without a light counts as shadow

    let litScenes = new Set(); // Scenes that used lighting at the last check

    // Global Illumination shows the map, but is not a light source
    let isLamp = source => source != canvas.environment.globalLightSource;

    let inShadow = token => {
        let point = token.document.getCenterPoint(token.document._source); // Final position, not mid-animation
        if (canvas.effects.testInsideDarkness(point)) return true;
        return canvas.effects.getDarknessLevel(point) >= SHADOW && !canvas.effects.testInsideLight(point, { condition: isLamp });
    };

    let checkShadows = foundry.utils.debounce(() => {
        if (!canvas.ready || !game.users.activeGM?.isSelf) return;

        // No darkness and no lights: the scene doesn't use lighting, so leave it to the button on the talent.
        // If it did use lighting until now, day has come: end the effect first
        let usesLighting = canvas.environment.darknessLevel || canvas.scene.lights.size;
        if (usesLighting) litScenes.add(canvas.scene.id);
        else if (!litScenes.delete(canvas.scene.id)) return;

        for (let token of canvas.tokens.placeables) {
            let effects = token.actor?.items.contents.flatMap(item => item.effects.contents) || [];
            let shadow = effects.find(effect => effect.name == "In Area of Shadow");
            if (shadow && shadow.disabled == Boolean(usesLighting && inShadow(token))) {
                shadow.update({ disabled: !shadow.disabled });
            }
        }
    }, 100);

    for (let hook of ["canvasReady", "createToken", "updateToken", "lightingRefresh"]) {
        Hooks.on(hook, checkShadows);
    }
    checkShadows();
});
