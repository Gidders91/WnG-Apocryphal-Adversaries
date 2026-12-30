# Automation notes

Background for anyone changing the rules in `src/automation/`. `CLAUDE.md` has the rulings and commands,
the README explains the format. Last updated for W&G 8.3.0 and Foundry 14.

## State

- All ten factions are scripted: 1,194 rules, 1,769 scripts, 3,527 effects, 130 Fear or Terror tests.
- About 420 distinct rules stay as text. Most are movement, extra attacks or turns, summoning, Ruin refunds,
  lists of known powers, or options for the GM.
- The first live test (30 December 2026) confirmed that On Fire and Marked apply. The faults it found are
  fixed, but those fixes and the Regimental Doctrines have not been tested in Foundry yet.

## Open questions

- **Hidden stat bonuses.** Of the 322 that the original sheets stored in `system.combat.*.bonus`, 64 are left on 57
  Threats (`npm run stats` lists them). They make the sheet match the book. The causes below are deduced from the
  printed numbers, and the maintainer has not decided yet:
  - 5 have a real source that the stat block does not name. Wrack and Acothyst +2 Resilience is Gnarlskin
    (*Apocrypha* p.96 and 454). The three C'tan Shards +4, +4 and +5 is their Necrodermis body (Necrons p.33).
  - 22 are copied from another stat block: Pask from the Tank Commander, Vashtorr from the Daemon Prince, Zodgrod
    from the Runtherd, Sslyth from the Kabalite Armour wearers with Toughness 3, Aun'Va from Aun'Shi, the Crisis and
    Broadside suits from the Stealthsuits, the Plasmancer and Psychomancer from the Chronomancer, the Wurrboy from the
    Weirdboy, and the Clawlord from the Verminkin.
  - 11 are a Resilience without the +1: Catachan Devil, Kell, Kamir, Primaris Psyker, Clawed Fiend, Daemon Prince,
    Traitor Enforcer, Trazyn, Ghazghkull, Nazdreg and the Warboss in Mega-Armour.
  - 16 fit another AR than the one printed: Autarch, Yriel, the six Mandrakes, Crimson Hunter, Harker, Navis
    Sergeant-at-Arms, Pale Seer, Angron and both Eightbound.
  - 10 are out by 1 without a clear cause: Aquilon Tempestor, Al'rahem, Obyron, Ripper, Grotesque, Haemonculus,
    Gretchin, Kommando Grot, Ur-Ghul and Mortarion.
  The others now come from the ability or armour that prints them, or were wrong and are removed.
- **Aspect Armour and Ghostplate without Power Field.** Crimson Hunter, Nuadhu, Shining Spears and their Exarch,
  Scourge and Solarite wear armour that has the trait in the *Apocrypha*, but their Determination does not
  mention Mortal Wounds. They do not have the trait. Nor does the MV84 Shielded Missile Drone.
- **Agile armour.** The *Apocrypha* (p.396 to 398) has an Agile trait: Agility in place of Toughness for
  Determination. It explains the dice of the Wyches, the Anathema Psykana and the four Assassins, who have an
  option for it. It could become an armour trait in `TGInitialisation.js`, beside the weapon traits.
- **Legion rules.** The rules that a Legion or warband keyword grants (PDF p.9 to 11) are not items, unlike the
  Craftworld, Sept and Regiment ones. Only Abaddon, Haarken and some cult Legion Threats have theirs on the sheet.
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
- The PDF prints how many Determination dice a Threat rolls, but seldom why. The difference from Toughness is
  an option named after the rule beside the dice (Extensive Bionics, Lightning Reflexes), or "Printed Dice"
  where no rule is named. Fated Survival is read as using Willpower.
- The Dark Apostle prints two Resiliences: 13 (Power Armour) and 12 (Sigil of Corruption, *4 AR). He wears both.
  The higher AR counts, and the traits of both apply (Core Rulebook p.231), so AP is ignored at 13.
- Stat blocks with a force field on top of other armour work the same way (Creed, Autarch, Necron Overlord and 12
  more): both are worn, so AP is ignored. Take the field off the sheet if AP should count.
- Threats without a separate field item: the MV-4 has the Power Field trait on its Armoured Shell, and Iyanna on
  the Armour of Vaul. Her Force Shield adds nothing to the printed Resilience and Defence, so it is not an item.
- A Shadow Field is an armour item. When it fails, its script takes it off, and with it the 9d6. Equip it again for
  the next scene.
- Mandrakes have Umbral Form (*3 AR) as armour, as printed. All but Kheradruakh still store +1 Resilience.
- The Arbites Subductor's 6 AR is read as 4 for the carapace, as on other Arbites, and 2 for the shield.
- Options are included but switched off: Daemon Prince marks, Mortarion's Contagions, Angron's Wrathful
  Presence, Strain Leader, Dishonoured, Star-Buckler, Kustom Force Field and similar.

- Traits and relics of the Legions: auras look for the Legion's own keyword, so replace `[LEGION]` on the allies.
  Loyalty's Reward is a weapon upgrade, to drop on a weapon. Hydra's Teeth and Hyper-Growth Bolts are ammo, to
  choose on the weapon's sheet.
- Carve the Runes does not print by how much Strength rises. It uses +1, like its Ruin.
- Twisted Regeneration leaves 1 Wound for each Icon, "the total rolled".
- The Techno-Venomous Mechatendrils print damage 10, as on the Warpsmith's own, so they store Strength + 1.
- The Voice of Lorgar and Trophies of Slaughter widen auras by themselves. Prayers and other one-off areas only
  get a reminder, because the system places them with their stored size.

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
| Knight-Centura | Voidsheen Cloak | *1 AR (and in the *Apocrypha*) | *2 AR |

Conviction and Resolve, treated as slips on the maintainer's word (30 December 2026). Willpower could be the
number that is wrong instead, as with the Daemon Prince of Chaos:

| Threat | Calculated | Printed |
| --- | --- | --- |
| Aun'Shi | 7 / 6 | 5 / 4 |
| Avatar of Kaela Mensha Khaine | 9 / 8 | 6 / 5 |
| Daemon Prince of Chaos | 8 / 7 | 9 / 8 |
| Eldrad Ulthran | 9 / 8 | 8 / 7 |
| Illic Nightspear | 6 / 5 | 4 / 3 |
| Lelith Hesperax, Urien Rakarth | 8 / 7 | 6 / 5 |
| Lictor, U'zuhl the Skulltaker | 6 / 5 | 5 / 4 |
| Lord Castellans Ursarkar and Ursula Creed | 7 / 6 | 6 / 5 |
| Mandrake, Scourge, Solarite | 3 / 2 | 4 / 3 |
| Mawloc, Trygon | 7 / 6 | 6 / 7 |
| Ogryn Bodyguard | 4 / 3 | 3 / 2 |
| Orikan the Diviner, both forms | 6 / 5 | 7 / 6 |
| Sergeant Lukas Bastonne, Tempestor Prime | 5 / 4 | 3 / 2 |
| Slaangor Fiendbloods | 5 / 4 | 2 / 1 |
| Wyrdvane Psyker | 5 / 4 | 6 / 5 |
| Zodgrod Wortsnagga | 5 / 4 | 4 / 3 |

Resolve is printed equal to Willpower, and is now 1 less, for 13 DRUKHARI (Kabalite Warrior, Sybarite, Kabalite
Trueborn, Lhamaean, Wych, Hekatrix, Hekatrix Bloodbrides, Reaver, Hellion, Beastmaster, Wrack, Acothyst, Haemoxyte)
and for 5 HERETIC ASTARTES without Space Marine Implants (Daemon Prince, Helbrute, Possessed, Magnus, Angron).

Passive Awareness was rounded down in print for Clawed Fiend (3, now 4), Mad Dok Grotsnik (2, now 3), Haruspex,
Hive Guard, Ravener, Tyrannofex and Tyrant Guard (5, now 6).

Left as printed:

- 56 HERETIC ASTARTES print Resolve equal to Willpower. The sheet shows 1 less, and Space Marine Implants add the die
  to Resolve tests. Rules that read Resolve as a number (a leader's Resolve, Neural Shredder, Abyssal Staff, The Dark
  Creed) use `$FullResolve`, which counts it. The source is Honour the Chapter, Core Rulebook p.29.
- Towering Arrogance gives +2 Resolve, but Aurelia Malys' printed Resolve 7 only includes +1.
- Aun'Va's Hover Throne prints *5 AR but Resilience 6, which is Toughness 3 + 1 + 2. The sheet has 2 AR.
- The Autarch prints Resilience 13 and Defence 9, and Yriel Defence 9. Their armour and Force Shield make 1 less.
- Traitor's Laurels raise "Personal Threat" by 1, which is not a statistic. It has no script.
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
- A dialog runs its scripts before it adds the weapon's damage, ED and AP, the range and called shots. A script that
  compares the ED or AP starts with `$TotalED` or `$TotalAP`.
- `applyHealing` fails on vehicles. The scripts change their Wounds directly.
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
