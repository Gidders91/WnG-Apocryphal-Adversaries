# Live testing

The plan for testing this module in Foundry, and the record of what was found. `npm test` only runs the scripts
against a stand-in. Foundry decides.

**Confirmed in play so far:** On Fire and Marked apply. Rounds 1 to 7 passed on 30 December 2026 (Foundry 14.370,
W&G 8.3.0, Tier 1). The other fixes from the first session have not been tested live.
The fixes from the sweep were tested on 31 December 2026, see the end of this file.

## Set up

1. Pull `automation-phase-1` with Foundry closed: `git restore packs`, `git clean -fd packs`, `git pull`.
2. `npm install`, `npm test`, `npm run report`. The last one writes `tests/expected.json` for round 1.
3. Open a **test world**, never the campaign world. Check `game.world.id` before changing anything.
4. Switch on `wng-core`, `wng-apocrypha`, `wng-xenos`, `wng-cos` and this module. Switch off the older
   `tg-aoa-*` modules, and everything that changes rolls, effects or tokens. The world must have no scripts of its own
   (`game.world.scripts` and `game.world.esmodules`). One in `test-world` switched off the shield bonus.
5. Make a scene with a player character's token (an Agent, average size) and a vehicle's token.

Import a Threat from the console, so that it is always the current version:

```js
let pack = game.packs.get("wng-apocryphal-adversaries.apocryphal-adversaries-threats");
let actor = await game.actors.importFromCompendium(pack, pack.index.getName("Slugga Boy")._id);
```

Then set its token to Hostile. The system makes every imported Threat Neutral (`system-faults.txt`), and allies and enemies
are told apart by that.

## Round 1: every Threat, automatically

`tests/live.js` loads all Threats and items, compares the statistics with the ones `npm test` uses, and prepares every
weapon, power, Determination, Fear and Corruption test, with each option ticked in turn. It rolls and saves nothing.
Target the player character's token, then run in the browser console:

```js
await (await import("/modules/wng-apocryphal-adversaries/tests/live.js")).default()
```

It returns the list of problems. Run it again with the vehicle targeted. Pass part of a name to check fewer Threats:
`.default("Slugga")`. If it reports the same problem hundreds of times, doubt the check first.

For the 27 vehicles, a printed Threat is pilot and gunner. The check compares their Defence, Resilience, Wounds, Speed and
Manoeuvrability, and the dice, damage, ED, AP, Salvo and range of every weapon.

**Result, 30 December 2026:** no problems, with an agent and with a vehicle targeted. The vehicles were added afterwards. One
fault: the Skyray's Velocity Tracker was never offered to its crew. It is on the weapons now.

## Rounds 2 to 7: by hand

One Threat stands for each mechanism. If it works there, it should work for all that use it. "T" is the game's Tier.

| # | Threat | Do | Expect | Result |
| --- | --- | --- | --- | --- |
| **2** | **Sheets and tokens** | | | |
| 2.1 | Slugga Boy | Open the sheet | Choppa: 8 damage, +3 ED, AP -1 | Pass |
| 2.2 | Slugga Boy, Squigosaur, Warbike ov da Aporkalypse | Drop on the scene | 1, 2 and 3 squares wide, scale 1 | Pass |
| 2.3 | Autarch | Unequip the Force Shield | Defence 8 becomes 5, Resilience 12 becomes 9 | Pass. Back to 8 and 12 when equipped again |
| **3** | **Options in the dialog** | | | |
| 3.1 | Legionary | Roll Resolve, Fear | Space Marine Implants ticked, 4 dice. The sheet shows Resolve 3 | Pass |
| 3.2 | Neurothrope | Roll Determination | Warp Field ticked, 12 dice. The sheet shows 6 | Pass |
| 3.3 | Blightlord Terminator | Roll Determination | Cataphractii Field Generator ticked, 9 dice. The sheet shows 7 | Pass |
| 3.4 | Slugga Boy | Slugga at Short range | Dakka! Dakka! Dakka! ticked, 7 dice: Ballistic Skill 4, and 1 each for Short range, Dakka! and the Waaagh! trait | Pass. The plan said 6, without the trait |
| 3.5 | Loota Boy | Deffgun, Full Auto, Medium range | A message "Salvo 1d3", and that many more dice | Pass. At Short range the roll counts twice, for Dakka! as well |
| 3.6 | Vindicare Assassin | Exitus Longrifle with Hellfire ticked | The attack has Fleshbane and Mortal (1d3) | Pass. Damage 12 became 19 against Toughness 7, and one 6 on the ED gave 3 Mortal Wounds |
| **4** | **Damage** | | | |
| 4.1 | Plague Marine | Hit with the Plague Knife | Poisoned with its number (3), and Plague Weapons. 1d3 Mortal Wounds when the target's turn starts | Pass. Curing the poison ends it |
| 4.2 | Plague Marine | GM Ruin 5. Damage an enemy at 3m, then at 10m | Resilience -1 at 3m only. No "getActiveTokens" error at either | Pass. One Determination die fewer at 3m only, as well |
| 4.3 | Archon | Damage him, and let some of it through Determination (9 dice) | The Shadow Field comes off, Resilience 12 becomes 8, the next Determination has 3 dice | Pass. The field holds when Determination absorbs everything |
| 4.4 | Dark Apostle | Hit him with an AP -3 weapon | Resilience 13. AP is ignored, because the Sigil is invulnerable | Pass. Without the Sigil, AP -3 counts |
| **5** | **Effects on others** | | | |
| 5.1 | Legionary Aspiring Champion | Target a Legionary, use "Swear a Dark Pact" | Four boons to choose from. Both get it, until the Champion's next turn | Pass. Duration changed after the test, and tested again. Sharing is now limited to Command the Damned and Exalted Pact: a Dark Apostle keeps his to himself |
| 5.2 | Castellan | Click the icon of Take Aim!, give it to Cadian Shock Troops | They have the effect until the Castellan's next turn | Pass. +1 die and AP -1. A Legionary is refused |
| 5.3 | Pathfinder Shas'la | Hit with the Markerlight, then open the attack dialog of a Legionary and of a Breacher Shas'la | Marked: +2 dice, offered to the Legionary, ticked for the Breacher. His attack uses it up | Pass |
| 5.4 | Archon with Ancient Evil (items compendium) | In combat, start an enemy's turn beside him | A DN 3 Fear test for the enemy | Pass. None at 6m |
| 5.5 | Veteran Guardsman | Add the CADIAN keyword, then remove it | Asks to add Born Soldiers. The talent goes with the keyword | Pass |
| 5.6 | Burna Boy as a Mob of 5 | Roll until a Complication | On Fire | Pass. A single Burna Boy does not catch fire |
| 5.7 | Mandrake | Darken the scene, move him into a light and out | Resilience 7 in the light, 7 + T in the dark | Pass. Also with a torch-bearer beside him. The bonus stayed at dawn in a scene without lights: fixed |
| **6** | **Psychic powers** | | | |
| 6.1 | Any PSYKER with Doombolt (items compendium) | Activate it, spend Potency on the chat card | +1 ED on the damage for each | Pass (Changecaster). ED 3, 4, 5, and 5 dice rolled |
| **7** | **Vehicles** | | | |
| 7.1 | Hornet with a Farseer as pilot | Fire the Hornet Pulse Laser, add the Crystal Targeting Matrix, fire again | 3 dice more | Pass. 10, then 13 |
| 7.2 | Hornet | Add Star Engines, switch the effect on | Turbo-Boost (6) becomes (8) | Pass |
| 7.3 | Warbike ov da Aporkalypse with Wazdakka as pilot | Dakkakannons, Full Auto | A message "Salvo 3d3", and that many more dice | Pass. At Short range Dakka! added nothing, because the script asked the bike for the talent instead of Wazdakka: fixed |

## When something fails

1. Write down the Threat, what was done, what was expected, and the console's error. Finish the round first, then
   report all of its faults together.
2. Find the cause: this module's script, the system, another module, or the stand-in. Read the installed system, not memory.
3. Add a test that fails for the same reason, then fix the rule in `src/automation/`.
4. `npm run automate`. If it says "0 sources changed", only a script's text changed: reload the page and try again.
   Threats already in the world use the new script as well.
5. If sources changed, close the world, run `npm run validate` and `npm run pack`, open it, and import the Threat again.
6. Before a commit: close the world and run all four commands of `CLAUDE.md`. Commit no files that Foundry changed in `packs/`.

If the same mechanism is used by other Threats, check the stand-in too: a fault that `npm test` missed means that
`tests/world.mjs` differs from Foundry there.

Faults of W&G 8.3.0 itself are listed at the end of `automation-notes.md`, and those to be fixed elsewhere in `system-faults.txt`. Do not chase those: Determination paid with
global Ruin gives an error, and Mortal Wounds outside an attack do nothing to a Mob.

## After the sweep, 31 December 2026

Tested in `aoa-v9` at Tier 1, with Threats created from the sources, because the packs were not rebuilt yet.

| Test | Observed | Result |
| --- | --- | --- |
| Infantry between two Castellans, Fear | 5 dice with one Castellan and with two, 1 without | Pass |
| Nurgle's Gift, two Plague Marines | Resilience −1 and 1 die less, once. The same with the first one out of range. Nothing with both away | Pass |
| Two Kustom Force Fields | DN +2 and Resilience +2, once | Pass |
| Warbiker | Conviction 2, Resolve 1. The +2 is ticked: 4 and 3 dice | Pass |
| Dark Invigoration | 3 Wounds became 2, a Mob of 5 became 6 | Pass |
| Descending Shadow, Swarming Insects | DN +2 for ranged attacks only, DN −2 for melee attacks only | Pass |
| Burning Terror | Nothing on a 2. On a 1: 1 Mortal Wound and On Fire. A Mob of 5 became 4 | Pass |
| Wave of Sickness | Failed Toughness test: Mortal Wounds and Poisoned 5. Passed: nothing | Pass |
| Dark Hallucinations, with a Complication | Pinned, and the Mob lost a member | Pass |
| Rampant Mutation, Sorcerous Winds, Plague of Rust, Musk of the Warp | Mortal (1) and Corrupting, +1 die, AP −2 became −3 against a vehicle, Resolve −1 | Pass |
| The round ends | Every "this round" effect is gone | Pass |
| Links to the core rules and *Church of Steel* | All 11 open | Pass |

After the rebuild, from the packs, in `aoa-v9` at Tier 1 with no other modules than the six of the setup:

| Test | Observed | Result |
| --- | --- | --- |
| The full check, Gerhart targeted | 0 problems in 601 Threats and 791 items | Pass |
| The full check, the Hammerhead targeted | 0 problems | Pass |
| Links | All 767 lead to an existing entry | Pass |
| Pictures | 8 of 158 did not exist, on 9 Threats, all from upstream. Replaced, see the notes | **Fault**, fixed |
| Fury of Khorne, on a Flesh Hound, a Plaguebearer, a Flamer and an enemy | Only the Flesh Hound gets it. Re-roll on melee attacks, not on ranged | Pass |
| Deluge of Fire, on the same four | Only the Flamer gets it. Re-roll on ranged attacks, not on melee | Pass |
| Insidious Whispers, Wrath die forced | Psychic Mastery and Doombolt: Complication on 1, 2 and 3, none on 4 and 6. None on Awareness | Pass |
| The round ends | All three effects are gone | Pass |
| Drazhar, two Dual Blades, two and three targets | DN 5 became 3, and 6 became 4. The single blade gets nothing | Pass. Two targets were easier than one (DN 4), since ruled out and changed |
| Imotekh dies, Resurrection Protocols | 5 dice. Five 4s heal 5, five 6s heal 10, five 2s leave him dead | Pass |

The lowest DN and the Multi-Attack penalty (commit 53cbd0b), in `aoa-v9`, with fresh Threats from the packs:

| Test | Observed | Result |
| --- | --- | --- |
| The full check, Gerhart and the Hammerhead targeted | 0 problems, missing pictures and a DN below 1 included | Pass |
| 12 attackers with every rule of this kind ticked, on one, two and three targets, Tier 1 and 4 | More targets are never easier than one, and never cost more than the penalty | Pass |
| Infectious Rage and Dual Strike together, Exalted Eightbound with a Reaping weapon | DN 9 with one, two and three targets | Pass |
| Melee on a Prone Poxwalker (Defence 1), by a Wych and by Gerhart | DN 1. The tooltip shows Defence 1, Prone −2, "Never below 1" +2. No Icons is a failure | Pass |
| Smite on a Poxwalker, with a test option of −9 DN | DN 1 | Pass |
| Skarbrand, Slaughter & Carnage (Sweep) | No option. Print (Daemonic Legions p.19) gives the Tier reduction to both profiles, the sheet had it on Strike only | **Fault**, fixed. Not seen in Foundry yet |

Not tested here: an ability with an attack DN of its own.

After the clash review, in `aoa-v9` at Tier 1, 31 December 2026. The packs were not rebuilt yet, so the Threats were made from the new sources:

| Test | Observed | Result |
| --- | --- | --- |
| The full check, Gerhart and the Hammerhead targeted | 0 problems in 601 Threats and 791 items. All 300 weapons with Inflict or Flamer have their effects | Pass, after the Venomthrope's Defence was corrected |
| Plague Knife: Wounds, 1 Shock only, resisted | Poisoned 3, Poisoned 3, nothing. The Condition is ticked on the weapon's sheet | Pass |
| Webber | Button on the card, Restrained 4 | Pass |
| Tyranid Warrior and Termagant | Synapse Creature reaches the Termagant, ends 38m away and returns. Two Warriors: once | Pass |
| Venomthrope | Defence 3, attack DN 5. With a second one 5. A Termagant in half cover: +2 DN in all | Pass |
| Our Archon and the xenos Archon beside a Kabalite Warrior | Keeps "May re-roll 1s" | Pass |
| Slaugth Infiltrator, Bleeding twice at once | Refused, no message | Pass |
| Implants against Bleeding, Implacable against Hindered | Refused. Implacable also ends the Hindered he had | Pass |
| Zoanthrope's power: nobody near, target beside a Prosecutor, himself beside a Culexus as well | DN 5, 8, 9 | Pass |
| DAKKA!, Get Stuck In!, Give it Sum Dakka! | DN 4, Gerhart's Resolve. No Icons is a failure. A vehicle: DN 0, no crash | Pass |
| Core Poxwalker and Plague Marine | Damage arrives, no Condition | Pass |
| Burna, Plague Spewer, Warpflamer, core Flamer | On Fire once, Poisoned 4 only, On Fire, On Fire | Pass |
| Neural Shredder, 20 damage, on a Devilfish and on Gerhart | 4 Mortal Wounds (Resilience 16), 16 (Resolve 4) | Pass |
| Invocations and Harmonic Alignment on a Devilfish | No error, 9 Wounds became 3 | Pass |
| Xenos Fire Warrior beside Aun’Va | Has the aura | Pass |
| Fists of Gork | Strength 5 became 9. The Potency choices are in the list, not spent in this test | Pass |

After the rebuild (commit 9bb0906), from the packs, in `aoa-v9` at Tier 5:

| Test | Observed | Result |
| --- | --- | --- |
| The full check, Gerhart and the Hammerhead targeted | 0 problems in 601 Threats and 791 items | Pass |
| Every test of the table above | The same results as at Tier 1 | Pass |
| Fists of Gork, 3 Potency: twice Strength, once ED | Strength 5 became 11 instead of 9. ED 3 became 4 in melee, a Slugga keeps its own | Pass |
| Da Krunch, no Potency, 2 and 4, every die a 6 | 3, 4 and 5 Mortal Wounds | Pass |
| Warpath, no Potency and 2 | +2 dice, +4 dice | Pass |
| Roar of Mork, no Potency and 2, on an enemy | Fear test DN 3 became 5, and 7 | Pass |
| Hive Fleet: Gorgon | Claws give Poisoned 5, Toxic Lashes 10 instead of 5, a Fleshborer nothing | Pass |
| Every weapon of 74 Threats, which cover the 114 combat scripts that use the Tier, on an Agent, a Mob, a vehicle, two targets and none | 630 attacks, no fault of this module | Pass |

Found: nine rules name a Condition and offered no effect for it, such as Da Krunch. They have one now. Tested in `aoa-v9` at Tier 5, made
from the sources before the rebuild, on an Agent, a Mob of 10 Termagants, a Devilfish and an ally of the attacker:

| Test | Observed | Result |
| --- | --- | --- |
| Da Krunch (Old Zogwort, Weirdboy), once and twice | On the card. Prone, then Staggered as well | Pass |
| Infernal Pacts | A button on the sheet for each. Pinned 3 and On Fire, 1d3 Mortal Wounds, a Mob loses members. The ally is spared | Pass |
| Powers of the C'Tan, all three Shards | Cosmic Fire: On Fire. Seismic Assault: Prone, Restrained. Sky of Falling Stars: Blinded | Pass |
| The same in combat | Restrained and Blinded end with the victim's next turn, Prone stays. An older Restrained stays | Pass |
| Burning Omen, Agility test failed and passed | On Fire, nothing. Mortal Wounds for all but the Avatar, the ally included | Pass |
| Agonise Machine Spirits on an Agent and a Devilfish | Nothing, Restrained | Pass |
| Desecration of Worlds, 1d6 = 6 and 5 | 1 Mortal Wound and Staggered, nothing | Pass |
| Psychic Maelstrom, Strength test failed and passed | Prone and 2 Mortal Wounds for 2 metres, nothing | Pass |
| Phantasmagoria, test failed, 1d6 = 2, 4 and 6 | Terror and Mortal Wounds, Terror and Restrained, Frenzied without Terror | Pass |
| Roadkilla | Prone, 1d3 Mortal Wounds, 1 Ruin from its owner | Pass |

Two faults showed in Foundry only, and are corrected: Terror stayed beside Frenzied, and Roadkilla's effect stayed on the victim.

The six Powers of the C'Tan as items of their own. Tested in `aoa-v9` at Tier 5, made from the sources before the rebuild, on an Agent, a Mob of 10
Termagants and a Devilfish, with real chat cards:

| Test | Observed | Result |
| --- | --- | --- |
| Using each of the six | 1 Ruin each. Roll Damage on every card, Blast on three, the effect on Time's Arrow and Transdimensional Thunderbolt | Pass |
| Antimatter Meteor, 1d3 = 1 | 6 Mortal Wounds: 1 + Tier | Pass |
| Cosmic Fire, Seismic Assault, Sky of Falling Stars | Mortal Wounds with On Fire; Prone and Restrained; Blinded | Pass |
| The last two in combat | Restrained and Blinded end with the victim's next turn, Prone stays | Pass |
| Time's Arrow, 1d6 = 1 and 6 | 11 and 16 against 11 Wounds: does not exceed, ceases to exist | Pass |
| Transdimensional Thunderbolt, others within 5m, 1d6 = 1 and 6 | Nothing, 1 Mortal Wound. The Mob loses a member | Pass |
| Roll Damage of any of them on a Mob | The Conditions arrive, but nobody dies | System fault 16 |

Common rules, Orders, Ritual Effects and Infernal Pacts as items of their own. Tested in `aoa-v9` at Tier 5, made from the sources before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| Castellan and Leontus, sheet | Voice of Command, then their 6 and 18 Orders as Actions, in the printed order | Pass |
| Take Aim! and At All Costs! on Cadian Shock Troops | A button on the card. The effect arrives, Resilience 7 becomes 9. A Legionary is refused | Pass |
| Shock and Awe! | A DN 3 Terror test on the card | Pass |
| "Swear a Dark Pact" on the Aspiring Champion's sheet | Four boons. 1 personal Ruin and the price on a 1. A targeted Legionary shares it, an Agent does not | Pass |
| Bladed Maelstrom and Fires of the Abyss, dragged onto the Infernal Master | Pinned 3 and On Fire, with the Mortal Wounds | Pass |

The full live check on the rebuilt packs of `e4acff6`, in `aoa-v9` at Tier 5: 0 problems in 601 Threats and 883 items, against Gerhart and the Hammerhead.

Ability names without their action type, as the maintainer ruled. 962 abilities lost the prefix. 150 of them had no type, or another one than print, and have it
now. Checked in Foundry with sheets made from the sources, before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| Legionary Aspiring Champion | Ruin: Command the Damned, Dark Pacts. Wrath: Let the Galaxy Burn | Pass |
| "Sly" Marbo | Battlecry: From the Shadows. Reaction: One Man Army. Ruin: Into the Shadows | Pass |

The full live check on the rebuilt packs of `b6371ca`, at Tier 5: 0 problems, against Gerhart and the Hammerhead. No ability name on the 601 Threats or in the items
compendium starts with an action type.

The Blood Tithe and the Invocations of the Ethereals as items of their own. Tested in `aoa-v9` at Tier 5, made from the sources before the rebuild, with real
chat cards:

| Test | Observed | Result |
| --- | --- | --- |
| Each of the five Invocations, by the Ethereal Caste Advisor | A DN 3 Persuasion test, 1d3 Shock, a button on the card. No Shock on a Wrath Critical | Pass |
| Their effects on Breachers, a Devilfish, Kroot and Berzerkers | T'AU EMPIRE get four, the Kroot get Power of Tides, the Berzerkers none | Pass |
| Unifying Mantra on Breachers | Resolve 1 becomes 6: + Tier | Pass |
| The seven effects of The Blood Tithe | Six reach WORLD EATERS only, Spiteful Nullification the PSYKER only | Pass |
| Warp Blades and Savage Guidance, Khornate Chainaxe and Bolt Pistol | Chainaxe: AP 0 becomes -1, 10 dice become 12. Pistol: no change | Pass |
| Martial Excellence on Lord Invocatus | Coward's Bane gains Sustained, the pistol and the grenades do not | Pass |
| Spiteful Nullification on a Weirdboy | Smite: DN 7 becomes 9. Hidden for a weapon | Pass |
| Total Carnage against Resilience 212, all dice 6, then all 5 | 1 Wound, 0 Wounds | Pass |
| Wrathful Devotion | A line on the card of a Determination roll, none on that of an attack | Pass |
| A combat | The Blood Tithe ends with the round, the Invocations at the Ethereal's next turn | Pass |
| Sheets of the three Ethereals, Angron, Exalted Eightbound and Invocatus | All entries, in the printed order | Pass |

The full live check on the rebuilt packs of `d19a268`, at Tier 5: 0 problems in 601 Threats and 896 items, against Gerhart and the Hammerhead. The eight World Eaters carry
all seven effects, the three Ethereals all five Invocations, and every link on these eleven sheets opens.

No name begins with "Xxx:" any more, and what a PDF prints outside the stat blocks is an item of its own: 135 new items, 1,031 in all. Tested in `aoa-v9` at Tier 5, made from
the sources before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| Mephrit, Nephrekh, Nihilakh, Novokh, Sautekh on a Necron Warrior | Range 12-24-36 becomes 14-28-42, AP -1 becomes -2 within Short. +1 Determination die. A line on the card. AP 0 becomes -1 on a Charge. Medium counts as Short | Pass |
| Szarekhan against 1 and 3 Mortal Wounds | 0 and 2 Wounds | Pass |
| Gaze of Death, Voltaic Storm, Cosmic Insanity | 1d3 + 10, 1d3 + 3 (+5 more on a vehicle), 1 Mortal Wound. Each costs 1 Ruin. A Mob loses nobody, see fault 16 | Pass |
| The seven Clans on a Slugga Boy | Bad Moons: range 9-18-27 and Rending. Deathskulls: Resilience +1. Evil Sunz: Speed +2, also on a vehicle. Goffs: Strength +1. Snakebites: + Tier Determination, and its Squigs on a Charge | Pass |
| Blood Axes at 20m and 10m, with half and full cover | DN +2, +2, +2 and none: it never adds to cover | Pass |
| Freebooterz | The aura reaches ORKS with the FREEBOOTERZ keyword only | Pass |
| The Legions on a Legionary | Black Legion: Resolve +1, +2 dice. Iron Warriors: no cover, AP -2 counts as -1. Creations of Bile: Strength and Speed +1. Alpha Legion: DN +1 beyond 12m | Pass |
| One, two and three Night Lords near an Agent, then one walks away | Fear DN 3 becomes 4, 5, 6, then 5. The Night Lords themselves keep DN 3 | Pass |
| The five Renegade Warbands | Brazen Beasts: AP -1 becomes -5 with a shifted die, on a Charge only. Crimson Slaughter: 1 Ruin on a 5, none on a 4. The Purge: only against a wounded target | Pass |
| Mont'ka and Kauyon | 1 Ruin, a button on the card, a line on the attack card. Nothing on an Agent | Pass |
| Photon Grenade, from a sheet and from the item | Blinded, or Blinded and Staggered, gone after the end of the target's next turn | Pass |
| Full live check on all 601 Threats and 1,031 items from the sources | 0 problems, against Gerhart and the Hammerhead | Pass |

The full live check on the rebuilt packs of `e7cd27f`, at Tier 5: 0 problems in 601 Threats and 1,031 items, against Gerhart and the Hammerhead.

Three rulings: Death Guard, Night Lords and Nihilakh. Tested in `aoa-v9`, made from the sources before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| Every weapon of a Plague Marine and of Mortarion | Ranged weapons and grenades count as aimed, melee weapons do not | Pass |
| One and two Night Lords near an Agent, an allied Legionary and a Legionary with NIGHT LORDS | Fear DN 3 becomes 4, then 5, for the Agent and the ally. The others keep DN 3 | Pass |
| A combat with two Nihilakh | 1 Ruin on every turn, the Agent's included. None at the start of a round, for a step back, or when somebody joins | Pass |
| One of the two is defeated, then both | Still 1 Ruin each turn, then none | Pass |
| The same with Ruin at 7 of 8 | 8, and it stays there: the world's own limit | Pass |

The Death Guard rule on its keyword, four Orders, seven Ritual Effects and four Infernal Pacts. Tested in `aoa-v9` at Tier 5, made from the sources before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| DEATH GUARD on a Plague Marine | Group LEGION, no talent. All ranged weapons and grenades count as aimed, melee weapons do not | Pass |
| Move! Move! Move! | Speed 6 becomes 9 with a roll of 3, and 6 again when the turn changes | Pass |
| Remain Vigilant! | The Awareness dialog opens. Passive Awareness 3 becomes 8, until the Guard's own turn | Pass |
| Pound Them to Dust! on a Rogal Dorn and a Gun Carriage | Blast 10 becomes 15, 6+2d6 becomes 11+2d6. The card shows 15 | Pass |
| Suppression Fire! with a lasgun against Resolve 4, Defence 7 | DN 4, no damage, Pinned and the chosen Vulnerable. A miss does nothing. Not offered in melee or against a vehicle. The next attack is normal | Pass |
| The same with two targets | The first test ended the Order for the second. Now it is offered against one enemy only | Fixed |
| Kindred Sorcerers, Wrath of the Immaterium | 12 dice become 14, and 19 with both. Not ticked, and not offered on a Psychic Mastery test | Pass |
| Pact from Beyond on Astral Blast and Doombolt | Success on DN 0 without dice, Complication or Ruin. Damage rolls as usual | Pass |
| Imbued Manifestation, Cabbalistic Focus | A line on the card of an activated power, none on a failure | Pass |
| Echoes from the Warp | DN 3 Psychic Mastery: 1 Ruin on a success, none on a failure | Pass |
| Malevolent Charge, Malefic Maelstrom | 1 Mortal Wound of 1d3. ED 8 becomes 10 for one ranged attack | Pass |
| Capering Imps | Enemies under the template when it is placed, no ally. It stays when they walk away. Half and full cover count for nothing against ranged weapons | Pass |
| The same in melee | Cover still counted. Now it does not | Fixed, by the automated test |
| Glimpse of Eternity, Diabolic Savant, Capering Imps in a combat | All end after the Master's next turn. Diabolic Savant shows its line on that turn only | Pass |

The full live check on the rebuilt packs of `1ddf506`, at Tier 5: 0 problems in 601 Threats and 1,031 items, against Gerhart and the Hammerhead.

The rules of 56 more keywords, and three Orders that end as printed. Tested in `aoa-v9` at Tier 5, made from the sources before the rebuild:

| Test | Observed | Result |
| --- | --- | --- |
| 13 Threats and the Warbike ov da Aporkalypse, which carry such a keyword | The printed numbers: Fabius Strength 11 and Speed 8, Wazdakka Speed 7, Warbike 67, Imotekh Resolve 9, Grotsnik Resilience 15 | Pass |
| A change on a sheet whose Speed has a bonus | The bonus is not saved into the base number | Pass |
| Nazdreg's Kustom Blast-X and Stikkbomb | 21-42-63 with Rending (1), and 56 m without | Pass |
| Resolve, Conviction and Determination tests | Ticked by themselves: Obyron 6 becomes 7, Vect 11 becomes 16, Farsight 6 becomes 8, Magnus 12 becomes 14 | Pass |
| Red Corsairs' button on Huron | Speed 7 becomes 9, a second press takes it back, and it goes when Huron's turn ends | Pass |
| A Kabal, a Legion and a Hive Fleet on a Threat with the placeholder | The placeholder goes, the rule works: a Splinter Rifle of the Obsidian Rose reaches 14-28-42 | Pass |
| SAIM-HANN on a Hornet | Speed 80 becomes 85 | Pass |
| NIGHT LORDS on a Legionary near a Castellan | The aura comes from the keyword, and ends when the token goes | Pass |
| Take Cover!, At All Costs!, Show Them Steel, Show Them Contempt! in a combat | They stay through the officer's turn and end when the receiver's next turn begins. Take Aim! still ends on the officer's turn | Pass |

The full live check on the rebuilt packs of `98eceef`, at Tier 5: 0 problems in 601 Threats and 1,031 items, against Gerhart and the Hammerhead. The check first
named Asdrubael Vect, because its list of expected dice left out a + Tier that ticks itself. The sheet was right, and the list is corrected.

| Test | Observed | Result |
| --- | --- | --- |
| "Specify Keyword Group" on [KABAL] and [LEGION], from the sheet | The chosen keyword takes its place, with text and effect. A Splinter Rifle of the Obsidian Rose reaches 14-28-42 | Pass |

Nine texts on eight sheets now follow the PDF: Autarch and Prince Yriel (Tactical Genius was swapped), Asurmen, Howling Banshee Exarch (two), Dire Avenger Exarch, Baharroth,
Bullgryn and Canoptek Spyder. Words only, no script changed. A test holds them.

Ten tests by the maintainer, 1 January 2027, in `aoa-v9` at Tier 5, on the packs of `ec518ec`:

| Test | Observed | Result |
| --- | --- | --- |
| 1. [KABAL] on a Kabalite Warrior | Works. Keywords of the Aeldari, Chaos and the Imperium showed Foundry's eye | Pictures replaced |
| 2. Plague Knife | Works | Pass |
| 3. Dark Pacts on the Aspiring Champion | Works, but a Pact is individual and must not go to another token | Ruled, changed |
| 4. At All Costs! | Works | Pass |
| 5. Fires of the Abyss on a Mob | Works | Pass |
| 6. NIGHT LORDS on two Legionaries | The aura works. Typing the name gave the keyword of the *Apocrypha* | System fault 19, ruled, changed |
| 7. Archon and his Shadow Field | Works | Pass |
| 8. Doombolt | Works, without Agonising and Corrupting | System fault 18, ruled, changed |
| 9. Crystal Targeting Matrix on a Hornet | Did not work: the Farseer came straight from the compendium (system fault 6) | Repeated by the maintainer on the packs of `278c401`: pass |
| 10. Mandrake in light and dark | Works. From which darkness level should it count? | Ruled, changed: from 0.5. Repeated by the maintainer on the packs of `278c401`: pass |

Test 6 had been reported as working before. That was wrong: the earlier check had already shown the text of `wng-apocrypha` and no effect.

The changes after these tests, tried in `aoa-v9` on 1 January 2027 before the rebuild, in a scene of its own that is deleted again. The scripts came from
the working folder:

| Test | Observed | Result |
| --- | --- | --- |
| Doombolt on Gerhart, three sixes on the ED, 1 Wound | 1 Shock from Agonising, 3 Corruption from Corrupting | Pass |
| Doombolt on a Hornet | Damage without an error, no Corruption | Pass |
| Cosmic Crush on a Legionary with Resilience 12 | 8 ED instead of 2, 4 Mortal Wounds for 4 sixes, Staggered | Pass |
| Cosmic Crush on Gerhart | Not Staggered: his Enviable Grace makes him immune | Pass |
| "Night Lords" typed for [LEGION] on a Legionary | This module's keyword, group LEGION, both effects. An Agent gets the keyword of the world | Pass |
| Mandrake with Global Illumination on, darkness 0 to 1 | Never in shadow: Foundry counts Global Illumination as light everywhere | Ruled, changed |
| The same with a rule "from darkness 0.5, outside every lamp" | In shadow at 0.5 and 0.75, not at 0.25 and 0.45, not within the lamp | Pass, so ruled |

The last check before version 1.2.0, in `aoa-v9` at Tier 5 on 1 January 2027, on the packs of `72c8e2d`:

| Test | Observed | Result |
| --- | --- | --- |
| All 601 Threats and the pictures, against Gerhart and against the Hammerhead | No problems | Pass |
| The module in Foundry | Version 1.2.0, with the links of this fork. 223 keywords show the aquila, 193 the symbol of the Astra Militarum | Pass |
| Mandrake, Global Illumination on, one lamp | Darkness 0.5: Resilience 12 outside the lamp, 7 within it. Darkness 0.45: 7 outside it | Pass |
| Doombolt from the compendium, 1 Wound, three sixes on the ED | 1 Shock, 3 Corruption | Pass |
| "Night Lords" typed for LEGION | On a Threat this module's keyword, on an Agent the world's | Pass |
| Crystal Targeting Matrix on a Hornet, Farseer with Psychic Mastery 6 as pilot | +3 dice on both Pulse Lasers | Pass |
