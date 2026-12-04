// Inventory percentages are percentage points. Store flat and percent ATK together
// because the agent and equipped W-Engine stay fixed during a search.
export function anomalyVector(baseAtk, element) {
  const dimensions = ['ATK', 'Anomaly Proficiency', element + ' DMG', 'PEN Ratio', 'PEN'];
  return disc => {
    const values = Array(dimensions.length).fill(0);
    for (const {stat, value} of [disc.main, ...disc.substats]) {
      const index = dimensions.indexOf(stat);
      if (index >= 0) values[index] += value;
      if (stat === 'ATK%') values[0] += baseAtk * value / 100;
    }
    return values;
  };
}
