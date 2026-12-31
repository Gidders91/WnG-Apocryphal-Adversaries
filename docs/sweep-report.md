# Sweep of the module, 30 December 2026

State examined: `automation-phase-1` at `7228834`, W&G 8.3.0, Foundry 14.370, world `aoa-v9` at Tier 1.
Sections 1 to 9 describe that state. Section 10 says what became of each finding.

Page numbers are the pages of the faction PDFs. "Live" means seen in Foundry. "Code" means read, not seen in play.

## 1. Verdict

| Area | Result |
| --- | --- |
| Threat sheets, 574 | Statistics match print, apart from the differences in the notes and **one new one** (Warbiker) |
| Vehicles, 27 | Speed, Manoeuvrability, Resilience, Wounds, Size, crew and traits match print |
| Weapon profiles, 1,898 on Threats | No real error found. 277 could not be matched to a printed line by name |
| Scripts, 1,880 | 0 errors when run. **Three faults** in what they do, two of them wide |
| Missing content | One group: the Ruin options of the Daemons |
| Redundancy | 998 of the 1,880 library scripts are copies of another one |

## 2. Faults

### 2.1 Auras from two sources add up (high, live)

Two sources of the same aura option count twice, though the dialog shows one tick box.

| Test | Expected | Observed |
| --- | --- | --- |
| Infantry (Resolve 1) near a Castellan and a Lord Commissar (both Resolve 5), Fear test | 5 dice | **9 dice** |
| The same near two Castellans | 5 dice | **9 dice** |
| Determination of a victim near two carriers of Nurgle's Gift | −1 die | **−2 dice** |
| Attack on a Big Mek inside his own and a second Kustom Force Field | see question 1 | +4 Defence, +4 Resilience |

- **Print:** Heretic Astartes p.91 says that Contagions of the same name are not cumulative. "Use the leader's Resolve"
  can never give more than the leader has.
- **Cause:** the Warhammer Library merges dialog options with the same label and code, then runs the result once for each
  source (`warhammer-lib.js:15093` and `:15181`). That is meant for a Talent taken several times. It also merges different
  abilities with the same option, such as Senior Officer and Aura of Discipline.
- **Our part:** `$Contagion` (`heretic-astartes.yml:6`) prevents the doubling for damage. There the live result was
  correct, −1 Resilience. In dialogs it only guards the tick box. `UseLeaderResolve` (`shared.yml:209`) adds the difference
  each time it runs.
- **Reach:** 20 Threats share the Leader's Resolve option, 17 carry Nurgle's Gift. Ferric Blight, Nurgle's Fruit and
  Sanguous Flux use the same guard (code). In all, 76 aura options on 100 sheets add a number and could double.
- **Fix:** Leader's Resolve sets the pool to the better value instead of adding. Contagions run once per dialog. The rest
  depends on question 1.

### 2.2 Mortal Wounds do nothing to a Mob (high, live)

The chat says that the Mob suffers Mortal Wounds, but it loses nobody.

| Test | Chat | Mob of 5 afterwards |
| --- | --- | --- |
| Harbinger of Destruction (Cryptek Plasmancer) | "suffers 1", then "suffers 2 Mortal Wounds" | **5** |
| Plague Weapons, start of the victim's turn | "Received 1 Mortal Wounds" | **5** |

- **Cause:** the system ignores Mortal Wounds to a Mob outside an attack. Our snippet `$DealMortal` (`shared.yml:145`)
  handles that, but 24 calls do not use it.
- **Reach (code):** about 14 of the 24 can meet a Mob. Among them:
  - poison at the start of a turn
  - Haemovores (`drukhari.yml:632`), which also rolls for dead enemies
  - Automated Armour Defences (`tau.yml:531`)
  - Hyper-Growth Bolts, Executioner Pistol, Lethal Miasma, Pavane of Slaanesh, Psychic Stalk
  - Acid Blood, Acidic Ichor, Suppurating Plate, Chitin Thorns

  The other calls only hurt their owner.
- **Fix:** let `$DealMortal` take any target, and use it in all of them.

### 2.3 Drazhar's Second Strike has no script (medium, code)

- **Print:** Drukhari p.47, −2 DN on a Multi-Attack with two Dual Blades. The Klaivex (p.38) has the same rule.
- **Cause:** the rule looks for certain words (`shared.yml:345`). Drazhar's sheet says "reduce", the pattern wants "reduces".
- **Klaivex:** his option works, but it is ticked for the Single Blade as well.
- **Fix:** match both, and tick only for the profile with two Dual Blades.

### 2.4 Smaller gaps (low, code)

- **Re-rolls on Determination.** 38 Threats may re-roll some of these dice. 25 get a reminder in the chat, 13 do not: Yarrick,
  Leontus, Macharius, Konstantin, the Cyber-Horse, Asurmen, Be'Lakor, the Blue Scribes, Urien Rakarth, Mortarion, Magnus,
  Szeras and Trazyn.
- **Traitor Corpseman, Medicae** (Heretic Astartes p.29). Heals 1d3, but leaves out +1 for each Exalted Icon. The other
  medics count them.
- **A leader deleted from the world.** While his token is still on the scene, his aura hides the same option of a second leader
  nearby (live). Deleting the token as well clears it.
- **Eyez of Mork** (`wargear.yml:220`). Reads the actor in the way that failed for Dakka! on the Warbike. It only matters if the
  weapon is put on a vehicle.

## 3. Threat sheets against print

- **Warbiker** (Orks p.25). Print: Conviction 2, Resolve 1. Sheet: 4 and 3, because +2 "while mounted" is always on. The
  notes list this for the Speedboss and Wazdakka, not for the Warbiker. The printed +3 at Breakneck Speed has no script.
- **Imotekh** (Necrons p.38). Print says to roll "d6" without a number. The sheet rolls 1d6, other Necron nobles 4d6 to 6d6.
- **Daemon Ruin options** (Daemonic Legions p.7 to 8). About 16 are printed, six general and the rest per god. The module does not
  have them, and the notes do not mention it.
- **Legion rules** (Heretic Astartes p.9 to 11). Missing, and already listed in the notes.
- **Wording.** Of 3,097 distinct descriptions, 1,118 rules texts match print for less than 90% of their words. 1,063 of those came
  from upstream. Where I could compare the numbers in them, they agree with print. For 115 I found no printed paragraph to compare.

## 4. Redundancy

- **Library.** 1,880 scripts, but 882 different ones. The copies take about 50 KB of a 277 KB file. `return true;` is stored 181 times.
  Storing each once is safe in principle, because sheets refer to scripts by id. The ids would change, so Threats already
  in a world would need a new import.
- **Contagion range.** The same block is repeated in at least eight long scripts. One shared helper would do.
- **Weapon traits.** `TGInitialisation.js` has 1,188 lines, about 30 blocks with the same frame. A table of traits would be
  shorter. It works, so this is tidiness only.
- **Compendium.** Only two names occur twice, Delightful Agonies and Weaver of Fates. Both are printed in two disciplines.
- **Same name, different script.** 37 abilities. The differences follow print, except those in 2.3 and 2.4.

## 5. Improvements

1. **Tests that would have caught these faults:**
   - The stand-in for Foundry does not merge equal options, so it cannot see 2.1.
   - No test puts a Mob in front of every script that deals Mortal Wounds.
   - No test reports an ability that has a script on one Threat and none on another.
2. **14 dialog options are never offered in the stand-in world,** for example Mob Rule and Breach & Clear. A few more
   situations there would cover them.
3. **Mekaniak** (`orks.yml:112`) waits for the next chat message of any kind. A message from someone else at that moment
   would set it off early.
4. **`docs/automation-notes.md`, State.** It gives old counts (now 1,277 rules, 1,880 scripts, 3,691 effects) and says that nothing
   was tested in Foundry since.
5. **`module.json`.** Recommends core, apocrypha and xenos, but not `wng-cos`, and does not name `warhammer-lib`. Version and links are still
   upstream's. That is for the release, on the maintainer's word.

## 6. Tested live and correct

- Full check of all 601 entries against a character and a vehicle: 0 problems.
- Contagion: works at 1 m, stops at 8 m with Ruin 6. Resilience −1 once, even with two carriers.
- Pain Tokens: first Wound and kill give 2, two dead in a Mob give 2.
- Reanimation: rolls until an Icon, then the Necron stands up.
- Rites of Reanimation: a Mob of 3 regained 3 members. A destroyed Mob comes back as a single model.
- Shokk Attack Gun: 5 Snotlings, a result for each, Blast 5.
- Mekaniak: a Killa Kan went from 8 Wounds to 4.
- Kustom Force Field: +2 Defence and +2 Resilience from outside the bubble. It covers Threats with the ORK keyword
  only, as printed, so not the Killa Kan.

## 7. Not checked

- Spending a Pain Token live. My test failed for a reason of its own.
- 277 weapons that I could not match to a printed line by name, mostly options and grenade launchers.
- Compendium items against print, beyond the wording and number comparison.
- The scripts in 2.2 other than the two tested live.
- Play with several connected users. All tests ran as the Gamemaster.

## 8. Rulings needed

1. **Auras.** Should the same aura from two sources count once, unless print says otherwise? The core rulebook only says that
   similar penalties from Conditions do not stack. I found no general rule. Recommendation: once.
2. **Warbiker.** Show the printed 2 and 1 with the +2 as an option, or keep it like the Speedboss and list it in the notes?
3. **Imotekh.** Keep 1d6, or treat it as a slip? If so, how many dice?
4. **Daemon Ruin options.** Add them as items, or list them as a known gap?
5. **Paraphrased wording.** Replace about 1,100 texts with the PDF's wording, or leave upstream's?
6. **Automated Armour Defences** (T'au p.61). Does a 6 count as an Icon as well as an Exalted Icon? The script counts both.

## 9. Proposed order of work

1. Faults 2.1 to 2.3, each with a failing test first.
2. The gaps in 2.4 and the tests in section 5.
3. The notes, and whatever section 8 decides.
4. The library's copies last, together with the next import that is needed anyway.

## 10. Outcome, 31 December 2026

| Finding | Outcome |
| --- | --- |
| 2.1 Auras add up | Fixed for every aura, by the tool. Two tests cover all of them |
| 2.2 Mortal Wounds and Mobs | Fixed in every script that deals them. One test covers all of them |
| 2.3 Second Strike | Fixed. Drazhar and the Klaivex have it with two Dual Blades only |
| 2.4 Smaller gaps | All four fixed |
| 3, 8.2 Warbiker | Shows 2 and 1. The +2 and +3 are options, and the Speedboss and Wazdakka now match print as well |
| 3, 8.3 Imotekh | 5d6, and the maintainer's text for Determination |
| 3, 8.4 Warp Storm | 18 abilities, 13 of them with an effect and one with a test |
| 3, 8.5 Wording | 2,959 texts have the PDF's wording. 9 of 9,906 items behave differently for it, all listed in the notes |
| 8.6 Icons | A 6 counts as an Exalted Icon only |
| Page references (new request) | None left. 767 links in 271 files |
| 4 Copies in the library | Open, on the maintainer's word |
| 5.5 `module.json` | Open, belongs to the release |

Found on the way: five sheets had been compared with a neighbour's stat block (Skullmaster, Fluxmaster, Tzaangors, a Disc of Tzeentch, a
Veteran). Their texts were corrected before anything was built.
