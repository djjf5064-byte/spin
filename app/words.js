// Default rotation when no custom prompts are set.
export const words = (
  "COMET BLOOM RIVER SPARK OCEAN LEMON CLOUD MOON PEARL CORAL " +
  "MANGO TIGER STAR MAPLE ORBIT BEACH DREAM LUCKY PIANO FLAME " +
  "SNOW SUNNY WAVE TULIP PEACH DANCE BERRY LOTUS SHINE MAGIC " +
  "RAIN LIGHT GRAPE SMILE GOLD CROWN FOREST WIND APPLE HEART " +
  "SKY SAND STONE LILY HONEY BIRD ROSE LEAF MUSIC GLOW"
).split(" ");

export function advance(score, random = Math.random) {
  // Exclude rolls that would leave exactly one point.
  const options = [2, 3, 4, 5].filter(
    (n) => score + n <= 100 && score + n !== 99,
  );
  if (!options.length) return score;
  return score + options[Math.floor(random() * options.length)];
}
