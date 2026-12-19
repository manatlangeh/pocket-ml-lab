// Run with node experiment.js [seed]. World B gets less plankton after 30s.
const { create, step, stats, HZ } = require("./ocean");
const a = create(Number(process.argv[2] || 335));
for (let t = 0; t < 30 * HZ; t++) step(a);
const b = structuredClone(a);
b.rules.growth = 40;
console.log(
  "seconds,branch,gliders,hunters,plankton,highest_living_generation",
);
for (let t = 0; t <= 90 * HZ; t++) {
  for (const w of [a, b]) {
    if (t % (30 * HZ) === 0) {
      const s = stats(w);
      console.log(
        [
          w.tick / HZ,
          w === a ? "A" : "B",
          s.gliders,
          s.hunters,
          s.food,
          s.gen,
        ].join(","),
      );
    }
    if (t < 90 * HZ) step(w);
  }
}
