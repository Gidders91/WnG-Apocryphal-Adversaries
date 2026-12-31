# Clash review and stress test, 31 December 2026

State examined: `automation-phase-1` at `e17e3ee`, W&G 8.3.0, Warhammer Library 3.5.3, Foundry 14.370, world `aoa-v9` at Tier 1.
Active premium modules: `wng-core` 7.0.2, `wng-cos` 7.0.0, `wng-xenos` 7.0.0, `wng-apocrypha` 1.0.7.
Sections 1 to 7 are the review as it was handed in, before any rule was changed. Section 8 says what became of each finding.

"Live" means seen in Foundry. "Code" means read, not seen in play. "Premium" is how the premium modules build the same thing.

Two rulings of the maintainer guide the proposals:

1. A weapon with Inflict has an active effect for its Condition, with transfer type "Damage".
2. Where possible, mirror how the premium modules do things.

## 1. What was tested

| Test | Extent | Result |
| --- | --- | --- |
| Weapons | Every weapon of all 601 Threats on an Agent, a Mob, a vehicle, two targets and no target | 1 crash (3.7) |
| Powers, abilities, buttons, skills, turns, being hit, dying | All 601 Threats, each distinct rule once | 3.5, 3.6, 3.10, 3.11 |
| Premium items on our actors | 1,643 items on our Legionary, with Gerhart and the core Chaos Space Marine as controls | No fault that occurs only on ours |
| Premium effects on our actors | 3,024 effects laid on, 17,640 roll dialogs | No fault of this module |
| Our items on others | 791 items on Gerhart and our Legionary | No fault |
| Sheets | 601 Threats and 791 items opened | No fault, no broken link |
| Auras side by side | Ours and premium ones with the same name | 3.2, 3.4, 3.8 |
| Mass battle | 40 Threats, ours and premium, 80 turns, 71 attacks | 1 crash (3.1). A turn took 0.3 seconds as a rule |

## 2. Verdict

Our Threats work with the premium talents and abilities. The clashes sit in five places: the Inflict trait, auras that include their
owner, auras that share a name, effects that reach vehicles, and keywords that are spelled differently.

## 3. Faults in this module

### 3.1 Our Inflict trait stops the damage of premium weapons (high, live)

- **What happens:** our script replaces the system's empty Inflict script for every weapon in the world. If it cannot read the
  Condition, it fails, and **the attack deals no damage**.
- **Proof:** core Poxwalker ("Poison 3") and core Death Guard Plague Marine ("Poison 4") deal 0 Wounds with our script and 2 without
  it. The mass battle gave the same crash.
- **Reach:** 17 weapons in the active modules, 18 more in modules that are switched off. The spellings are "Poison", "Blind",
  "Hinderd 2", "Marked" and "Poisoned X".
- **Also:** premium weapons that carry a Damage effect of their own get the Condition twice (Bloodthirster's Bloodflail, `wng-daemons`).
- **Proposal:** remove the shared script once 3.3 is done. Then premium weapons behave as their authors built them.

### 3.2 36 auras do nothing until somebody applies them by hand (high, live)

- **What happens:** an aura that includes its owner is stored as "waiting to be applied". Until then neither allies nor the owner have it.
- **Proof:** a Termagant beside a Tyranid Warrior gets nothing from Synapse Creature. After applying it by hand, both have it.
- **Cause:** `tools/automate.mjs:261`, `includeSelf`.
- **Threats (25):** Synapse Creature on Broodlord, Hive Tyrant, Maleceptor, Neurothrope, Tervigon, Tyranid Prime, Tyranid Warrior,
  Venomthrope and Zoanthrope; Shrouding Spores (Venomthrope); Clarion Vox-Net (Tempestus Scion Comms); Shimmershield (Dire Avenger
  Exarch); Burning Heat (Fire Dragon Exarch); Expert Lancers (Shining Spear Exarch); Iron Resolve (Warp Spider Exarch); Faithful Flock
  (Cult Demagogue); Master of Destruction (Lord of Virulence); Chaos Icon (Fellgor Deathknell, Fellgor Fluxbray, Legionary Icon Bearer);
  Kustom Force Field (Big Mek, Big Mek in Mega Armour); Red Skull Kommandos (Boss Snikrot); Recon Suite (MB-3 Recon Drone); Vespid
  Stingwing Strain Leader.
- **Items (11):** Deathmask of Ollanius, Order of the Bastium Stellaris, Refractor Field Generator, Relic of Lost Cadia, Ambush of
  Blades, Merciless Overseer, Raiment Revulsive, Baleful Icon, The Norn Crown, Synaptic Enhancement, Insidious Threat.
- **Premium:** a live aura for the allies plus a second effect for the owner (xenos Dire Avenger Exarch, Shimmershield).
- **Proposal:** build it the same way, in the tool. The rules themselves stay as they are.

### 3.3 Inflict has no Damage effect (ruling 1)

- **Now:** 244 items have Inflict: 236 weapons, 7 abilities, 1 ammo. Four have a Damage effect, 240 do not. 82 Flamer weapons, which
  count as Inflict (On Fire), have none either.
- **Premium:** `wng-daemons`, `wng-darktide` and `wng-records2` put one effect for each Condition on the weapon, named "Poisoned [3]" or
  "On Fire", with the Condition ticked and transfer type "Damage". `wng-core`, `wng-xenos` and `wng-cos` have the trait only.
- **Proposal:** the tool creates these effects from the trait, so that trait and effect always agree.
- **Needs a ruling first:** questions 1 to 3.
- **Needs another way:** 21 rules on Threats and 8 in the compendium put Inflict on *other* weapons by script: 15 Toxin Sacs, the Icon
  Bearer's Chaos Icon, Icon of Flame, Foul Infusion, Overwhelming Generosity, Master of Destruction, Infectious Onslaught, Hive Fleet:
  Gorgon and seven Nurgle plagues. They need a short script of their own.

### 3.4 Auras that share a name silence each other (high, live)

"The same aura counts once" compares names only. Auras with one name but different rules get in each other's way.

- **Premium first:** next to a xenos Archon and ours, a Kabalite Warrior has two "Overlord" effects, but loses our re-roll. The same can happen
  with Regimental Standard, Shimmershield, Soporific Musk, Beastmaster, Brides of Death, Mutant Rabble, My Will Be Done, Nightmare Shroud,
  Grot Oiler, Guardian Field and The Shaper Commands (code).
- **Among ours:** Lord of Khorne (Bloodthirster, Lord Invocatus), Untouchable (Culexus and Knight-Centura +4, the sisters +3), Chaos Icon,
  Senior Officer, Command Structure, Prince of Chaos and Lord of Chaos.
- **Seen:** Culexus and a sister together give a Zoanthrope's Dominion +7 DN. See question 4.
- **Proposal:** compare the name *and* the rule. Then two equal auras still count once, and different ones no longer block each other.

### 3.5 Five Ork Battlecries resolve the wrong test (high, live)

- **Threats:** Flash Git and Kaptin Badrukk (DAKKA!), Beast Snagga Boy and Slugga Boy (Get Stuck In!), Shoota Boy (Give it Sum Dakka!).
- **Print:** one Ballistic Skill test, with the target's Resolve as DN. For the Shoota Boy: a Pinning Attack.
- **What happens:** the Ork rolls against DN 0, then the target rolls Resolve against him. With 0 Icons on both sides the Condition still lands.
  The card shows "DN undefined undefined Test". Against a vehicle it crashes.
- **Cause:** `src/automation/orks.yml:50` and `:192`, `opposed: true` without a DN.
- **Proposal:** set the DN of the Ork's own test from the target's Resolve. No second roll.

### 3.6 Condition immunities let the Condition in first (medium, live)

- **What happens:** 146 rules on 127 owners add the Condition and then delete it. On the Slaugth Infiltrator, two hits in quick succession give a
  red message, "ActiveEffect ... does not exist!", each time. The Slaugth Overseer has the same rule.
- **Premium:** the core Space Marine refuses the Condition before it is created. Tested beside ours: nothing created, no message.
- **Proposal:** refuse it the same way. One shared script, so all 146 change together.

### 3.7 Neural Shredder against a vehicle (medium, live)

The Callidus Assassin's Neural Shredder reads the target's Resolve. Vehicles have none, the script crashes and the damage is not applied.

### 3.8 T'au rules miss the xenos T'au (medium, live)

- 16 rules of Aun'Shi, Aun'Va, Ethereal Caste Advisor, Commander Shadowsun and the Kroot Shaper ask for `T’AU EMPIRE`. T'au in `wng-xenos` have
  `T’AU`, and `wng-apocrypha` writes a straight apostrophe. A xenos Fire Warrior beside our Ethereal gets nothing.
- The same risk exists for BLOOD AXE/AXES, RUNT/RUNTS and SQUIG (code).
- **Proposal:** accept every spelling, as our Marked rule already does.

### 3.9 Effects on vehicles that read what a vehicle does not have (medium)

- **Live:** the invocations of Aun'Shi, Aun'Va and the Ethereal Caste Advisor give a console error each time a T'au vehicle in range is
  prepared. Harmonic Alignment crashes on a vehicle.
- **Code:** Resolute Firebase, Strategic Conqueror, Reservoir of Pain, The Chirurgeon, Vile Beseechment, Dark Invigoration, Temporal
  Manipulation, Celestial Harmony, Psychic Veil, and Iron Resolve once its aura works.
- **Proposal:** skip vehicles where the rule cannot apply. Heal their Wounds directly, as the notes already prescribe.

### 3.10 Potency that costs dice and does nothing (medium)

| Power (Old Zogwort, Weirdboy) | Choice | Result |
| --- | --- | --- |
| Da Krunch | +1 Mortal Wound, 2 Potency | **No effect** (live: 3, where Smite went from 3 to 4) |
| Fists of Gork | +1 Strength; +1 ED | No effect. The effect holds fixed numbers (code) |
| Warpath | +1 bonus die | No effect, the same reason (code) |
| Roar of Mork | +1 DN | No effect, the same reason (code) |

- **Premium:** Da Krunch would use `damage.bonus.mortal`, as Smite does. The others read the choice as `@test.result...`, as our Psychic
  Fortitude already does.
- **Wider:** by a text search, 18 of 33 choices with a number on Threats, and 110 of 130 in the compendium, have no property, so they are applied by hand.
  In the premium modules it is 53 of 368. The notes name this as intended. See question 6.

### 3.11 Small points (low)

- The card says "Place Pinned DN 3 undefined Test" for Annihilation (Traitor Enforcer), Shame (Aun'Shi, Aun'Va, Ethereal Caste Advisor) and the
  Phantasm Grenade Launcher (Hekatrix, Sybarite). The system lacks a text for this case. Naming the kind of Resolve test avoids it.
- `oneshot` on 8 Seeker Missiles, `oneShot` on 3 others. Text only.

## 4. Compared with the premium modules

121 of our rule names with effects also exist in a premium module. 13 are built the same way, 108 differ. Most differ because the *Abundance of
Apocrypha* prints another rule, so they should stay. The differences in construction that are worth taking over are 3.1 to 3.3, 3.6 and 3.10,
and Space Marine Implants (question 5).

## 5. Rulings needed

1. **When does Inflict land?** Our notes on Core p.209 say: when the attack deals a **Wound**. A Damage effect also lands when only
   **Shock** is dealt (`wrath-and-glory.js`, `applyDamage`). Proposal: follow the premium modules.
2. **Weapons that deal no damage** never trigger a Damage effect: Thunderous Headbutt (Nork Deddog), Webber (Arbites Gunner), Gloom Canister (Eshin
   Deathmaster, Eshin Gloom-Runners), Plague Skull of Glothila. Proposal: transfer type "Target" for these five.
3. **Flamers:** do the 82 Flamer weapons get an "On Fire" Damage effect as well? Proposal: yes, as in `wng-daemons`.
4. **Untouchable:** do +4 and +3 from two different sources add up, or does the highest count? Proposal: the highest.
5. **Space Marine Implants:** the premium talent also makes its owner immune to Bleeding. Our 56 Threats with Implants are not. Proposal: add it.
6. **Potency:** connect the 128 choices that are applied by hand now? Proposal: later, as a round of its own. The four powers in 3.10 now.
7. **Pinning Attack** (Shoota Boy): I have not checked the procedure in the core rules. Proposal: the same test as DAKKA!, if you confirm it.

## 6. Faults outside this module

Entries 8 to 13 in `system-faults.txt`. They are not worked around here.

## 7. Limits of this review

- The tests roll with chosen dice and answer dialogs by themselves. They find crashes and wrong numbers, not every wrong rule.
- Tier 1 only.
- 11 installed premium modules were switched off. Their items were tested as data, not as active modules.
- Where a rule occurs on several Threats, it was tested on one of them.

## 8. What became of the findings

The maintainer accepted all seven proposals of section 5, and ruled that Untouchable also counts when only the target of the power is in range.

| Finding | Done |
| --- | --- |
| 3.1 Inflict stops premium damage | The shared script is gone. The core Poxwalker and Plague Marine deal their damage again. Premium weapons with the trait and no Damage effect no longer set the Condition by themselves |
| 3.2 Auras that wait | A live aura and a second effect for the owner, on 24 Threats and 11 items |
| 3.3 Inflict without an effect | An effect for each Condition, with its number, on every weapon with Inflict or Flamer. Five of type Target. Toxin Sacs, the Icon Bearer's Chaos Icon, Icon of Flame and Hive Fleet: Gorgon, which lend Inflict to other weapons, have a script on the wielder. Those are the only four rules that do: the list in 3.3 was too long |
| 3.4 Auras that share a name | "Once" compares the rule and its script. The Kabalite Warrior keeps our re-roll beside a xenos Archon. Untouchable: the highest counts. The Knight-Centura's version is called Oblivion Knight |
| 3.5 Battlecries | One test, with the target's Resolve as its DN. Against a vehicle the DN is 0 |
| 3.6 Immunities | Refused before the Condition is created |
| 3.7 Neural Shredder | A vehicle keeps its Resilience |
| 3.8 T'au | Every spelling counts. The Ork keywords needed no change |
| 3.9 Vehicles | The rules skip what a vehicle does not have, and heal its Wounds |
| 3.10 Potency | The four Ork powers use their Potency. Warpath's "ignore up to 2 points of DN" is still applied by hand |
| 3.11 Small points | Not changed |
| Space Marine Implants | Immune to Bleeding |

Found on the way:

- The Venomthrope's Shrouding Spores raised its own Defence on the sheet from the printed 3 to 5, once the aura worked. They are cover now, +2 DN in the attacker's dialog.
- Nine rules name a Condition and offered no effect for it: Da Krunch, Infernal Pacts, Powers of the C'Tan, Burning Omen, Agonise Machine Spirits, Psychic Maelstrom, Desecration of Worlds, Phantasmagoria and Roadkilla. They have one now.

Still open: the other Potency choices (section 5, question 6), and entries 8 to 15 in `system-faults.txt`.
