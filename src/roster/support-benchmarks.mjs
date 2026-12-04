// A squad-wide effect supplied by the agent also applies to the agent.
export function supportBenchmark(id, cinema, level, engineId, rank) {
  const reverb = engineId === 12006 ? (.08 + rank * .01) : 0;
  if (id === 1151) {
    const cheer = cinema >= 2;
    return {
      attack: panel => reverb*panel + (cheer ? Math.min(600, (13+.8*level)/100*panel + 40+4*level) : 0),
      crit: 0, critDamage: cheer && cinema >= 4 ? 10 : 0, resistance:1,
      bonus: (_two,four) => 18*four('Moonlight Lullaby'),
      conditions:'Counts the Ultimate explosions only. M2 grants Cheer On at cast, capped at 600 ATK. M4 adds CRIT DMG while it is active. Autonomous boar attacks are excluded.',
    };
  }
  if (id === 1131) {
    const signatureBonus = engineId === 13113 ? [15,17.5,20,22,24][rank] : 0;
    return {
      attack: panel => reverb*panel + Math.min(1000, .40*panel),
      crit:15, critDamage:0, resistance:cinema>=4 ? 1.10 : 1,
      bonus:(two,four)=>signatureBonus + (cinema>=6 ? 45 : 0) + 18*four('Moonlight Lullaby') +
        15*two("Dawn's Bloom") + 20*four("Dawn's Bloom") + 20*four('Polar Metal'),
      benchmark:`Solo Making Rice Cakes (Frosted Banner), first enhanced Basic hit, skill level ${level}. Her opening Ultimate grants Masked and three Vortex. Fly the Flag spends them before this hit. Entry and Ultimate buffs remain active. M4 reduces Ice resistance on the flag hit. M6 strengthens the enhanced Basic. Neutral initial Ice resistance, 952.8 DEF, no stun, Freeze, EX Special, teammate buffs or Potential Awakening.`,
    };
  }
  return null;
}
