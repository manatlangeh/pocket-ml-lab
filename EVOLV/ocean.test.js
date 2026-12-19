const test = require("node:test");
const assert = require("node:assert/strict");
const { create, step, intervene, stats, W, H, HZ, cap } = require("./ocean");
function run(w, seconds) {
  for (let i = 0; i < HZ * seconds; i++) step(w);
  return w;
}
test("same seed gives the same world even when run in batches", () => {
  const a = run(create(82), 12);
  const b = run(run(create(82), 7), 5);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, run(create(81), 12));
});
test("fork shares weather, but never arrays or new settings", () => {
  const a = run(create(), 10);
  const b = structuredClone(a);
  b.rules.growth = 0;
  intervene(b, "bloom", { x: 240, y: 300 });
  run(a, 15);
  run(b, 15);
  assert.equal(a.rain, b.rain);
  assert.equal(a.rules.growth, 100);
  assert.notDeepEqual(a.food, b.food);
});
test("zero mutation preserves parent's traits and independent network", () => {
  const w = create();
  const p = w.agents.at(-1);
  w.agents = [p];
  p.energy = 115;
  p.age = 10;
  w.rules.mutation = 0;
  step(w);
  const child = w.agents[1];
  assert.equal(child.parent, p.id);
  assert.equal(child.generation, 2);
  assert.deepEqual(child.net, p.net);
  assert.notEqual(child.net[0], p.net[0]);
  assert.deepEqual(child.traits, p.traits);
  assert.equal(child.mutations, 0);
});
test("100% mutation touches three traits and 47 neural parameters", () => {
  const w = create();
  const p = w.agents.at(-1);
  w.agents = [p];
  p.energy = 115;
  p.age = 10;
  w.rules.mutation = 100;
  step(w);
  assert.equal(w.agents[1].mutations, 50);
  assert.notDeepEqual(w.agents[1].net, p.net);
});
test("a predator gets one meal and then rests", () => {
  const w = create();
  const [h, g1, g2] = [w.agents[0], ...w.agents.slice(-2)];
  w.agents = [h, g1, g2];
  for (const a of w.agents) {
    a.x = 120;
    a.y = 170;
  }
  step(w);
  step(w);
  assert.equal(h.meals, 1);
  assert.equal(w.deaths, 1);
  assert.equal(stats(w).gliders, 1);
});
test("impact is local and a lost species can be brought back", () => {
  const w = create();
  w.agents = w.agents.slice(0, 2);
  w.agents[0].x = 30;
  w.agents[1].x = 650;
  intervene(w, "meteor", w.agents[0]);
  assert.equal(w.agents.length, 1);
  intervene(w, "meteor", w.agents[0]);
  run(w, 1);
  assert.equal(w.agents.length, 0);
  intervene(w, "glider", { x: 10, y: 10 });
  assert.equal(stats(w).gliders, 6);
});
test("drought lasts 20 simulation seconds", () => {
  const w = create();
  w.food = [];
  w.agents = [];
  intervene(w, "drought");
  run(w, 20);
  assert.equal(w.food.length, 0);
  assert.equal(w.drought, 0);
  run(w, 2);
  assert.ok(w.food.length);
});
test("long run stays bounded with valid ancestry and population accounting", () => {
  const w = create();
  const start = w.agents.length;
  for (let i = 0; i < 180; i++) {
    run(w, 1);
    assert.equal(w.agents.length, start + w.births - w.deaths);
    assert.ok(w.food.length <= 240 && w.agents.length <= cap);
    assert.ok(w.history.length <= 121);
    for (const a of w.agents) {
      assert.ok(a.x >= 0 && a.x <= W && a.y >= 0 && a.y <= H);
      assert.ok(
        a.energy > 0 && Math.abs(a.turn) <= 1 && Math.abs(a.thrust) <= 1,
      );
      assert.ok(a.id > a.parent);
    }
  }
  assert.ok(w.recordGen > 2);
});
