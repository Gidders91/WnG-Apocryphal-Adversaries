# An Abundance of Apocryphal Adversaries, automated fork

A Foundry VTT 14 module for the Wrath & Glory system: 601 Threats and 1,031 items from Nathan
Dowdell's fan bestiary. This fork (Gidders91) adds scripts for their rules.
Upstream is flippelt/WnG-Apocryphal-Adversaries.

Read `docs/automation-notes.md` before changing a rule: it holds the judgement calls, printed
numbers that do not add up, faults in the system, and open questions.

## Ask first

- Work on `automation-phase-1`. Leave `main` alone.
- No pull request to flippelt, release, version bump or manifest URL change unless the maintainer says so.
- If the book is unclear or a ruling is missing, ask. Do not change content on a guess.

## Commands

After changing a rule or a source, in this order:

    npm run automate   # attaches the rules in src/automation to the sources, writes scripts/library.js
    npm run validate   # YAML, ids and keys
    npm run pack       # builds the packs Foundry loads
    npm test           # runs every script against a stand-in for Foundry, and checks the rulings

- `npm run report` writes what every script did to `tests/report.txt`. Compare it before and after a change. It also
  writes `tests/expected.json`, which `tests/live.js` compares with Foundry.
- `npm run stats` lists hidden stat bonuses (there should be none), and Determination that does not match the
  printed dice.
- The tests do not replace Foundry. When play shows a fault, add a test for it first, then fix it.

## Where things are

- `src/packs/`: the YAML sources. Edit these, never `packs/`.
- `src/automation/`: every rule. `shared.yml` for all factions, `wargear.yml` for rules printed on one
  weapon or armour, then one file per faction. The short forms are listed at the top of `tools/automate.mjs`.
- `scripts/library.js`: generated. Do not edit it.
- `scripts/TGInitialisation.js`: weapon traits. A weapon only needs the trait, never its own script.
- The *Apocrypha* itself is automated in `wng-apocrypha`, the folder beside this one, with the same tool. Each module works alone:
  this one never loads an item or a script from the other. `scripts/TGInitialisation.js` is the same file in both, and so are helper
  scripts of the same name in `shared.yml`. Change both. A test in `wng-apocrypha` and one here compare them.

## Rulings

- **Print wins.** Sheets show what the PDF prints. Report a number that does not add up, do not fix it quietly.
  The maintainer has ruled some to be slips: those show what the system calculates, and the notes list them.
- **No hidden bonuses.** None are left, and a test fails if `system.combat.*.bonus` is used. Build a bonus into the
  ability that prints it:
  - Defence, Resilience, Resolve, Conviction and Passive Awareness: `changes` on that ability, such as
    Guardian Field's +2 Resilience.
  - Determination: a dialog option that ticks itself, `{ add: { pool: 6 }, when: determination }`, on the
    named talent (Warp Field) or on the Threat's Determination ability. The sheet keeps showing Toughness.
    Label it with its source, never "Printed Dice". Without a source, ask.
  - Armour and shields on the Resilience line: an armour item each, all worn (Autarch Armour and Force Shield).
    The Shield trait adds AR to Defence.
  - Astartes' +1 Resolve: Space Marine Implants, a dialog option that ticks itself on Resolve tests. The sheet
    shows Willpower − 1. A script that reads Resolve as a number uses `$FullResolve`.
  - A source that the *Apocrypha* gives but the stat block does not name is an item as well: Gnarlskin (Wracks),
    Necrodermis (C'tan Shards).
  - If nothing explains the difference, report it.
- **One effect, several scripts.** Everything an ability does to the same recipient is one effect, named after
  the ability. The script labels say what each part does. Use a second effect only for another recipient (the
  owner and an aura), or for a choice (Dark Pacts, orders, Combat Drugs). `npm run automate` joins them.
- **Mirror the premium modules.** Where possible, build a rule the way `wng-core`, `wng-xenos` and the like build it.
- **Inflict and Flamer.** The tool gives the weapon one effect for each Condition, transfer type "Damage", as `wng-daemons` does. Change the
  trait, never the effect. It lands when the hit deals Wounds, Shock or Mortal Wounds. A weapon that deals no damage gets type "Target".
- **Condition immunities.** `immune: [poisoned]` refuses the Condition before it is created.
- **Invulnerable AR.** AR printed with a * is ticked on the armour itself, not set by a script.
- **System features first.** If the system has a feature that does the job, use it instead of a script or effect:
  an armour trait, an armour item, ammo, a weapon upgrade.
- **Force Field.** On armour it means the Power Field trait (*An Abundance of Apocrypha* v9, chapter IV, p.397).
  The trait allows Determination against Mortal Wounds, so the wearer gets no script for that. A Force Shield has
  the Shield trait as well.
- **Melee damage.** A stat block prints the total, a weapon profile prints (S) + X. Weapons on Threats
  store X, so that the sheet shows the total. If Strength does not apply, set `damage.attribute: ""`
  and say so in the description.
- **Thrown weapons.** Category `grenade-missile`, with `range.thrown` × Strength equal to the printed range, and the
  printed number as quantity. A launcher is `ranged`, with an item for each grenade.
- **Potency.** In the power's own Potency list, not in its description. `property` puts the choice into
  `test.result.potency`, where a script can read it.
- **Mob rules.** In the sheet's own Mob list, with the size the book prints.
- **Dice as Salvo.** The system takes a number only. Salvo is 0, the description is "Salvo 1d3.", and `DiceSalvo` rolls it.
- **Variants.** "The same statistics with the following adjustments" keeps every rule and weapon that the adjustments do
  not replace.
- **Two sheets differ from print.** Tzaangor Enlightened and the Arbites Gunner keep their skills. See the notes.
- **Tokens.** Scale is always 1. Size shows in width, height and depth: Large 2, Huge 3, Gargantuan 4, others 1.
- **Marked.** The +2 dice are ticked for T'au attackers only.
- **Repression Baton.** Damage 3, as printed.
- **Regimental Doctrines.** Talents, linked to the regiment keywords. The printed Threats do not have them.
- **Text.** Copy the PDF's wording. Add no italics or other formatting that it does not have. Leave page references out and link the
  term to its compendium entry instead. A test fails on a page reference or a broken link.
- **Attack DN.** Never below 1: `scripts/module.js` sees to that. A rule that lowers the Multi-Attack penalty is written `{ penalty: 2 }`, and
  never takes off more than is left of the penalty.
- **Auras.** The same aura from two sources counts once, unless print says otherwise. The tool adds the check, which compares the rule's name
  and script. With `includeSelf`, the tool makes a second effect of the same name for the owner.
- **Area of shadow.** Darkness level 0.5 or more, outside every light source. Global Illumination does not count as one.
- **Dark Pacts.** Individual: the boon is only for the Threat that swears the Pact, also with Command the Damned and Exalted Pact, which print a shared
  one. The GM gives that by hand.
- **Traits of a power.** The system does not run them (fault 18). Put the trait on the power and its script into the power's own effect, as Doombolt has it:
  `$Agonising`, `$Corrupting`, `$Grav`, `$ExaltedMortal`. Take those scripts out again when the system is fixed, or they count twice.
- **Typed keywords.** On a Threat or vehicle, `scripts/module.js` takes this module's keyword first (fault 19). An Agent gets the system's choice.
- **Untouchable.** Only the highest DN counts, for a psyker in range or a target in range.
- **As if in cover.** +2 DN in the attacker's dialog, less the cover the target already has. The sheet keeps the printed Defence.
- **Icons.** 4 or 5 is an Icon and counts 1. 6 is an Exalted Icon and counts 2, not an Icon as well.
- **Item folders.** One folder for each faction, with the name and order of the Threats compendium, and the subjects inside it. A Legion has its
  own folder in Heretic Astartes. The `folders` line of a rule file sees the faction only.
- **Common rules.** A rule that a faction shares, such as Daemonic Aura, 'Ere We Go! or an Order, is an item of its own first: `<faction> / Abilities` in
  the items compendium, with the PDF's introduction, the rule and its effect, as in tg-aoa-orks. Each Threat that has the rule carries a copy. A test
  compares every copy with its item, so change both. Where a stat block prints the rule in its own words, the sheet keeps them, and the test counts it.
- **Separate entries.** What a PDF prints outside the stat blocks, with a heading or a table row of its own, is an item of its own: Dynasties, Clans, Legions,
  Philosophies of War, disciplines, weapon tables. The item follows that entry, a sheet follows its own stat block, and the notes list where the two differ.
- **Rules of a keyword.** The rule that a keyword gives is on the keyword: text, effect and keyword group, as the premium modules build a Chapter. It is never
  a talent, except for the Regimental Doctrines, which stay as they are. Every sheet with the keyword carries all three, and where the stat block prints the
  rule in its own words, the sheet has those. Groups: LEGION (Renegade Warbands too), CLAN, DYNASTY, CRAFTWORLD, SEPT, KABAL, WYCH, COVEN, HIVE FLEET.
  Placeholders such as [LEGION] have the group as well. The name is the one the stat blocks print, because `hasKeyword` compares it letter by letter: GOFF,
  not GOFFS. The tool names the effect "Goff".
- **Orders.** "Until the start of its next turn" is the turn of the Threat that received the Order, as printed.
- **Names.** Only the printed name: "Command the Damned", not "Ruin: Command the Damned", and "Toxin Sacs", not "Biomorph: Toxin Sacs". The folder says what
  an item is. A test fails on a name that begins with "Xxx:". Battlecry, Action, Ruin, Wrath, Complication, Reaction,
  Determination and Annihilation go into the ability's type (`abilityType`), which the sheet shows as a heading. A rule can ask for it: `ability: wrath`.
- **Powers to choose from.** Each power is an item of its own, and the Threat's ability links to it: Powers of the C'Tan, Infernal Pacts, psychic
  disciplines. A Threat that may use the whole list carries all of it instead: Orders, Ritual Effects, The Blood Tithe,
  Invocations of the Ethereals.
- **Abilities that deal damage.** Use the ability's own damage (Enable Damage), with its Conditions as an effect of type "Damage". Such damage takes
  no members from a Mob, see fault 16 in `docs/system-faults.txt`.
- **Mortal Wounds.** In a script, deal them with `$DealMortal` or `$Suffer`, so that a Mob loses members.
- **Icons for new items.** In `modules/wng-core/assets/`: `icons/abilities/chaos.webp`, `aeldari.webp` or
  `orks.webp`; `icons/weapons/ranged-weapon.webp` or `melee-weapon.webp`; keywords use `factions/`,
  by the faction of the sheet: `aeldari.svg`, `chaos.svg`, `orks.svg`. The Imperium has `ui/aquila-white.webp`, except
  what belongs to the Astra Militarum, its regiments included: `factions/astra-militarum.svg`. A test holds the list.

## Writing scripts

- Short and readable. Follow the style of the system's own scripts.
- Read the system before using a field, trigger or function. The installed copy is the one that counts:
  `Data/systems/wrath-and-glory` and `Data/modules/warhammer-lib`. The source is at
  moo-man/WrathAndGlory-FoundryVTT and moo-man/WarhammerLibrary-FVTT.
- No `await` in dialog or data preparation scripts.
- An effect that does its work at once stays on the target unless every `immediate` script of it returns `false`.
- `this.actor` and `args.actor` differ in a `targeter` script: `this.actor` is the target.
- Tier is `game.settings.get("wrath-and-glory", "tier")`. The dialog's own `args.tier` fails against vehicles.
- Ruin is `game.wng.RuinGloryCounter.changeCounter(1, "ruin")`. `game.counter.change` throws.
- `applyHealing` needs a second argument, and fails on vehicles. `$Heal` works on both.
- Vehicles have no Attributes, Resolve, Conviction, Shock or Mob. A script that can reach one checks first.
- `actor.hasKeyword` is not ready in `prepareBaseData`. Use `prePrepareDerivedData`.

## Testing in Foundry

- `docs/live-testing.md` is the plan and the record: what to test, what to expect, and what to do when it fails. Fill in
  its Result column.
- One fault at a time wastes the maintainer's time. Finish a round, then report everything it found, once.
- `npm run automate` that says "0 sources changed" needs no pack and no import: reload the page.
- Use a test world, never the campaign world.
- Close the world before `npm run pack` or `npm test`. Foundry locks the packs while a world is open.
- Foundry changes files in `packs/` when it opens them. Never commit those. Before a pull, close Foundry and
  run `git restore packs` and `git clean -fd packs`.
- A Threat already in a world keeps its old data. Import it again after repacking.
- Switch off the older tg-aoa modules. They can overwrite this module's weapon traits.
