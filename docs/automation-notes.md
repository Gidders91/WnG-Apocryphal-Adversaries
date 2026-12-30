# Automation notes

Background for anyone changing the rules in `src/automation/`. `CLAUDE.md` has the rulings and commands,
the README explains the format. Last updated for W&G 8.3.0 and Foundry 14.

## State

- All ten factions are scripted: 1,072 rules, 1,624 scripts, 3,530 effects, 130 Fear or Terror tests.
- 418 distinct rules stay as text. Most are movement, extra attacks or turns, summoning, Ruin refunds,
  lists of known powers, or options for the GM.
- The first live test (30 December 2026) confirmed that On Fire and Marked apply. The faults it found are
  fixed, but those fixes and the Regimental Doctrines have not been tested in Foundry yet.

## Open questions

- **Hidden stat bonuses.** The original sheets store 318 bonuses on 229 Threats in `system.combat.*.bonus`
  (`npm run stats` lists them). All of them make the sheet match the book, and a rule on the sheet explains
  64. They stay as they are until the maintainer decides. Four more made the sheet 1 too high and are
  removed: Zealot Veteran Resolve and Conviction, Darkstrider and Longstrike Passive Awareness.
- **Pull request to flippelt.** After live testing, and only when the maintainer says so.

## Sources

- The fork matches these PDFs: Necrons v2, Tyranids v1, Asuryani v2, Drukhari v3, T'au v1, Daemonic
  Legions v1, Astra Militarum v1, Heretic Astartes v1.1, Malicious Miscellany v1-1.
  *An Abundance of Apocrypha* v9 supplies the weapon traits.
- The Orks were corrected to v2: Mob Rule, Gretchin Initiative, the NOB keyword, the Power Klaw of the Big
  Mek in Mega Armour, Red Skull Kommandos, Throat Slitta, Ded Killy, Follow Me Ladz, Drilla, Traktor
  Blasta, and the Shokk Attack Gun.
- Adeptus Astartes is not included, because its source is unfinished.

## Judgement calls to confirm in play

- Threats have no Rank, so "+Rank" uses the Tier (Power of Tides).
- The Fellgor Chaos Icon prints no range. It uses 18m, like the Iconarch.
- Auras for `[LEGION]`, `[REGIMENT]`, `[SEPT]`, `[CRAFTWORLD]` and `[DYNASTY]` reach any ally of that
  faction, because the GM replaces the placeholder.
- Contagion Range is measured from the GM's current Ruin each time a Contagion is used, including Vector
  of Disease and Toxic Presence.
- Marked prints +2 dice for any ranged attack. It is ticked for T'au attackers only, and others can tick it.
  A T'AU EMPIRE attacker, or an ally under Unifying Influence, uses up one instance.
- Dark Pacts: targeted allied HERETIC ASTARTES share the boon that the Champion chooses.
- Ded Killy is read as 2 off the Multi-Attack penalty, plus 1 for each ranged weapon or Dread Klaw.
- A Red Skull Kommando whose `[CLAN]` is not filled in counts as a Blood Axe.
- Fated Survival uses Willpower for Determination, and Graceful Avoidance and Wraithbone Resilience add 3
  dice. The PDF does not explain these. They only match its printed dice.
- Options are included but switched off: Daemon Prince marks, Mortarion's Contagions, Angron's Wrathful
  Presence, Strain Leader, Dishonoured, Star-Buckler, Kustom Force Field and similar.

### Regimental Doctrines

- Adding a regiment keyword to a Threat offers its doctrine, and removing the keyword removes it. Printed
  Threats have an "Add Its Doctrine" or "Choose a Regiment" button on the Effects tab instead, because the
  book says its stat blocks do not include doctrines.
- Warrior Elites chooses one of 28. The book excludes "Born Warriors", read as Born Soldiers.
- No script: Drop Troops, Combined Auspex, Recon Operators.
- Switched on by hand: Agile Warriors, Blitz Division, Mechanised Infantry.
- Armoured Superiority, Blitz Division, Gunnery Experts and Jury-Rigged Repairs go on the vehicle. Attack
  doctrines such as Trophy Hunters go on the crew member who fires.
- Krieg has a Grim Demeanour talent of its own. It is not the Valhallan doctrine of the same name.

## Printed numbers that do not add up

Left as the system calculates them:

| Threat | Value | Calculated | Printed |
| --- | --- | --- | --- |
| Illic Nightspear | Determination | 4 | 3 |
| Kroot Shaper | Determination | 4 | 3 |
| Longstrike | Determination | 3 | 4 |
| Ur-Ghul | Determination | 4 | 6 |
| Infernal Enrapturess, Tormentbringer, Tranceweaver | Resilience | 9 | 8 |

Left as printed:

- Skills below their attribute: Mad Dok Grotsnik Awareness 4 (Intellect 5), Makari Weapon Skill 5
  (Initiative 6).
- Melee totals below the wielder's Strength: Mogul Kamir Combat Knife 5, The Chirurgeon 10, Kommando Rokkit
  Boy Burly Fists 5, Saddlegit Weapons 7, Carnifex Thresher Scythe 10, Maleceptor Claws and Teeth 8, Mawloc
  and Trygon Toxinspike Tail 10. These do not add Strength.
- Stat blocks that differ from the *Apocrypha* profile: Diresword (Dire Avenger Exarch), Ghostaxe, Plague
  Sword, Hellglaive (Baron Sathonyx), Klaive (Incubus), Power Lance (Solarite), Lightning Claw (Chaos
  Terminator), Manreaper (Lord of Contagion).

## System behaviour to know

Formulas for Threats, before bonuses: Defence is Initiative − 1 (small +1, tiny +2, plus a shield),
Resilience is Toughness + 1 + AR, Determination is Toughness, Resolve is Willpower − 1, Conviction is
Willpower, Passive Awareness is half the Awareness pool, rounded up.

- `let source = a == b && x;` can be `false`, and `false?.method()` throws. That was the "getActiveTokens is
  not a function" error: damage failed for enemies near a Death Guard Threat.
- `onCreate` runs when an item is added to an actor, not when the actor is imported.
- A keyword only gets effects from a rule with `types: [keyword]`.
- `testIndependent` puts an effect's button on the sheet. The tool sets it for gear and talents;
  `button: false` in a rule's `transfer` leaves it off.
- One-off area effects need `area.duration: "instantaneous"`, or they repeat when a token moves inside the
  area. The tool sets this.
- `args.type` does not exist in dialogs, and the `createCondition` trigger never runs.
- Personal Ruin is `actor.spend("system.resources.ruin", 1)`.
- A talent or ability shows its target effects on a chat card when its icon is clicked. Gear has no card.
- Traits have no effect scripts on psychic powers.
- `npm run automate` writes `set`, `mortal`, Ruin costs, tests and printed damage into the sources. Removing
  the rule does not undo them.

Faults in W&G 8.3.0 itself:

- A condition applied through an item effect loses its number (Poisoned 5 becomes 1). The scripts add the
  condition directly.
- The core Flamer trait asks for `onFire`, but the condition is `onfire`, so it never applies. This module's
  Flamer does.
- Rolling Determination with global Ruin gives an error, and the Ruin is not deducted.
- Mortal Wounds dealt to a Mob outside an attack are ignored. The scripts remove members directly.
