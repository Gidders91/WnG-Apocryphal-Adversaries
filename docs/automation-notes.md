# Automation notes

Background for anyone changing the rules in `src/automation/`. `CLAUDE.md` has the rulings and commands,
the README explains the format. Last updated for W&G 8.3.0 and Foundry 14.

## State

- All ten factions are scripted: 1,319 rules, 2,005 scripts, 4,201 effects, 135 Fear or Terror tests.
- About 430 distinct rules stay as text. Most are movement, extra attacks or turns, summoning, Ruin refunds,
  lists of known powers, or options for the GM.
- The seven rounds in `live-testing.md` were played in Foundry on 30 December 2026. `sweep-report.md` is the check of the whole
  module that followed, with what became of each finding. `clash-report.md` is the review beside the premium modules.

## Open questions

- **Printed content that is not an item.** The Vehicle AI (T'au p.52, a crew member with
  Default 3, Awareness 4, Ballistic Skill 4 and Pilot 4) is in the notes of the vehicles.
- **Warbike ov da Aporkalypse.** The book prints its Wounds as "17 (12)" and does not explain the bracket. The sheet has 17.
- **Aspect Armour and Ghostplate without Power Field.** Crimson Hunter, Nuadhu, Shining Spears and their Exarch,
  Scourge and Solarite wear armour that has the trait in the *Apocrypha*, but their Determination does not
  mention Mortal Wounds. They do not have the trait. Nor does the MV84 Shielded Missile Drone.
- **Agile armour.** The *Apocrypha* (p.396 to 398) has an Agile trait: Agility in place of Toughness for
  Determination. It explains the dice of the Wyches, the Anathema Psykana and the four Assassins, who have an
  option for it. It could become an armour trait in `TGInitialisation.js`, beside the weapon traits.
- **Legion, Clan, Dynasty, Craftworld, Sept, Kabal, Cult, Coven and Hive Fleet** are keywords with the rule on them. Drop one on a Threat, and it takes the
  place of the placeholder of its group, such as [CLAN]. See "Rules of a keyword" below.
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

- **Texts.** Rules texts have the PDF's wording. About 45 have no usable printed text and stay as they were. General rules that the
  book prints once ("see page 7") stand in full on each sheet. Plain misprints are corrected (cannont, Tenacles, "One of more"),
  and so are lines that name the wrong Threat (Karandras on Maugan Ra's sheet), unless the book means the class.
- **Page references** are links. Where the page holds the rule and there is no entry to link to, its text is on the sheet instead:
  Daemonic Terror, Daemonic Manifestation, Vox-Caster, Battlesuit, Marked, Vehicle AI. A discipline, Mark or other list is a line of links, one for
  each entry, because a link to a folder only opens the folder's settings. Links to the core rules and to
  *Church of Steel* need `wng-core` and `wng-cos`.
- **Auras count once.** The same aura from two sources has its effect once, unless print says otherwise. `tools/automate.mjs` adds the
  check. Of several leaders, the best one lends their Resolve.
- **Auras that include their owner** are two effects with one name: the live aura for the others, and one for the owner, like the Shimmershield of
  `wng-xenos`. "Once" compares the rule and its script, not the name alone, so a premium aura with the same name does not silence ours.
- **Inflict** lands when a hit deals Wounds, Shock or Mortal Wounds, as the maintainer ruled, because the system's Damage effects do. Core p.209 asks
  for a Wound. The effects come from the traits (`inflictEffects` in the tool): one for each Condition, and On Fire for a Flamer. Weapons under
  Plague Weapons and the Vomitryx do not burn. Five deal no damage, so theirs are Target effects, applied from the card: Thunderous Headbutt (Nork
  Deddog), Webber (Arbites Gunner), Gloom Canister (Eshin Deathmaster and Gloom-Runners), Plague Skull of Glothila.
- **Inflict on other weapons** by a rule (Toxin Sacs, the Icon Bearer's Chaos Icon, Icon of Flame, Gorgon) is a script on the wielder.
- **Premium weapons** keep what their authors built. Where they have the Inflict trait and no Damage effect, as in `wng-core`, `wng-xenos` and
  `wng-cos`, the Condition is applied by hand. A Flamer without an effect of its own still sets On Fire through the trait.
- **Rules of a keyword** are on the keyword, in its keyword group, as the maintainer ruled. That is 57 keywords: 16 Legions and Warbands, 7 Clans, 6 Dynasties,
  5 Craftworlds, 6 Septs, 4 Kabals, 3 Wych Cults, 3 Covens and 7 Hive Fleets. Every sheet with the keyword has the rule, also where the stat block does not name
  it: the 16 DEATH GUARD (PDF p.91), Fabius Bile, Lucius, Magnus, Rubric Marine, Scarab Occult Terminator, Obyron, Vect, Aurelia Malys, Lelith Hesperax, Aun'Shi,
  Aun'Va, Farsight, Shadowsun, Darkstrider, Longstrike and the Warbike ov da Aporkalypse.
  - "Phaeron of Sautekh" (Imotekh) and "Nemesor of Sautekh" (Zahndrekh) keep their printed text. The effect is on SAUTEKH.
  - **Numbers that include the rule:** the sheet shows the printed number, and the keyword adds its part. Resolve: Abaddon, Haarken, Iyanna, Yriel, Imotekh and
    Zahndrekh. Resilience: Grotsnik. Strength 11 and Speed 8: Fabius Bile. Speed: Wazdakka 7, his Warbike 67. Nazdreg's Kustom Blast-X: 21-42-63 and Rending (1),
    but his Stikkbomb prints neither.
  - **Numbers that leave it out:** the sheet keeps the printed number, and the bonus is an option that ticks itself. Obyron (Resolve 6 at Willpower 7): +1. Vect
    (Resolve 11 at Willpower 12, Determination 4): + Tier on both. Farsight (Conviction 6 at Willpower 6): +2.
  - **The Thousand Sons** roll +2 dice for Determination through the keyword. Their printed Psychic Mastery is taken to include the +2.
  - **Extra Speed for one turn** (a Charge, Run, Sprint or Advance) is a button on the Effects tab, as on The Red Grief in `wng-aeldari`. It goes when the turn ends:
    Red Corsairs, Novokh, Biel-Tan, Saim-Hann, Cult of the Red Grief, Behemoth, Kraken and the Fire Caste of Vior'la.
  - **By hand:** Cult of Strife and T'au Sept, which have no effect. Fall Back (Kraken, Blood Axe). The Speed of a vehicle that an Evil Sunz owns. What the Septs
    give to an Air Caste's vehicle. The Fire Caste of Vior'la's +1 Speed in the first round.
  - KHORNE, NURGLE, SLAANESH and TZEENTCH have the group MARK OF CHAOS, and ELDRITCH RAIDERS has COTERIE, as in the premium modules. UNDIVIDED has no group: the PDF calls
    it the lack of a Mark. The Marks themselves stay talents, because the stat blocks print them as abilities.
- **Night Lords.** "Creatures within 9m" are friend and foe, as the maintainer ruled. Only those with the NIGHT LORDS keyword are spared.
- **Nihilakh.** "1 Ruin at the start of each turn" is every combatant's turn, as the maintainer ruled. However many Nihilakh are in the combat, it is 1 Ruin, and
  none once all of them are marked as defeated. The world's highest Ruin (`ruinMax`) still holds.
- **Tables and stat blocks that differ.** A weapon table or a rule page is the item, a stat block is the sheet. They differ here:

  | Entry | Item, from the table | Sheet, from the stat block |
  | --- | --- | --- |
  | Heavy Flamer (Heretic Astartes) | Range 4-8-12 | 6-12-18: Chaos Terminator, Helbrute |
  | Rail Rifle | Range 15-30-45 | 18-36-54: Pathfinder |
  | Fireblade Pulse Rifle | +2ED, AP -2, Rapid Fire (2), Reliable | +1ED, AP -1, Rapid Fire (1) |
  | Neutron Blaster | Damage 11 | 12: Vespid Stingwing |
  | Pulse Blaster | Spread | No Spread: Breacher |
  | Seeker Missile | No note | "One Shot Only" on the vehicles |
  | Photon Grenade | Blinded and Staggered | Blinded only |
  | The Clans, Black Legion, Red Corsairs, Alaitoc, Iyanden, Ulthwé | The full rule | The named characters: their own wording. Ghazghkull and Zagstruk print GOFF without the Strength |

  The Piranha Fusion Blaster prints no traits in the table, so it has those of the Piranha's stat block. The Ion Cannon of the Hammerhead and the Barracuda is printed
  by name only, so it is the one of the table, with Supercharge. The EMP Grenade prints "Special" and does not say what it does.
- **Untouchable** (the Anathema Psykana, Culexus): the book does not say whether +3 and +4 add up. The highest counts, as the maintainer ruled. It
  also counts when only the target of the power is in range, so everyone in range shows the effect.
- **Space Marine Implants** make the owner immune to Bleeding, as in `wng-core`.
- **Battlecries against Resolve** (DAKKA!, Get Stuck In!, Give it Sum Dakka!) are one Ballistic Skill test with the target's Resolve as its DN. A vehicle has no
  Resolve: the DN is 0, and the GM decides. The Shoota Boy prints "a Pinning Attack", which uses the same test, as the maintainer ruled.
- **Shrouding Spores** (Venomthrope) count as full cover, so they do not add to cover. The printed Defence 3 does not include them.
- **T'AU EMPIRE** in a rule also finds `T’AU`, as `wng-xenos` writes it, and both apostrophes.
- **Icons.** A 4 or 5 is one Icon, a 6 is an Exalted Icon and counts as 2. For Automated Armour Defences a 6 is not an Icon as well.
- **Mortal Wounds to a Mob** outside an attack remove one member each.
- **The Warp Storm** (Daemonic Legions p.7 to 8) is 18 abilities in the compendium. Give a Daemon the ones the scene allows. Using one costs its Ruin (from the
  counter the system takes only 1, see `system-faults.txt`) and offers its effect, to apply to the tokens it covers. Effects for "this round" end with the round. Descending Shadow counts as full cover, so it does
  not add to cover. Lightning Speed, Mesmerising Dance, Otherworldly Tread and Primeval Terror have nothing to apply.
- **Pictures.** Nine entries pointed at files that do not exist. The Farseer and Eldrad Ulthran have the Farseer and Warlock token of `wng-xenos`,
  Be’Lakor the picture of the Daemon Prince of Chaos. The Annihilation Barge, Night Scythe, Monolith and the three C’Tan Shards have Foundry's
  target icon, because the premium modules have no picture of them.
- **The DN of an attack** never drops below 1, as the maintainer ruled. `scripts/module.js` sees to that in every attack dialog, after range and
  called shots. It holds for weapons, powers and abilities, for every actor in the world. Resolve tests that pass by themselves are not attacks.
- **The penalty of a Multi-Attack** never drops below 0, as the maintainer ruled: 2 DN for each extra target, 1 with a Reaping weapon. The rules that
  lower it (Second Strike, Dual Wield, The Murderdance and the like) take off no more than is left, also when a Threat has several. Spray Shot is the
  system's own and comes after them, so with one of those rules it can still go further, down to DN 1.
- **Speed Freeks** (Warbiker, Speedboss, Wazdakka) show the printed Conviction and Resolve. Their +2 while mounted is an option that ticks itself, +3 at
  Breakneck Speed is a second one.
- **Inspirational Defiance** (Aun'Shi, T'au p.46). The book breaks off: "are charged, they may". The sheet keeps upstream's ending, as the
  maintainer ruled. It has no script.
- **Imotekh** rolls 5d6 for Resurrection Protocols, as the maintainer ruled. The book prints "d6" without a number (Necrons p.38). His
  Determination text is the maintainer's as well.
- **Differences that came with the PDF's wording.** Illuminor Szeras and Typhus print no Determination against Mortal Wounds, so they do not roll it.
  Slaangor Fiendbloods, Tzaangor Enlightened and Tzaangor Shaman have no Dark Pacts: no HERETIC ASTARTES, and no mention in print. Huron
  Blackheart keeps his, because p.13 gives them to every HERETIC ASTARTES. Death Guard sheets say "Spend 1 Ruin to roll", as printed, and Mark of Nurgle
  says they need not.
- Threats have no Rank, so "+Rank" uses the Tier (Power of Tides).
- The Fellgor Chaos Icon prints no range. It uses 18m, like the Iconarch.
- Auras for `[LEGION]`, `[REGIMENT]`, `[SEPT]`, `[CRAFTWORLD]` and `[DYNASTY]` reach any ally of that
  faction, because the GM replaces the placeholder.
- Contagion Range is measured from the GM's current Ruin each time a Contagion is used, including Vector
  of Disease and Toxic Presence.
- Marked prints +2 dice for any ranged attack. It is ticked for T'au attackers only, and others can tick it.
  A T'AU EMPIRE attacker, or an ally under Unifying Influence, uses up one instance.
- Dark Pacts: the boon is for the Threat that swears the Pact, and cannot be given to a target. Command the Damned (Legionary
  Aspiring Champion, p.15) and Exalted Pact (Exalted Champion, p.50) print that Legionaries nearby share it. The maintainer
  ruled on 1 January 2027 that a Pact is individual, so the GM gives that by hand. The boons last until the Champion's next turn, as
  the maintainer ruled, and Implacable until that turn ends, as printed. The effects show the printed text (Heretic Astartes PDF p.13).
- Ded Killy is read as 2 off the Multi-Attack penalty, plus 1 for each ranged weapon or Dread Klaw.
- A Red Skull Kommando whose `[CLAN]` is not filled in counts as a Blood Axe.
- The PDF prints how many Determination dice a Threat rolls, but seldom why. The difference from Toughness is
  an option named after the rule beside the dice (Extensive Bionics, Lightning Reflexes) or its other source.
  Fated Survival is read as using Willpower.
- The Dark Apostle prints two Resiliences: 13 (Power Armour) and 12 (Sigil of Corruption, *4 AR). He wears both.
  The higher AR counts, and the traits of both apply (Core Rulebook p.231), so AP is ignored at 13.
- Stat blocks with a force field on top of other armour work the same way (Creed, Autarch, Necron Overlord and 12
  more): both are worn, so AP is ignored. Take the field off the sheet if AP should count.
- Threats without a separate field item: the MV-4 has the Power Field trait on its Armoured Shell, and Iyanna on
  the Armour of Vaul. Her Force Shield adds nothing to the printed Resilience and Defence, so it is not an item.
- A Shadow Field is an armour item. When it fails, its script takes it off, and with it the 9d6. Equip it again for
  the next scene.
- Mandrakes have Umbral Form (*3 AR) as armour, as printed. Their +2 Defence is an effect on Umbral
  Entities. In an area of shadow they gain +Tier Resilience: `scripts/umbral-entities.js`, the maintainer's own script,
  switches it from the scene's lighting. The PDF gives no level, so the maintainer ruled on 1 January 2027: shadow starts at
  darkness level 0.5, outside every light source, its dim light included. Global Illumination is not a light source. A
  darkness source always counts as shadow. In a scene without lighting, use the button on Umbral Entities.
- The Arbites Subductor's 6 AR is read as 4 for the carapace, as on other Arbites, and 2 for the shield.
- Options are included but switched off: Daemon Prince marks, Mortarion's Contagions, Angron's Wrathful
  Presence, Strain Leader, Dishonoured, Star-Buckler, Kustom Force Field and similar.

- Traits and relics of the Legions: auras look for the Legion's own keyword, so replace `[LEGION]` on the allies.
  Loyalty's Reward is a weapon upgrade, to drop on a weapon. Hydra's Teeth and Hyper-Growth Bolts are ammo, to
  choose on the weapon's sheet.
- Ghostplate (4/*2 AR) and Da Krushin' Armour: AP cannot reduce the armour below 2 and 4. This is counted after Rending.
- Potency is chosen on the chat card. A choice for damage counts by itself. Most others are applied by hand.
- The six Infernal Pacts are items with an effect. The Master knows two of them, so his sheet links to all six. By hand: Reactions and Reflexive Actions
  (Capering Imps), the third Ritual Point (Diabolic Savant), and every re-roll, which is a line on the card.
- The nine Ritual Effects (p.123 and 124) are items, and each of the seven Threats with Cabbalistic Rituals has them all. The points are counted by hand.
  Kindred Sorcerers, Wrath of the Immaterium and Pact from Beyond are options in the dialog of a power, for the GM to tick. Echoes from the Warp rolls its own
  test. Malevolent Charge is applied from its card. Imbued Manifestation and Cabbalistic Focus are a line on the card of an activated power. Warp Sight and
  Psychic Maelstrom are another target and another power, so they stay text.
- **Pact from Beyond.** The system rolls for every power, so the power rolls no dice against DN 0. That succeeds without Potency, Complication or Perils.
- **Orders.** An Order that only grants a move or an attack has no effect. Suppression Fire! is an option on the next ranged attack against one enemy: the DN
  is its Resolve, the attack deals no damage, and the GM chooses Hindered or Vulnerable. A vehicle has no Resolve, so the option does not show.
  Pound Them to Dust! goes on the vehicle, whichever crew member fires.
- **The Blood Tithe** (p.153): its seven effects are items, and each of the eight World Eaters has them all. The points are counted by hand. The GM uses the
  effect, targets everyone it reaches and applies it from the card. It ends with the round.
  - Rage-Fuelled Invigoration only marks the token: neither this module nor the premium ones automate Speed on a Charge.
  - Total Carnage: a melee attack with a 6 deals at least 1 Wound. If the target rolled Determination, its result stands.
- **Invocations of the Ethereals** (T'au p.34): five items, on all three Ethereals. Each has its own DN 3 Persuasion test and its 1d3 Shock.
- **Powers of the C'Tan** are six items. The ability on the Shards links to them: drag the one that the Shard knows onto its sheet. Each costs 1 Ruin.
  - Roll Damage gives the Mortal Wounds, one roll for all targets. The Conditions come with the damage. Restrained and Blinded end with the victim's
    next turn. Whoever was already Restrained or Blinded stays so.
  - Time's Arrow: its effect compares 1d6 + twice the Tier with the target's maximum Wounds and says what happens. The GM removes the target. Roll
    Damage is for a player who spends 1 Wrath instead.
  - Transdimensional Thunderbolt: Roll Damage is for the enemy selected. Target the others within 5m and apply the effect, which rolls the 1d6 for each.
  - A Mob loses no members to Roll Damage (fault 16 in `system-faults.txt`). Take them off by hand.
- Some effects wait for the GM. Burning Omen: apply it if the Avatar's 1d6 is an Exalted Icon. Desecration of Worlds: apply it to each
  enemy who enters the area or begins a move in it, and it rolls the 1d6. Agonise Machine Spirits: apply it after a successful test.
  Da Krunch: apply it again when the power repeats, and whoever is Prone becomes Staggered.
- A vehicle has no Attributes and no Resolve. Psychic Maelstrom and Phantasmagoria pass it by. Burning Omen deals its Mortal Wounds, and
  the GM decides whether the vehicle burns.
- Phantasmagoria and Desecration of Worlds in `wng-daemons` are other rules under the same names. Ours follow our own PDFs.
- Full Auto adds the roll of a dice Salvo. Spray Shot does not.
- "May replace X with Y" is mostly not on the sheets, but Y is, unequipped.
- The Beast Boss on Squigosaur keeps the combined profile. The Squigosaur and Big Chompa have sheets of their own as well.
- The Spanners and the Shroud Runner are variants of the Burna Boy, Loota Boy and Ranger, with the printed adjustments.
- Alien Cunning (Tyranids) prints "gain 2 Threat". There is no such statistic, so it gives 2 Ruin.
- Vehicle upgrades go on the vehicle, and reach the weapons that its crew fires. A dialog option does not: the dialog only
  knows whoever fires and the weapon. The Velocity Tracker of the Skyray is therefore on its weapons. The one in the
  compendium is for battlesuits, and does nothing on a vehicle. The Crystal Targeting Matrix uses the best
  Psychic Mastery rating in the crew. Star Engines are switched on by hand. A Spectral Shield knows LAS weapons by keyword or
  name. Automated Armour Defences hit the targeted enemy, or else the nearest.
- Dermic Symbiosis and the Solid-Image Projection Unit are armour items, worn beside the Threat's own armour.
- The Miasma Cannon is two items, one for each printed profile.
- Lance, Mounted, Blessed, Steadfast, One Shot Only and Limited are text. None of the PDFs explains them.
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

Determination dice, ruled slips on 30 December 2026. The sheet's text has the calculated number as well, so that it
agrees with the roll:

| Threat | Calculated | Printed | Likely cause |
| --- | --- | --- | --- |
| Knight-Commander Pask | 4 | 3 | Tank Commander's stat block |
| Vashtorr the Arkifane | 11 | 9 | Daemon Prince's stat block |
| Karanak | 8 | 6 | Flesh Hound's stat block |
| Exalted Flamer | 6 | 5 | Flamer's stat block |
| Canoptek Plasmacyte | 7 | 3 | Canoptek Scarab's stat block |
| Asdrubael Vect, once his Shadow Field fails | 4 | 3 | Archon's stat block |
| Reaver | 6 | 5 | Wych's stat block. His Wychsuit is Agile, and his Agility is 6 |
| Fire Dragon Exarch | 5 | 4 | The other Exarchs, with Toughness 4 |
| Old Zogwort | 9 | 8 | Weirdboy's stat block |
| Ur-Ghul | 4 | 6 | Sslyth's stat block |
| Mogul Kamir | 5 | 4 | Fits Toughness 4 |
| Clawed Fiend | 8 | 4 | |
| Tank Crew | 3 | 2 | |
| Canoptek Spyder, Canoptek Reanimator | 11, 9 | 10, 8 | |
| Stormboy | 7 | 6 | |
| Cryptek Technomancer | 5 | 6 | |
| Illic Nightspear, Kroot Shaper | 4 | 3 | |
| Longstrike | 3 | 4 | |

The Clawed Fiend prints 1 Wound. The maintainer chose 10.

Defence, Resilience and the rest of the hidden bonuses, removed on the maintainer's word (30 December 2026). The
causes are deduced from the printed numbers:

| Threat | Value | Calculated | Printed | Likely cause |
| --- | --- | --- | --- | --- |
| Knight-Commander Pask | Defence, Resilience | 4, 8 | 3, 7 | Tank Commander's stat block |
| Zodgrod Wortsnagga | Defence | 4 | 3 | Runtherd's stat block |
| Vashtorr the Arkifane | Resilience | 19 | 14 | Daemon Prince's stat block |
| Sslyth | Resilience | 11 | 8 | Kabalite Armour on Toughness 3 |
| Aun'Va | Defence, Resilience | 3, 9 | 6, 6 | Aun'Shi's Defence. The Hover Throne's *5 AR is not in the total |
| Crisis and Broadside suits | Defence | 3 | 5 | Stealth Field of the Stealthsuits |
| Crisis, Broadside and Stealthsuits | Passive Awareness | 4 | 3 | Rounded wrong, then repeated |
| Plasmancer, Psychomancer | Defence | 4 | 6 | Timesplinter Mantle of the Chronomancer |
| Wurrboy | Resolve | 5 | 3 | Reluctant, of the Weirdboy |
| Hrud Clawlord | Conviction, Resolve | 3, 2 | 1, 1 | Verminkin's stat block |
| Catachan Devil, Traitor Enforcer, Primaris Psyker | Resilience | 9, 8, 8 | 8, 7, 7 | The +1 is missing |
| Jarran Kell, Mogul Kamir, Clawed Fiend | Resilience | 10, 10, 12 | 9, 9, 11 | The +1 is missing |
| Daemon Prince, Trazyn, Ghazghkull | Resilience | 15, 15, 20 | 14, 14, 19 | The +1 is missing |
| Nazdreg, Warboss in Mega-Armour | Resilience | 18 | 17 | The +1 is missing |
| Autarch | Defence, Resilience | 8, 12 | 9, 13 | Fits a Force Shield of 4 AR |
| Prince Yriel | Defence | 8 | 9 | Fits a Force Shield of 4 AR |
| Mandrake and the five specialists | Resilience | 7 | 8 | Fits 4 AR |
| Harker, Crimson Hunter, Navis Sergeant-at-Arms | Resilience | 10, 8, 8 | 11, 9, 9 | Fits 1 AR more |
| Angron, both Eightbound | Resilience | 21, 14 | 19, 12 | Fits 2 AR less |
| Pale Seer | Resilience | 9 | 6 | His 3 AR is not in the total |
| Aquilon Tempestor, Al'rahem | Defence | 4 | 3 | |
| Vargard Obyron | Defence | 5 | 4 | |
| Ripper | Defence | 5 | 4 | Small's +1. The Core Rulebook (p.191) names it as Tiny, +2 |
| Grotesque, Haemonculus | Resilience | 8, 6 | 9, 7 | |
| Gretchin, Kommando Grot | Resilience | 3 | 4 | |
| Ur-Ghul, Mortarion | Conviction | 2, 9 | 1, 8 | |

Found by comparing every sheet again. These also show what the system calculates:

| Threat | Value | Calculated | Printed |
| --- | --- | --- | --- |
| Autarch, Knight-Centura | Conviction, Resolve | 6, 5 | 5, 4 |
| Abyssal, Nightfiend, Dirgemaw, Chooser of the Flesh, Shadeweaver | Conviction, Resolve | 3, 2 | 4, 3 |
| Technomancer, Chronomancer, Plasmancer, Psychomancer | Conviction, Resolve | 6, 5 | 7, 6 |
| Fellgor Shaman | Conviction, Resolve | 4, 3 | 2, 1 |
| Squigosaur, Big Chompa | Conviction, Resolve | 6, 5 | 5, 4 |
| Snotling | Conviction | 1 | 0 |
| Krootox | Defence | 3 | 4 |
| Spore Mine | Defence | 2 | 1 |
| Tzaangor Shaman and Enlightened | Defence, Passive Awareness | 4, 5 | 3, 6 |
| Slaangor Fiendbloods | Passive Awareness | 6 | 12 |

Passive Awareness is printed 1 lower, because half was rounded down, for the Commissar, Chenkov, Primaris Psyker, Ratling, Stumper
Muckstart, Squigosaur, Swooping Hawk and Exarch, Warp Spider, Dark Reaper, Shining Spears, Vashtorr and nine TZEENTCH Daemons (Flamer,
Exalted Flamer, Screamer, Disc, Changecaster, Fateskimmer, Fluxmaster, Blue Scribes, Changeling).

Left as printed:

- Blightlord and Deathshroud Terminators roll 2 dice more for the Cataphractii Field Generator (*Apocrypha* p.406). The
  Lords of Contagion and Virulence and Typhus wear the same armour and print Toughness only, so they do not.
- Eshin Deathmaster, Eshin Gloom-Runners, Cyber-Mastiff and Gheistskull roll exactly their Agility. No rule says so, but
  the *Apocrypha* prints the same for the last two (p.462 and 470).
- Wrack and Acothyst print Resilience 8 without a reason. They have Gnarlskin, +2 Resilience (*Apocrypha* p.454, Wrack
  wargear on p.96). The three C'tan Shards print 16, 16 and 17. They have a Necrodermis of 4, 4 and 5 AR, the body that
  their text describes (Necrons p.33). The stat blocks name neither.
- 56 HERETIC ASTARTES print Resolve equal to Willpower. The sheet shows 1 less, and Space Marine Implants add the die
  to Resolve tests. Rules that read Resolve as a number (a leader's Resolve, Neural Shredder, Abyssal Staff, The Dark
  Creed) use `$FullResolve`, which counts it. The source is Honour the Chapter, Core Rulebook p.29.
- Towering Arrogance gives +2 Resolve, but Aurelia Malys' printed Resolve 7 only includes +1.
- Traitor's Laurels raise "Personal Threat" by 1, which is not a statistic. It has no script.
- Skills printed below their attribute, which the system cannot show: Mad Dok Grotsnik Awareness 4 (Intellect 5), Makari Weapon
  Skill 5 (Initiative 6), Athletics of Squigosaur (10), Talos, Maulerfiend, Venomcrawler, Bloat-drone, Blight-hauler (8), Kroxigor (7) and
  Lictor (12), Ballistic Skill 5 of Reaver and Hellion (Agility 6) and 4 of the T'au drones that shoot (Agility 5).
- Two skill lines that look copied, left as they were on the maintainer's word (30 December 2026). Tzaangor Enlightened print
  the Shaman's Psychic Mastery 8, though they are no PSYKER: the sheet has Psychic Mastery 6 and Weapon Skill 8. The Arbites
  Gunner prints the Chirurgant's Medicae 8: the sheet has 6.
- Wording that looks copied from another entry, kept as printed: Star Engines says "fitted with Vectored Engines", the
  Maw-Claws' profile is headed "Scythes of Tyran", the Squigosaur's Onslaught names a Squighog Boy, and the Kabalite
  Agent's Never Stationary names a Kabalite Warrior.
- Keywords that look like slips: the Crimson Hunter Exarch prints no EXARCH, Kheradruakh no SHROUDED, and Ur-Ghul prints
  SSLYTH. The sheets have the likely ones. CHIEFTAN, XVBB, BEASTS and T'AU EMPIRE EMPIRE are spelled right on the sheets.
- Weapon traits that look forgotten, kept on the sheets: Pistol on the Inferno Bolt Pistol of four Sorcerers, Heavy (6) on the
  Havoc Autocannon.
- Four Kasrkin (Sergeant, Combat Medic, Recon Trooper, Vox-Trooper) print no grenades, so the sheets have none.
- The Scourge and Solarite have wings and Flight on the sheet. The book prints Speed 8 without Flight.
- Melee totals below the wielder's Strength: The Chirurgeon 10, Kommando Rokkit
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
- `applyHealing` fails on vehicles. `$Heal` changes their Wounds directly.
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

- A condition applied through an item effect loses its number (Poisoned 5 becomes 1). The effect's filter, which runs just before, adds the
  condition with its number instead. Entry 14 in `system-faults.txt`.
- The core Flamer trait asks for `onFire`, but the condition is `onfire`, so it never applies. This module's
  Flamer does. Entry 15.
- Rolling Determination with global Ruin gives an error, and the Ruin is not deducted.
- Mortal Wounds dealt to a Mob outside an attack are ignored. The scripts remove members directly.

Faults that this module does not work around, such as Heavy never ticking itself, are in `system-faults.txt`, with a fix.
