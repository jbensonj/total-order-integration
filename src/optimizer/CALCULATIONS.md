# Optimizer calculations

The default search considers every physical disc at its recorded level. A set filter requires exactly four pieces from one set and exactly two from a single allowed alternative. Leaving the two-piece list empty allows every other set. A build contains one disc in each of the six slots. Equal stat lines may describe different physical copies. Scan order resolves ties after both objective values match.

## Coverage

The result is the maximum under the selected agent’s benchmark and the active equipment, set and skill rules. The info button beside Highest damage describes that benchmark. Opening-hit damage, a normalized Ultimate coefficient and Sunbringer’s expected Sharp hit represent different quantities. Compare damage numbers within the same benchmark. The assumptions section lists applicable set effects for Sunbringer and Corin. A missing gear model or missing complete six-piece combination leaves the corresponding result unavailable.

Sunbringer’s Classic model covers finished S-rank full-credit builds using Dragonfire Mirage and four Monument of the Star with one accepted two-piece set. The weighted roll points are 10 for CRIT Rate or DEF%, 7 for CRIT DMG and 4 for DEF or PEN. Within the measured domain the estimated build score is `44 + points / 10 - max(0, combatCR - 200) / 2.4`, with combat CR expressed in percentage points on a 0.01 grid. A player’s predicted Classic score is a model result. A recorded position on a leaderboard needs an independent observation of the player, exact build, cohort and date. The showcase import supplies the equipped engine, refinement and Mindscape.

## Craft estimates

Every craft option conditions on one S-rank disc leveled to +15. With three starting substats, the first enhancement adds the fourth line and four enhancements remain. Four-line starts have five enhancements. Each eligible unordered set of four substats has equal modeled weight, and each sequence of enhancement hits is equally likely. Core locks condition the starting lines only. The two rate columns evaluate the same recipe. Craft details lets the player select which column determines the recommended set, slot and locks.

The calculation pairs each possible outcome with eligible owned companion discs, including reserve pieces and simultaneous set changes. A success strictly beats the best owned build for the chosen objective. All five recipes are enumerated with weighted counts. A 100% result describes that inventory and the assumed distribution. Actual in-game main-stat weights, substat draws and core behavior can change the measured rate. A random slot costs three Hi-Fi Master Copies. Selecting a slot costs six copies, with one calibrator for a main-stat lock and one core per selected substat.

## Verification and scale

Run `node --test tests/optimizer/search.test.mjs` for both physical result layouts, import checks, duplicates, pins, all-set search, set limits, actual levels, unsupported Classic domains and exact farming odds. The fictional audit case yields 73.0 Classic and 18,033.2232 expected solo damage. An allowed targeted slot 1 craft can unlock a saved slot 3 disc. Modeled Classic improvement is 25.3472% with a three-line start and 34.7563% with a four-line start.

Run `node tests/optimizer/benchmark.mjs` for an in-memory, deterministic 236-piece synthetic inventory. One Node run of this synthetic fixture took 4.77 seconds for both all-set builds, 0.082 seconds for all Classic farming methods and 80.56 seconds for all damage farming methods. Timings are measurements from a single desktop run. Real runtimes depend strongly on how many pieces share a slot and how similar their useful stats are. The browser runs search and farming in separate web-worker tasks so the equip chart can appear while the farming panel is still running. Changing the agent, filter or farming objective interrupts the associated task. Worst-case search size grows with the product of per-slot candidate counts. A required set can substantially reduce work.

Input validation checks physical IDs, legal slots and mains, counted substat enhancements and agreement between main value, rank and disc level. An invalid record identifies its row and prevents replacement of a previously valid inventory. Correct the row using the in-game stat display and import again.
