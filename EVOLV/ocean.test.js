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
test("100% mutation touches all inherited numbers", () => {
  const w = create();
  const p = w.agents.at(-1);
  w.agents = [p];
  p.energy = 115;
  p.age = 10;
  w.rules.mutation = 100;
  step(w);
  assert.equal(w.agents[1].mutations, 80);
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

test("a designed founder's traits survive edits, births, and extinction in the family tree", () => {
  const w = create();
  const design = {
    label: "Lumen",
    hunter: false,
    traits: [1, 1, 1],
    dna: { ...w.agents[0].dna, eyes: 3 },
  };
  const p = require("./ocean").release(w, design, { x: 200, y: 100 });
  design.dna.eyes = 1;
  w.rules.mutation = 0;
  w.agents = [p];
  p.age = 8;
  p.energy = 116;
  step(w);
  const child = w.agents[1];
  assert.equal(child.dna.eyes, 3);
  assert.equal(w.kin[child.id].label, "Lumen");
  assert.deepEqual(w.kin[p.id].children, [child.id]);
  assert.equal(w.kin[child.id].parent, p.id);
  const other = structuredClone(w);
  intervene(w, "meteor", p);
  assert.equal(w.kin[child.id].cause, "Meteor");
  assert.equal(other.kin[child.id].end, null);
});
test("a raised ridge blocks targets, movement and births across its boundary", () => {
  const w = create(),
    [a, b] = [w.agents[0], w.agents.at(-1)];
  w.agents = [a, b];
  Object.assign(a, { x: W / 2 - 0.1, y: 300, dir: 0, energy: 119, age: 7 });
  Object.assign(b, { x: W / 2 + 0.1, y: 300 });
  intervene(w, "divide");
  step(w);
  assert.equal(a.target, null);
  assert.ok(a.x < W / 2 && b.x >= W / 2 && w.agents[2].x < W / 2);
  assert.equal(w.deaths, 0);
});
test("neighbors can warn a glider beyond direct danger range and memory expires", () => {
  const w = create(),
    [h, sender, receiver] = [w.agents[0], ...w.agents.slice(-2)];
  w.agents = [h, sender, receiver];
  for (const [i, a] of w.agents.entries()) {
    a.dna.social = 1;
    a.traits[1] = 1;
    a.x = [200, 250, 355][i];
    a.y = 400;
  }
  step(w);
  assert.ok(sender.pulse);
  assert.ok(receiver.memory);
  assert.equal(receiver.inputs[3], 0);
  assert.equal(w.interactions.warnings, 1);
  w.agents = [receiver];
  run(w, 11);
  assert.equal(receiver.memory, null);
});
test("a light-guided pack catch is shared or kept according to loyalty", () => {
  for (const loyal of [true, false]) {
    const w = create(),
      [lead, peer, prey] = [w.agents[0], w.agents[1], w.agents.at(-1)];
    w.agents = [lead, peer, prey];
    lead.x = 110;
    peer.x = 200;
    prey.x = 201;
    for (const p of w.agents) {
      p.y = 300;
      p.dna.social = 1;
      p.energy = 50;
    }
    peer.dna.loyalty = loyal ? 1 : 0;
    step(w);
    assert.equal(w.interactions[loyal ? "shared" : "stolen"], 1);
    assert.equal(lead.energy > 50, loyal);
    assert.equal(w.kin[prey.id].cause, "Hunted");
  }
});
test("a vent damages nearby swimmers and the planet returns to normal", () => {
  const w = create(),
    a = w.agents.at(-1);
  w.agents = [a];
  w.food = [];
  w.rules.growth = 0;
  Object.assign(a, require("./ocean").vent);
  const normal = structuredClone(w);
  intervene(w, "ice");
  intervene(w, "volcano");
  step(normal);
  step(w);
  assert.ok(a.energy < normal.agents[0].energy - 0.5);
  assert.ok(w.sky.food < normal.sky.food);
  run(w, 30);
  assert.equal(w.eruption, 0);
  assert.equal(w.ice, 0);
  assert.ok(w.sky.light > 0.99);
  run(w, 30);
  assert.equal(w.sky.season, "Summer");
});
test("mass extinction preserves causes and leaves the other branch intact", () => {
  const w = create(),
    other = structuredClone(w);
  intervene(w, "extinction");
  assert.ok(w.deaths > 0 && w.agents.length > 0);
  assert.equal(w.agents.length + w.deaths, other.agents.length);
  assert.equal(
    Object.values(w.kin).filter((a) => a.cause === "Mass extinction").length,
    w.deaths,
  );
  assert.equal(other.deaths, 0);
});
