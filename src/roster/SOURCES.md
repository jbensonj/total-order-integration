# Released agents and calculation evidence

The catalogue cutoff is 3 December 2026, version 3.4 phase I. It contains 64 released agent IDs and 105 W-Engine IDs. The official phase announcement identifies Sunbringer and Robin. Kafka and Requiem Araneae enter in a later phase. The picker uses the agents actually visible in the player's showcase. The exported `releasedAgents` array in `index.mjs` records coverage separately for Classic and solo damage for every ID. A recognised agent or engine may still need a calculation profile. [Phase I](https://www.hoyolab.com/article/47628931) · [Release schedule](https://www.hoyolab.com/article/47507327)

The local catalogue contains public game identifiers and names. Max stats use the published level-60, final promotion and Core F formulas. For example, the base ATK of Steel Cushion is 684 and its secondary gives 24% CRIT Rate. Each engine records the type of its primary stat, including DEF on Armorer engines. Equipment tables contain no account instances, images, descriptions or inventory exports. No runtime requests are made for these tables. [Enka field and formula reference](https://github.com/EnkaNetwork/API-docs/blob/master/docs/zzz/api.md) · [Public game data tables](https://github.com/EnkaNetwork/API-docs/tree/master/store/zzz)

## Estimated Classic points

ZFAE's public Build priorities panel shows relative tiers by agent and leaderboard. A build card separately reports equipment, set, main-stat and substat assessment. The formulas here are local inferences from those outputs. They apply to full-credit equipment, set and main-stat choices, with six completed S-rank discs. Other main stats, engines and combinations can score on ZFAE and can remain outside this model's comparison. Leaderboard rank and percentile require an actual observation from the appropriate cohort. The source pages publish character names, set priorities and score components. The source website supplies no published complete scoring specification. [ZFAE](https://zfae.net/)

| Agent | Contribution per substat roll | Checks and domain |
| --- | --- | --- |
| Anby | CRIT Rate, CRIT DMG and ATK% 1 each. Flat ATK and PEN 0.4 each. | Three full-credit card totals of 88.2, 86.6 and 83.8. King of the Summit four-piece. [Anby leaderboard](https://zfae.net/leaderboard/anby) |
| Nekomata | CRIT Rate, CRIT DMG and ATK% 1 each. Flat ATK and PEN 0.4 each. | Two full-credit totals of 90 and 87.8. A third card received 95% main-stat credit. Its slot-5 Physical DMG main falls outside the profile. [Nekomata leaderboard](https://zfae.net/leaderboard/nekomata) |
| Ellen | CRIT Rate, CRIT DMG and ATK% 1 each. Flat ATK and PEN 0.4 each. | Three eligible totals of 90.4, 90.4 and 89.8. The top slot-4 main-stat tier differs from Nekomata's. [Ellen leaderboard](https://zfae.net/leaderboard/ellen) |
| Yixuan | CRIT Rate and CRIT DMG 1, HP% 0.65, ATK% 0.35, flat HP 0.25, flat ATK 0.15. | Qualifying totals include 85.6, 85.45, 85.05 and 85. An overcap card reproduced 85.0333 at display precision. [Yixuan leaderboard](https://zfae.net/leaderboard/yixuan) |
| Claret | DEF% and CRIT Rate 1 each, CRIT DMG 0.7, PEN 0.6 and flat DEF 0.4. | Crimson Thirst R1. Two totals of 85.4 and 85.2. A third gave 85.4417 with combat CRIT Rate of 201.58%. [Claret leaderboard](https://zfae.net/leaderboard/claret) |

These profiles add 44 to the sum of the weighted rolls. Yixuan and Claret also apply the observed deduction of one point per 2.4 percentage points of excess combat CRIT Rate, above 100% and 200% respectively. For Anby, Ellen and Nekomata the current estimator omits overcap candidates. Yixuan's leaderboard assessment assumes three Yunkui Tales stacks. Claret's assessment assumes Crimson Inscription. These scoring states are specific to Classic.

## Solo damage benchmarks

For the Ultimate profiles the character starts with full Decibels and uses one named move against an unstunned, neutral-resistance target with 952.8 DEF. Agent, engine and base skills are maxed. M3 and M5 each add two levels to the move. The ordinary direct-hit calculation uses attack, the actual skill multiplier, damage bonuses, expected CRIT and effective enemy DEF. Yixuan uses Sheer Force from max HP and ATK, bypasses DEF and has a separate Sheer bonus. We apply the gear and agent's effects active in the documented snapshot. A teammate-dependent Additional Ability does not activate. Procs from later actions and separate damage instances require another benchmark.

| Agent | Action and assumptions | Source |
| --- | --- | --- |
| Anby | Overdrive Engine. No earlier hits. The Ultimate deals Electric damage. | [Released kit](https://zzz.gachabase.net/agents/1011/anby/release) |
| Nekomata | Claw Smash from the rear. Steel Cushion's rear condition applies. M1 can ignore Physical RES. The Dodge Counter buff requires an earlier hit. | [Released kit](https://zzz.gachabase.net/agents/1021/nekomata/release) |
| Ellen | Endless Winter. Sharp-Toothed applies to the Ultimate. The snapshot starts with no earlier basics, Ice dash or charge consumption. | [Released kit](https://zzz.gachabase.net/agents/1191/ellen/release) |
| Yixuan | Qingming Skyshade. Her enhanced skill bonus and Qingming Companion entry stacks on her signature engine affect the Ultimate. Vital View is inactive in this snapshot. | [Released kit](https://zzz.gachabase.net/agents/1371/yixuan/release) |
| Soldier 11 | Bellowing Flame as her first action after entering. The enemy is unstunned. Potential Awakening is inactive. | [Released kit](https://zzz.gachabase.net/agents/1041/soldier-11/release) |
| Claret | First strike of Bloodforging Four Forms before Crimson Inscription or any Maim. Electric Sharp scales with DEF. Each Laceration multiplies damage by 2.5 in this base state. Her initial CRIT DMG also contributes 35% of its percentage-point value to initial CRIT Rate. Crimson Thirst R1 supplies 25% CRIT Rate and 15% Electric damage. | [Released kit](https://zzz.gachabase.net/agents/1611/claret/release) · [Crimson Thirst](https://zzz.gachabase.net/w-engines/14161/crimson-thirst/release) |

Skill multipliers use the extracted level-one multiplier plus growth for each level after the first. As an arithmetic example, level 12 Overdrive Engine has a 30.262 multiplier. The release data for the named move and the independent stat table allow the values to be checked separately. The project stores factual constants and its own calculations. [Skill tables](https://github.com/frzyc/genshin-optimizer/tree/master/libs/zzz/stats/Data/Characters) · [Release disc descriptions](https://zzz.gachabase.net/drive-discs/release) · [Independent combat calculations](https://github.com/vidanj/ZZZ_DMG_OPT)

The checks in `tests/roster` use synthetic inputs, independent arithmetic and aggregated public score breakdowns. Matching a few public cards establishes evidence within the sampled conditions. The optimizer makes no claim to a complete reconstruction of the external service.
