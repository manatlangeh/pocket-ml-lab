// One tick is 1/20th of a simulated second. No clocks, DOM or drawing here.
// The same file runs in Node for experiments and in a browser from file://.
const Ocean = (() => {
  const W = 1152,
    H = 816,
    HZ = 20,
    TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const rules = { growth: 100, mutation: 12, gravity: 0 };
  const bounds = [
    [0.72, 1.36],
    [0.68, 1.55],
    [0.72, 1.32],
  ];
  const cap = 170;
  // Each run owns both streams. Slowing the renderer or adding decorations
  // must never change which organisms survive.
  function random(w, key = "rng") {
    let x = w[key];
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    w[key] = x >>> 0;
    return w[key] / 4294967296;
  }
  const distance = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function brain(w) {
    // Signs give the founding animals a rudimentary chase and escape reflex.
    // Each row ends in a bias. All entries, including zeroes, can evolve.
    return [
      [3.4, 0, 0, 0, 0, 0, 0],
      [0, 0, 4, 0, 0, 0, 0],
      [0, 1.2, 0, 0, -0.45, 0, -0.1],
      [0, 0, 0, 2, 0, 0, 0],
      [0, 0, 0, 0, 0, 1, 0],
      [1.15, 1.65, 0, 0, 0.23, 0],
      [0, 0, 0.45, 1.3, 0, 0.18],
    ].map((row) => row.map((v) => v + (random(w) - 0.5) * 0.28));
  }
  function inherit(w, p) {
    const chance = w.rules.mutation / 100;
    let mutations = 0;
    function gene(v, amount, lo = -5, hi = 5) {
      if (random(w) >= chance) return v;
      mutations++;
      return clamp(v + (random(w) + random(w) - 1) * amount, lo, hi);
    }
    const traits = p.traits.map((v, i) => gene(v, 0.24, ...bounds[i]));
    const net = p.net.map((row) => row.map((v) => gene(v, 0.48)));
    return { traits, net, mutations };
  }
  function animal(w, hunter, parent = null, point = null) {
    const id = ++w.serial;
    const { traits, net, mutations } = parent
      ? inherit(w, parent)
      : {
          traits: bounds.map(() => 0.82 + random(w) * 0.36),
          net: brain(w),
          mutations: 0,
        };
    const base = parent || point;
    const coord = (pos, size) =>
      clamp(
        pos == null
          ? 40 + random(w) * (size - 80)
          : pos + (random(w) - 0.5) * 42,
        24,
        size - 24,
      );
    return {
      id,
      hunter,
      traits,
      net,
      mutations,
      founder: parent?.founder ?? id,
      original: parent?.original ?? traits.slice(),
      generation: parent ? parent.generation + 1 : 1,
      parent: parent?.id ?? 0,
      tint: parent?.tint ?? random(w),
      age: 0,
      meals: 0,
      children: 0,
      energy: parent ? 48 : 55 + random(w) * 34,
      rest: parent && hunter ? 3 : 0,
      x: coord(base?.x, W),
      y: coord(base?.y, H),
      dir: random(w) * TAU,
      phase: random(w) * TAU,
      turn: 0,
      thrust: 0,
      inputs: Array(6).fill(0),
      hidden: Array(5).fill(0),
      state: "Roaming",
      target: null,
    };
  }
  function pellet(w, pt = null) {
    if (w.food.length >= 240) return;
    const rand = () => random(w, pt ? "rng" : "rain");
    const x = pt ? pt.x + (rand() - 0.5) * 108 : 30 + rand() * (W - 60);
    const y = pt ? pt.y + (rand() - 0.5) * 108 : 30 + rand() * (H - 60);
    w.food.push({
      x: clamp(x, 16, W - 16),
      y: clamp(y, 16, H - 16),
      f: rand(),
    });
  }
  function create(seed = 335) {
    const w = {
      seed,
      rng: seed >>> 0 || 1,
      rain: (seed ^ 0x9e3779b9) >>> 0 || 1,
      serial: 0,
      tick: 0,
      rules: { ...rules },
      agents: [],
      food: [],
      history: [],
      events: [],
      effects: [],
      births: 0,
      recordGen: 1,
      deaths: 0,
      drought: 0,
    };
    for (let i = 0; i < 115; i++) pellet(w);
    for (let i = 0; i < 52; i++) w.agents.push(animal(w, i < 9));
    record(w);
    return w;
  }
  function nearest(a, list, best) {
    let found = null;
    for (const other of list) {
      if (other.dead) continue;
      const d = distance(a, other);
      if (d < best) {
        best = d;
        found = other;
      }
    }
    return found;
  }
  function neuron(row, x) {
    let v = row[x.length];
    for (let i = 0; i < x.length; i++) v += row[i] * x[i];
    return Math.tanh(v);
  }
  const sight = (a) => (a.hunter ? 230 : 136) * a.traits[1];
  function think(a, edible, hunters) {
    const range = sight(a);
    const target = a.rest > 0 ? null : nearest(a, edible, range ** 2);
    const enemy = a.hunter ? null : nearest(a, hunters, (range * 0.65) ** 2);
    const danger = enemy
      ? 1 - Math.sqrt(distance(a, enemy)) / (range * 0.65)
      : 0;
    const bearing = (t, away) =>
      angle(Math.atan2(t.y - a.y, t.x - a.x) + (away ? Math.PI : 0) - a.dir) /
      Math.PI;
    const inputs = a.inputs;
    inputs[0] = target ? bearing(target, false) * (1 - danger) : 0;
    inputs[1] = target ? 1 - Math.sqrt(distance(a, target)) / range : 0;
    inputs[2] = enemy ? bearing(enemy, true) * danger : 0;
    inputs[3] = danger;
    inputs[4] = a.energy / 100;
    inputs[5] = Math.sin(a.phase + a.age * 0.95);
    for (let i = 0; i < 5; i++) a.hidden[i] = neuron(a.net[i], inputs);
    a.turn = neuron(a.net[5], a.hidden);
    a.thrust = neuron(a.net[6], a.hidden);
    a.target = target ? { x: target.x, y: target.y } : null;
    a.state =
      a.rest > 0
        ? "Digesting"
        : danger > 0.22
          ? "Evading"
          : !target
            ? "Roaming"
            : a.hunter
              ? "Hunting"
              : "Foraging";
    return target;
  }
  function move(a, gravity) {
    const [speed, vision, size] = a.traits;
    const drive = (0.84 + a.thrust * 0.4) * (a.rest > 0 ? 0.56 : 1);
    const velocity = ((a.hunter ? 60 : 35) * speed * drive) / Math.sqrt(size);
    a.dir += (a.turn * (a.hunter ? 3.9 : 5.3)) / size / HZ;
    a.x += (Math.cos(a.dir) * velocity) / HZ;
    a.y += (Math.sin(a.dir) * velocity + gravity * 0.35) / HZ;
    if (a.x < 18 || a.x > W - 18) a.dir = Math.PI - a.dir;
    if (a.y < 18 || a.y > H - 18) a.dir = -a.dir;
    a.dir = angle(a.dir);
    a.x = clamp(a.x, 18, W - 18);
    a.y = clamp(a.y, 18, H - 18);
    // Fast swimmers spend more energy. Large bodies have a wider bite.
    const drain =
      1.35 + 0.9 * (speed * drive) ** 2 + 0.52 * vision ** 2 + 0.48 * size ** 2;
    a.energy -= (drain * (a.hunter ? 0.86 : 1)) / HZ;
    a.age += 1 / HZ;
    a.rest = Math.max(0, a.rest - 1 / HZ);
  }
  function event(w, msg) {
    w.events.unshift({ tick: w.tick, msg });
    w.events.length = Math.min(24, w.events.length);
  }
  function effect(w, point, kind) {
    w.effects.push({ x: point.x, y: point.y, kind, tick: w.tick });
  }
  function stats(w) {
    let hunters = 0,
      gen = 0;
    for (const a of w.agents) {
      if (a.hunter) hunters++;
      gen = Math.max(gen, a.generation);
    }
    return {
      tick: w.tick,
      hunters,
      gliders: w.agents.length - hunters,
      gen,
      food: w.food.length,
    };
  }
  function record(w) {
    w.history.push(stats(w));
    if (w.history.length > 121) w.history.shift();
  }
  function intervene(w, kind, pt) {
    if (kind === "bloom") {
      for (let i = 0; i < 55; i++) pellet(w, pt);
      effect(w, pt, "bloom");
      event(w, "Plankton bloom");
    } else if (kind === "meteor") {
      const inside = (a) => distance(a, pt) < 140 ** 2;
      const before = w.agents.length;
      w.agents = w.agents.filter((a) => !inside(a));
      w.food = w.food.filter((a) => !inside(a));
      w.deaths += before - w.agents.length;
      effect(w, pt, "meteor");
      event(w, "Impact · " + (before - w.agents.length) + " lost");
    } else if (kind === "drought") {
      w.drought = w.drought ? 0 : HZ * 20;
      event(w, w.drought ? "Drought started" : "Drought ended");
    } else if (kind === "glider" || kind === "hunter") {
      const n = Math.min(cap - w.agents.length, kind === "hunter" ? 2 : 6);
      if (!n) return false;
      for (let i = 0; i < n; i++)
        w.agents.push(animal(w, kind === "hunter", null, pt));
      effect(w, pt, "birth");
      event(w, "Introduced " + n + " " + kind + "s");
    } else return false;
    return true;
  }
  function step(w) {
    w.tick++;
    w.effects = w.effects.filter((e) => w.tick - e.tick < HZ * 1.2);
    // Draw a fixed set of possible food locations each tick so that twin
    // worlds share the same weather even when one of them is in drought.
    const rate =
      ((w.drought ? 0 : w.rules.growth / 100) *
        17 *
        (1 - w.food.length / 240)) /
      HZ;
    for (let i = 0; i < 2; i++) {
      const roll = random(w, "rain");
      if (roll < rate - i) pellet(w);
      else for (let n = 0; n < 3; n++) random(w, "rain");
    }
    if (w.drought && !--w.drought) event(w, "Drought ended");
    const hunters = [],
      gliders = [],
      babies = [];
    for (const a of w.agents) (a.hunter ? hunters : gliders).push(a);
    for (const a of w.agents) {
      if (a.dead) continue;
      const t = think(a, a.hunter ? gliders : w.food, hunters);
      move(a, w.rules.gravity);
      // Competition raises the upkeep of crowded hunter populations.
      if (a.hunter) a.energy -= (Math.max(0, hunters.length - 6) * 0.22) / HZ;
      const reach = (a.hunter ? 18 : 11) * a.traits[2];
      if (t && distance(a, t) < reach ** 2) {
        t.dead = true;
        a.meals++;
        a.energy = Math.min(145, a.energy + (a.hunter ? 42 : 19));
        if (a.hunter) a.rest = 8;
        effect(w, t, a.hunter ? "hunt" : "eat");
      }
      if (a.energy <= 0 || a.age > 95) {
        a.dead = true;
        continue;
      }
      if (
        a.energy >= 106 &&
        a.age >= 5 &&
        w.agents.length + babies.length < cap
      ) {
        a.energy -= 55;
        a.children++;
        const child = animal(w, a.hunter, a);
        babies.push(child);
        w.births++;
        effect(w, a, "birth");
        if (child.generation > w.recordGen) {
          w.recordGen = child.generation;
          event(w, "Generation " + child.generation);
        }
      }
    }
    w.food = w.food.filter((f) => !f.dead);
    const survivors = w.agents.filter((a) => !a.dead);
    w.deaths += w.agents.length - survivors.length;
    w.agents = survivors.concat(babies);
    if (w.tick % HZ === 0) record(w);
  }
  return {
    create,
    step,
    stats,
    intervene,
    sight,
    distance,
    clamp,
    W,
    H,
    HZ,
    TAU,
    cap,
    rules,
  };
})();
if (typeof module !== "undefined") module.exports = Ocean;
