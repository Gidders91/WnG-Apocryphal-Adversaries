Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "bane": "Bane",
    });
    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "bane": "<p>Bane(X) This weapon is especially effective against a specific type of target. A Bane weapon replaces X with a single Keyword or Species. For these purposes, VEHICLE is counted as a Keyword. When used to make an attack against targets of that species or with that Keyword, the weapon inflicts +2 ED.</p>",
    });
    game.wng.config.traitEffects.bane = {
        name: "Bane",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: "args.fields.ed.value += 2;",
                    label: "Bane",
                    trigger: "dialog",
                    options: {
                        hideScript: `
let trait = args.weapon?.system.traits.list.find(t => t.name == "bane");
if (!args.target || !trait?.rating) return true;
let x = trait.rating.toUpperCase();
return !(args.target.hasKeyword(x)
    || args.target.system.species?.name?.toUpperCase() == x
    || args.target.system.bio?.species?.toUpperCase() == x
    || (x == "VEHICLE" && args.target.type == "vehicle"));`,
                        activateScript: `
let trait = args.weapon?.system.traits.list.find(t => t.name == "bane");
if (!args.target || !trait?.rating) return false;
let x = trait.rating.toUpperCase();
return (args.target.hasKeyword(x)
    || args.target.system.species?.name?.toUpperCase() == x
    || args.target.system.bio?.species?.toUpperCase() == x
    || (x == "VEHICLE" && args.target.type == "vehicle"));`
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "bane": true
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "beam": "Beam",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "beam": "<p>The weapon fires a focused beam of energy that bores through everything in your path. Each time an attack is made with this weapon, draw a line back from the target of the attack back to the weapon. The Multi-Attack DN penalty for attacks with this weapon is reduced by twice the weapon’s Salvo, in addition to effects from a Salvo attack. Against a Mob, an attack with the weapon scores a number of additional icons equal to the weapon’s Salvo.</p>",
    })

    game.wng.config.traitEffects.beam = {
        name: "Beam",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Reduce what is left of the Multi-Attack penalty after any Spray Shot reduction
                    script: `
let multi = Number(args.context.multi) || 0;
let salvo = Number(args.weapon.system.salvo) || 0;
if (multi <= 1 || salvo <= 0) return;
let penalty = (multi - 1) * 2;
let spray = 0;
if (args.fields.salvo == "sprayShot")
{
    spray = salvo;
    if (args.weapon.system.twinned && salvo >= 2) spray *= 2;
}
let remaining = penalty - Math.min(penalty, spray);
args.fields.difficulty -= Math.min(remaining, salvo * 2);`,
                    label: "Beam",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.weapon?.isRanged || !(args.context.multi > 1);",
                        activateScript: "return args.context.multi > 1;"
                    }
                },
                {
                    script: `
let salvo = Number(this.item?.system.salvo) || 0;
let targets = args.context.targets.map(t => game.scenes.get(t.scene)?.tokens.get(t.token)?.actor || game.actors.get(t.actor)).filter(a => a);
if (salvo > 0 && args.result.isSuccess && targets.some(a => a.system.mob?.value > 0))
{
    args.testData.edit.icons += salvo;
    args.result.success += salvo;
    if (args.isShiftable)
    {
        args.result.shiftsPossible = args._countShifting();
    }
    args.computeDamage();
    args.result.text[this.effect.id] = {
        label: this.effect.name,
        description: "Added " + salvo + " Icon(s)"
    };
}`,
                    label: "Beam (Mob)",
                    trigger: "rollTest",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "beam": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "barrage": "Barrage",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "barrage": "<p>The weapon fires salvoes of explosive ammunition that scatter over a wide area. When this weapon makes a Salvo attack, increase the weapon's Blast rating by the weapon's Salvo value.</p>",
    })

    game.wng.config.salvoOptions = foundry.utils.mergeObject(game.wng.config.salvoOptions, {
        "barrage": "Barrage",
    })

    game.wng.config.traitEffects.barrage = {
        name: "Barrage",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: "if (args.testData.salvo != 'barrage') return;\nlet salvo = Number(this.item.system.salvo) || 0;\nlet blast = Number(this.item.system.traits.has('blast')?.rating) || 0;\nargs.result.blast = blast + salvo;",
                    label: "Barrage",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }

    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "barrage": false
    })
})

Hooks.on("renderWeaponDialog", (app, html) => {
    let el = html instanceof HTMLElement ? html : html?.[0];
    if (!el) return;
    if (app.weapon?.system.traits.has("barrage")) return;
    el.querySelector('select[name="salvo"] option[value="barrage"]')?.remove();
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "bomb": "Bomb",
    });
    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "bomb": "<p>This weapon is designed to be dropped from above. After moving, as an attack, a flying character or the gunner of a FLYER vehicle, equipped with a bomb can drop it at any point they passed above during their movement. All attacks are made as though at short range.</p>",
    });
    game.wng.config.traitEffects.bomb = {
        name: "Bomb",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Same offset the core scripts use to treat an attack as Short Range
                    script: `
if (args.fields.range == "long") args.fields.difficulty -= 2;
args.fields.pool += 1;`,
                    label: "Bomb (Short Range)",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.weapon?.isRanged || args.fields.range == 'short';",
                        activateScript: "return args.weapon?.isRanged && args.fields.range != 'short';"
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "bomb": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "cacophony": "Cacophony",
    });
    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "cacophony": "<p>Cacophony weapons use destructive wavelengths of sound to tear targets apart, and it is nigh-impossible to hide from them. Attacks with a Cacophony weapon ignore cover bonuses to defence.</p>",
    });
    game.wng.config.traitEffects.cacophony = {
        name: "Cacophony",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: `
if (args.target.statuses.has("fullCover")) args.fields.difficulty -= 2;
else if (args.target.statuses.has("halfCover")) args.fields.difficulty -= 1;`,
                    label: "Target In Cover",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.target?.statuses.has('fullCover') && !args.target?.statuses.has('halfCover');",
                        activateScript: "return args.target?.statuses.has('fullCover') || args.target?.statuses.has('halfCover');",
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "cacophony": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "careful": "Careful",
    });
    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "careful": "<p>A Careful Weapon requires precision and care to wield and cannot easily be used to make multiple rapid attacks. A Careful Weapon cannot be used to make a Multi-Attack.</p>",
    });
    game.wng.config.traitEffects.careful = {
        name: "Careful",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: "args.fields.difficulty += 99;",
                    label: "Careful",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.context.multi;",
                        activateScript: "return args.context.multi > 1;"
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "careful": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "corrupting": "Corrupting",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "corrupting": "<p>This weapon directs the corrupting power of the Warp. For each Exalted Icon rolled on the weapon’s damage roll, the target gains 1 Corruption.</p>",
    })

    game.wng.config.traitEffects.corrupting = {
        name: "Corrupting",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // args.actor is the damaged actor. Agents and Threats both have system.corruption; Vehicles do not
                    script: `
let exalted = args.damageRoll?.result.dice.filter(d => d.result == 6).length || 0;
if (!exalted || args.actor.system.corruption == undefined) return;
args.updateObj["system.corruption.current"] = args.actor.system.corruption.current + exalted;
args.report.breakdown.push("<strong>" + this.effect.name + "</strong>: +" + exalted + " Corruption");`,
                    label: "Corrupting",
                    trigger: "applyDamage",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "corrupting": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "fleshbane": "Fleshbane",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "fleshbane": "<p>The weapon is deadly to flesh and blood with even the slightest scratch. The weapon’s base damage is increased by the target’s Toughness. This has no effect against Vehicles.</p>",
    })

    game.wng.config.traitEffects.fleshbane = {
        name: "Fleshbane",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    label: "Targeting flesh",
                    script: "args.fields.damage += args.target.system.attributes.toughness.total;",
                    trigger: "dialog",
                    options: {
                        hideScript : "return !args.target || args.target.type == 'vehicle';",
                        activateScript : "return args.target && args.target.type != 'vehicle';"
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "fleshbane": false
    })    
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "gas": "Gas",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "gas": "<p>A Gas weapon deploys clouds of aerosolised or gaseous chemical agents.\nTo use a Gas weapon, make a Ballistic Skill test to target a specific location; if it hits, that is where the gas emerges, filling the blast area and affecting creatures within. The gas dissipates over time, reducing the Blast Rating by 2 at the end of each round. Strong winds may make the gas dissipate more quickly, at GM’s discretion.\nCharacters wearing a rebreather or a void suit, or armour which includes such features, automatically succeed at any tests required to resist Gas weapon’s effects, as are creatures which do not need to breathe, such as unliving automata, NECRONS, or DAEMONS, or creatures impervious to chemical weapons like TYRANIDS.</p>",
    })

    game.wng.config.traitEffects.gas = {
        name: "Gas",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "gas": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "grav": "Grav",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "grav": "<p>Grav weaponry turn their targets’ own mass against them.\nThe weapon gains additional ED equal to half the target’s Resilience, and the target is Staggered until the end of its next turn if they suffer any wounds or shock from the attack.</p>",
    })

    game.wng.config.traitEffects.grav = {
        name: "Grav",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: "args.fields.ed.value += Math.ceil(args.target.system.combat.resilience.total / 2);",
                    label: "Grav",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.target;",
                        activateScript: "return !!args.target;"
                    }
                },
                {
                    // args.actor is the damaged actor
                    script: `
if ((args.wounds || args.shock || args.mortal) && !args.actor.hasCondition("staggered"))
{
    await args.actor.addCondition("staggered");
}`,
                    label: "Staggered",
                    trigger: "applyDamage",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "grav": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "haywire": "Haywire",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "haywire": "<p>Haywire weapons generate destructive electromagnetic pulses. When attacking a vehicle or mechanical foe, roll a number of d6 equal to the trait’s rating. Each Icon inflicts a Mortal Wound.</p>",
    })

    game.wng.config.traitEffects.haywire = {
        name: "Haywire",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // args.actor is the damaged actor. Add or remove keywords here to change what counts as mechanical
                    script: `
let mechanical = ["ADEPTUS MECHANICUS", "BATTLESUIT", "CYBORG", "DAEMON ENGINE", "DARK MECHANICUM", "DREADNOUGHT", "DRONE", "HERETEK",
    "KAN", "NECRON", "QUESTOR MECHANICUS", "ROBOT", "SERVITOR", "SKITARII", "VEHICLE"];
let rating = Number(this.item.system.traits.has("haywire")?.rating) || 0;
if (!rating || (args.actor.type != "vehicle" && !args.actor.hasKeyword(mechanical))) return;

let roll = await new Roll(rating + "dp").roll();
let icons = roll.dice[0].results.reduce((total, die) => total + die.value, 0);
roll.toMessage(this.script.getChatData());
if (icons > 0)
{
    args.modifiers.mortal.push({label: this.effect.name, value: icons});
}`,
                    label: "Haywire",
                    trigger: "preApplyDamage",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "haywire": true
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "hunTR": "HunTR",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "hunTR": "<p>HunTR weapons contain auto-calibration and grav-stabilisation systems which make them precise at any range.\nHunTR weapons do not suffer any penalty for being fired at Long Range.</p>",
    })

    game.wng.config.traitEffects.hunTR = {
        name: "HunTR",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    label: "HunTR - Long Range",
                    script: "args.fields.difficulty -= 2;",
                    trigger: "dialog",
                    options: {
                        hideScript : "return args.fields.range != 'long';",
                        activateScript : "return args.fields.range == 'long';"
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "hunTR": false
    })    
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "indirect": "Indirect",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "indirect": "<p>The weapon can be fired at enemies which are not visible to the bearer, adding +2 to the DN. Enemies attacked indirectly do not receive any bonus to Defence for being in cover.</p>",
    })

    game.wng.config.traitEffects.indirect = {
        name : "Indirect",
        system : {
            transferData : {
                documentType : "Item",
            },
            scriptData : [
                {
                    label: "Indirect",
                    script: "let indirect = 2;\nif (args.target?.statuses?.has(\"fullCover\")) indirect = 0;\nelse if (args.target?.statuses?.has(\"halfCover\")) indirect = 1;\n\nargs.fields.difficulty += indirect;",
                    trigger: "dialog",
                    options: {
                        hideScript : "return !args.weapon",
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "indirect": false
    })    
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "luminagen": "Luminagen",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "luminagen": "<p>Phosphor weapons illuminate their targets with a searing light.\nA character hit by a Luminagen weapon cannot benefit from being in cover until the start of their next turn.</p>",
    })

    game.wng.config.traitEffects.luminagen = {
        name: "Luminagen",
        type: "base",
        system: {
            transferData: {
                type: "damage",
                documentType: "Actor",
            },
            scriptData: [
                {
                    // Targeter: runs in the dialog of anyone attacking the illuminated actor (this.actor).
                    // The flag stops two Luminagen hits removing cover twice
                    script: `
if (args.flags.luminagen) return;
args.flags.luminagen = true;
if (this.actor.statuses.has("fullCover")) args.fields.difficulty -= 2;
else if (this.actor.statuses.has("halfCover")) args.fields.difficulty -= 1;`,
                    label: "Luminagen - Ignore Cover",
                    trigger: "dialog",
                    options: {
                        targeter: true,
                        hideScript: "return !args.weapon || (!this.actor.statuses.has('fullCover') && !this.actor.statuses.has('halfCover'));",
                        activateScript: "return true;"
                    }
                },
                {
                    script: "this.effect.delete();",
                    label: "Expire",
                    trigger: "startTurn",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "luminagen": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "mortal": "Mortal",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "mortal": "<p>The weapon deals horrific, deadly wounds that are nigh-impossible to withstand. For each Exalted Icon you roll on the weapon's ED, you inflict X Mortal Wounds, in addition to any damage the attack inflicts.</p>",
    })

    game.wng.config.traitEffects.mortal = {
        name: "Mortal",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // X may be a number or a dice formula (e.g. 1d3)
                    script: `
let trait = this.item.system.traits.has("mortal");
let exalted = args.damageRoll?.result.dice.filter(i => i.result == 6).length || 0;
if (!trait || !exalted) return;

let rating = trait.rating || "1";
let mortal = 0;

if (Number.isNumeric(rating))
{
    mortal = exalted * Number(rating);
}
else
{
    let formula = Array(exalted).fill("(" + rating + ")").join(" + ");
    let roll = await new Roll(formula).evaluate();
    await roll.toMessage({
        flavor: this.effect.name + " (" + exalted + " Exalted Icon" + (exalted > 1 ? "s" : "") + ")",
        speaker: { alias: this.actor?.name }
    });
    mortal = roll.total;
}

if (mortal > 0)
{
    args.modifiers.mortal.push({ label: this.effect.name, value: mortal });
}`,
                    label: "Mortal",
                    trigger: "preApplyDamage",
                }
            ]
        }
    }

    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "mortal": true
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "nemesis": "Nemesis",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "nemesis": "<p>Nemesis weapons are created to be bane to daemons.\nDAEMONS may not roll Determination to negate wounds or mortal wounds inflicted by Nemesis weapons.</p>",
    })

    game.wng.config.traitEffects.nemesis = {
        name: "Nemesis",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // args.actor is the damaged actor
                    script: `
if (args.actor.hasKeyword("DAEMON"))
{
    args.allowDetermination = false;
    args.mortalDetermination = false;
}`,
                    label: "Nemesis",
                    trigger: "preApplyDamage",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "nemesis": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "overwhelming": "Overwhelming",
    });
    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "overwhelming": "<p>The weapon can batter past even the most proficient defence. When you make an attack with an Overwhelming weapon, the target does not benefit from the Parry trait of any of their weapons or the Defence bonus from Shields.</p>",
    });
    game.wng.config.traitEffects.overwhelming = {
        name: "Overwhelming",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Mirrors the core automation: Parry trait +1 DN per equipped Parry weapon (melee),
                    // Blademaster +Rank DN when an equipped weapon has Parry in its source data (melee).
                    // Shields add their rating to Defence
                    script: `
let target = args.target;
let reduction = 0;
if (args.weapon.isMelee)
{
    reduction += target.itemTypes.weapon.filter(w => w.system.isEquipped && w.traitList.parry).length;

    let blademaster = target.itemTypes.talent.some(t => t.name.toLowerCase() == "blademaster");
    if (blademaster && target.items.filter(i => i.system.isEquipped).some(i => i.flags.hasParry))
    {
        reduction += Number(target.system.advances?.rank) || 0;
    }
}
reduction += target.itemTypes.armour
    .filter(a => a.equipped && a.traitList.shield)
    .reduce((total, a) => total + (Number(a.rating) || 0), 0);
args.fields.difficulty -= reduction;`,
                    label: "Overwhelming",
                    trigger: "dialog",
                    options: {
                        hideScript: "return !args.target || (!args.target.itemTypes.weapon.some(w => w.equipped && w.traitList.parry) && !args.target.itemTypes.armour.some(a => a.equipped && a.traitList.shield));",
                        activateScript: "return !!args.target;"
                    }
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "overwhelming": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "paired": "Paired",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "paired": "<p>The weapon is designed to be used in a pair—two weapons of that type, one in each hand.\nWhen a character makes an attack while wielding both weapons in a pair, either count it as a Simultaneous Strike (as per the talent) or reduce the DN of a multiattack by 2. If you have the Signature Weapon talent, you may apply it to both weapons in a pair.</p>",
    })

    game.wng.config.traitEffects.paired = {
        name: "Paired",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "paired": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "reaping": "Reaping",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "reaping": "<p>The weapon is intended to scythe through groups of foes. When you make a Multi-Attack with this weapon, the DN increases by +1 per additional target, rather than +2.</p>",
    })

    game.wng.config.traitEffects.reaping = {
        name : "Reaping",
        system : {
            transferData : {
                documentType : "Item",
            },
            scriptData : [
                {
                    label: "Reaping",
                    script: "args.fields.difficulty -= (args.context.multi - 1);",
                    trigger: "dialog",
                    options: {
                        hideScript : "return !args.context.multi;",
                        activateScript : "return args.context.multi > 1;",
                    }
                }
            ]
        }
    }

    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "reaping": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "recharge": "Recharge",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "recharge": "<p>The weapon’s rate of fire is slowed by a need to recharge or cool down after use.\nWhen a Recharge weapon has been used to attack, it may not be used to attack again during the next round of combat.</p>",
    })

    game.wng.config.traitEffects.recharge = {
        name: "Recharge",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "recharge": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "sustained": "Sustained",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "sustained": "<p>The weapon is well-suited for delivering attack after attack.\nFor each Exalted Icon rolled when you make an attack with this weapon, you may roll one additional attack die. These additional dice cannot themselves generate additional dice.</p>",
    })

    game.wng.config.traitEffects.sustained = {
        name: "Sustained",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "sustained": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "tearing": "Tearing",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "tearing": "<p>The weapon rips and tears at their enemies, inflicting horrific wounds.\nWhen you roll for damage with this weapon, you may re-roll any number of ED.</p>",
    })

    game.wng.config.traitEffects.tearing = {
        name: "Tearing",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "tearing": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "tesla": "Tesla",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "tesla": "<p>The weapon fires arcs of crackling lightning, leaping from foe to foe.\nWhen you shift Exalted Icons from a successful attack, you may shift Exalted Icons to hit enemies within 3m of an existing target as well as the main target, using the weapon’s normal damage and AP. Each Exalted Icon shifted may only be used to hit additional enemies or to gain +ED, not both.</p>",
    })

    game.wng.config.traitEffects.tesla = {
        name: "Tesla",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "tesla": false
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "unreliable": "Unreliable",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "unreliable": "<p>The weapon is prone to misfires, malfunctions, and mishaps.\nAn Unreliable X weapon suffers a Complication if its Wrath Die rolls equal to or less than X: that is, a weapon with Unreliable (2) will suffer a Complication if the Wrath die rolls 1 or 2.</p>",
    })

    game.wng.config.traitEffects.unreliable = {
        name: "Unreliable",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Same approach as the core Old Reliable script, in reverse: set the Complication flag after the roll
                    script: `
let rating = Number(this.item.system.traits.has("unreliable")?.rating) || 0;
let wrath = args.result.dice.find(d => d.isWrath && d.result <= rating);
if (wrath && !args.result.isWrathComplication)
{
    args.result.isWrathComplication = true;
    args.result.text[this.effect.id] = {label: this.effect.name, description: "Wrath Die rolled " + wrath.result + ": Complication"};
}`,
                    label: "Unreliable",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "unreliable": true
    })
})
Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "volatile": "Volatile",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "volatile": "<p>The weapon’s power is barely-contained, and it can be harmful to an unwary wielder.\nIf you suffer a Complication when wielding this weapon, you immediately suffer X Mortal Wounds. X may either be a static value, or it may be a die roll, such as d3 or d6. If a Volatile weapon has the Blast trait, then a Complication inflicts X Mortal Wounds to all creatures within the weapon’s Blast rating, centred on the wielder.</p>",
    })

    game.wng.config.traitEffects.volatile = {
        name: "Volatile",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Modelled on the core Supercharge trait. Also checks Unreliable itself,
                    // because the two scripts may run in either order on the same weapon
                    script: `
let rating = String(this.item.system.traits.has("volatile")?.rating || "").trim();
if (!rating) return;
let unreliable = Number(this.item.system.traits.has("unreliable")?.rating) || 0;
let complication = args.result.isWrathComplication || args.result.dice.some(d => d.isWrath && d.result <= unreliable);
if (!complication) return;

let mortal = Number(rating);
if (!Number.isNumeric(rating))
{
    let roll = await new Roll(rating.replace(/^d/i, "1d")).roll();
    await roll.toMessage(this.script.getChatData({flavor: this.effect.name}));
    mortal = roll.total;
}
let blast = Number(this.item.system.traits.has("blast")?.rating) || 0;
let description = "Received " + mortal + " Mortal Wounds";

// Each member of a Mob has 1 Wound (Core p.324), so a Mob loses members instead
if (this.actor.isMob)
{
    let killed = Math.min(this.actor.mob, Math.ceil(blast / 2) || 1);
    await this.actor.update({"system.mob.value": this.actor.mob - killed});
    if (!this.actor.mob) await this.actor.addCondition("dead");
    description = "Lost " + killed + " of the Mob";
}
else await this.actor.applyDamage(0, {mortal});

// With Blast, everyone else within the Blast rating of the wielder suffers the same result
let wielder = this.actor.getActiveTokens()[0];
if (blast && wielder && game.users.activeGM)
{
    let metres = t => Math.hypot(t.center.x - wielder.center.x, t.center.y - wielder.center.y) / canvas.grid.size * canvas.grid.distance;
    let tokens = canvas.tokens.placeables.filter(t => t.actor && t.actor != this.actor && t.actor.type != "vehicle"
        && !t.actor.hasCondition("dead") && metres(t) <= blast);
    if (tokens.length)
    {
        warhammer.apps.SocketHandlers.call("volatileBlast", {tokens: tokens.map(t => t.document.uuid), mortal, blast});
    }
    description += ". Everyone within " + blast + " m suffers " + mortal + " Mortal Wounds";
}
args.result.text[this.effect.id] = {label: this.effect.name, description};`,
                    label: "Volatile",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "volatile": true
    })

    // Runs on the GM's client, because a player can't damage tokens they don't own
    warhammer.apps.SocketHandlers.register({
        async volatileBlast({ tokens, mortal, blast }) {
            let hit = [];
            for (let uuid of tokens) {
                let token = await fromUuid(uuid);
                let actor = token.actor;
                if (actor.isMob) {
                    // A Blast hits half its rating in Mob members (Core p.208)
                    let killed = Math.min(actor.mob, Math.ceil(blast / 2));
                    await actor.update({ "system.mob.value": actor.mob - killed });
                    if (!actor.mob) await actor.addCondition("dead");
                    hit.push(`${token.name} (${killed} of the Mob)`);
                }
                else {
                    await actor.applyDamage(0, { mortal }, { token });
                    hit.push(token.name);
                }
            }
            ChatMessage.create({ content: `<p><strong>Volatile</strong>: ${mortal} Mortal Wounds to ${hit.join(", ")}</p>`, whisper: [game.user.id] });
        }
    });
})

Hooks.on("setup", () => {

    // Core p.209: the Condition is imposed "if it deals a Wound". X may list several, e.g. Inflict (Poisoned 5, Pinned).
    // args.actor is the damaged actor
    let inflict = `
let addConditions = async (actor, rating) =>
{
    for (let [, name, value] of rating.matchAll(/([a-z ]*[a-z])\\s*(\\d+)?/gi))
    {
        await actor.addCondition(name.toLowerCase().replaceAll(" ", ""), value ? {"wrath-and-glory": {value: Number(value)}} : {});
    }
}`;
    let onWound = rating => `${inflict}
let wounds = args.modifiers.wounds.reduce((total, mod) => total + mod.value, args.wounds + args.mortal);
if (wounds > 0) await addConditions(args.actor, ${rating});`;

    // The system's own Inflict script is an empty placeholder
    game.wng.config.traitEffects.inflict = {
        name: "Inflict",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: onWound(`this.item.system.traits.has("inflict").rating`),
                    label: "Inflict Condition",
                    trigger: "applyDamage",
                },
                {
                    // A weapon that does no damage, such as a Webber, never reaches Apply Damage. Its Condition lands on a hit
                    script: `${inflict}
let damage = this.item.system.damage;
if (!args.result.isSuccess || damage.base || damage.dice || damage.ed.base || damage.ed.dice) return;
for (let token of args.targetTokens)
{
    if (token.actor?.isOwner) await addConditions(token.actor, this.item.system.traits.has("inflict").rating);
}`,
                    label: "Inflict Condition (No Damage)",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }

    // Core p.209: a Flamer counts as Inflict (On Fire). The system's own script asks for "onFire", but the id is "onfire"
    game.wng.config.traitEffects.flamer = {
        name: "Flamer",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // The Death Guard's Plague Weapons poison their target instead
                    script: `if (this.item.actor?.itemTypes.talent.some(t => t.name == "Plague Weapons")) return;\n` + onWound(`"On Fire"`),
                    label: "On Fire",
                    trigger: "applyDamage",
                }
            ]
        }
    }
})

Hooks.on("setup", () => {

    // Rolls a Blast rating written as dice, e.g. Blast (2d6)
    game.wng.config.traitEffects.blast = {
        name: "Blast",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: `
let rating = this.item.system.traits.has("blast").rating;
if (Number.isNumeric(rating) || !Roll.validate(rating)) return;
let roll = await new Roll(rating).roll();
await roll.toMessage(this.script.getChatData({flavor: this.effect.name}));
args.result.blast = roll.total;
if (args.testData.salvo == "barrage") args.result.blast += Number(this.item.system.salvo) || 0;`,
                    label: "Roll Blast",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }
})

Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "gauss": "Gauss",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "gauss": "<p>For each Exalted Icon rolled on an ED with a Gauss weapon, roll one additional ED. These additional ED may not themselves generate additional ED.</p>",
    })

    game.wng.config.traitEffects.gauss = {
        name: "Gauss",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    // Runs after the ED are rolled and before they are added up
                    script: `
let dice = args.roll.damageData.dice;
let exalted = dice.filter(d => d.result == 6).length;
if (!exalted) return;
let roll = await new Roll(exalted + "dp").roll();
await roll.toMessage(this.script.getChatData({flavor: this.effect.name}));
for (let die of roll.dice[0].results)
{
    dice.push({...die, index: dice.length});
}`,
                    label: "Extra ED",
                    trigger: "computeDamage",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "gauss": false
    })
})

Hooks.on("setup", () => {

    game.wng.config.weaponTraits = foundry.utils.mergeObject(game.wng.config.weaponTraits, {
        "markerlight": "Markerlight",
        "guided": "Guided",
    })

    game.wng.config.traitDescriptions = foundry.utils.mergeObject(game.wng.config.traitDescriptions, {
        "markerlight": "<p>A successful attack inflicts one instance of the Marked condition on the target. A ranged attack against a Marked character gains +2 bonus dice. One instance is removed when a T’AU EMPIRE weapon makes a ranged attack against the character, and all of them at the end of its turn.</p>",
        "guided": "<p>When the Marked condition is placed on a target, you may spend 1 Ruin to fire a single weapon with this Trait as a Free Action, with a Ballistic Skill of 10 (which includes the +2 for the target being Marked).</p>",
    })

    game.wng.config.traitEffects.markerlight = {
        name: "Markerlight",
        type: "base",
        system: {
            transferData: {
                documentType: "Item",
            },
            scriptData: [
                {
                    script: `
if (!args.result.isSuccess) return;
let marked = {
    name: "Marked",
    img: this.item.img,
    system: {
        transferData: {type: "document", documentType: "Actor"},
        scriptData: [
            {
                // Runs in the attacker's dialog. Several instances still give only +2. It is ticked for T'au
                // attackers, and left for the GM to tick for anyone else
                label: "Marked",
                trigger: "dialog",
                script: "args.fields.pool += 2;",
                options: {
                    targeter: true,
                    hideScript: "return !args.weapon?.isRanged || args.weapon.traitList.markerlight || this.actor.effects.find(e => e.name == 'Marked') != this.effect;",
                    activateScript: "return args.actor.itemTypes.keyword.some(k => /^t.au\\\\b/i.test(k.name));",
                    submissionScript: "if (args.actor.itemTypes.keyword.some(k => /^t.au empire/i.test(k.name)) || [...args.actor.allApplicableEffects()].some(e => e.name.startsWith('Unifying Influence'))) this.effect.delete();"
                }
            },
            {
                label: "End of Turn",
                trigger: "endTurn",
                script: "this.effect.delete();"
            }
        ]
    }
};
for (let token of args.targetTokens)
{
    await token.actor?.applyEffect({effectData: [marked]});
}`,
                    label: "Mark the Target",
                    trigger: "rollWeaponTest",
                }
            ]
        }
    }
    game.wng.config.traitHasRating = foundry.utils.mergeObject(game.wng.config.traitHasRating, {
        "markerlight": false,
        "guided": false
    })
})
