# Grace and Zhu Yuan solo benchmarks

## Grace

The objective is the size of one tick of Grace’s second Shock on the same target. Grace supplied all buildup using regular Special grenades while the first Shock was active. Every contribution uses the same modeled stats. The target is unstunned with 952.8 DEF and neutral starting Electric resistance. Entry buffs have expired. No EX, Basic Attack, Ultimate, teammate, or Potential Awakening effects apply. Two builds can produce the same-sized tick at different application speeds.

For a level-60 agent the Shock tick is 1.25 × combat ATK × (Anomaly Proficiency / 100) × 2, before damage bonuses, DEF and resistance. The factor of two comes from the level multiplier. Grace’s grenade keeps M2’s 8.5% Electric RES reduction active. Her solo squad does not activate Tech Support Dept. Her direct grenade damage, buildup speed, and the number of procs in a rotation are separate quantities. [Released kit](https://zzz.gachabase.net/agents/1181/grace/release/3.2.0/18761130) · [Damage formula and experimental comparison](https://github.com/Kamuros/zzz-dmg-analyzer) · [Anomaly and Shock coefficients](https://zenless-zone-zero.fandom.com/wiki/Damage)

Weeping Gemini has one stack from the preceding Shock. Rainforest Gourmet has zero energy-spending stacks. Electro-Lip Gloss applies its ATK and damage bonuses because the target is already afflicted through the full buildup. Each engine uses its level-60 panel stats. The model checks each refinement and rejects engines outside this domain. [Weeping Gemini](https://zzz.gachabase.net/w-engines/13008/weeping-gemini/release) · [Rainforest Gourmet](https://zzz.gachabase.net/w-engines/13003/rainforest-gourmet/release) · [Electro-Lip Gloss](https://zzz.gachabase.net/w-engines/13009/electro-lip-gloss/release)

Thunder Metal’s conditional combat ATK applies throughout this snapshot. The search also evaluates passive two-piece ATK, PEN Ratio, Electric DMG and Anomaly Proficiency and applicable general or Electric damage bonuses. Anomaly Mastery affects buildup rate, so it does not enter the per-tick objective. [Released disc effects](https://zzz.gachabase.net/drive-discs/release)

## Zhu Yuan

The objective is her first solo Max Eradication Mode Ultimate, standing in front of the target with full Decibels. All hits connect before the target is stunned or afflicted by an anomaly. Skill levels 12, 14 and 16 use 3955.4%, 4315.0% and 4674.6% ATK respectively. M3 and M5 determine these levels. Suppressive Mode and the M2/M4 shotshell effects apply to other attacks. Her additional ability requires another agent. [Released kit](https://zzz.gachabase.net/agents/1241/zhu-yuan/release) · [Ultimate coefficients](https://zenless-zone-zero.fandom.com/wiki/Ultimate%3A_Max_Eradication_Mode)

Riot Suppressor Mark VI supplies its level-60 ATK, CRIT DMG and refinement-specific CRIT Rate. Its charge consumption applies to Basic or Dash Ether attacks. Starlight Engine has no prior Dodge Counter or Quick Assist, and The Brimstone has no preceding Basic, Dash or Dodge Counter hits. Other supported engine combinations follow the shared solo Ultimate model. [Signature engine](https://zzz.gachabase.net/w-engines/14124/riot-suppressor-mark-vi/release) · [Five refinement levels](https://zzz.honeyhunterworld.com/14124-weapon_data/?lang=EN) · [Shared Ultimate rules](solo.mjs)
