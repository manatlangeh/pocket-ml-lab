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
  // Raw values are inherited continuously. Integer features change when a
  // lineage crosses a threshold (e.g. 1.51 fin pairs renders as two).
  const ranges = {
    fins: [1, 3],
    eyes: [1, 3],
    spikes: [0, 4],
    tail: [0.6, 1.55],
    build: [0.65, 1.45],
    armour: [0, 1],
    camouflage: [0, 1],
    pattern: [0, 2],
    colour: [0, 1],
    intelligence: [0, 1],
    aggression: [0, 1],
    metabolism: [0.7, 1.3],
    social: [0, 1],
    loyalty: [0, 1],
    territory: [0, 1],
  };
  const geneCount = 3 + Object.keys(ranges).length + 5 * 10 + 2 * 6;
  const seasons = ["Spring", "Summer", "Autumn", "Winter"];
  const vent = { x: W * 0.72, y: H * 0.69 };
  const zone = (p) =>
    p.y < H * 0.3 ? "Arctic" : p.y > H * 0.7 ? "Tropics" : "Open ocean";
  const apart = (w, a, b) => w.divide && a.x < W / 2 !== b.x < W / 2;
  function climate(w) {
    const seconds = w.tick / HZ;
    const season = Math.floor(seconds / 60) % 4;
    const light = 0.5 - 0.5 * Math.cos((TAU * seconds) / 60);
    return {
      season: seasons[season],
      light,
      food: [1.14, 1.08, 0.97, 0.88][season] * (w.ice ? 0.35 : 1),
      cold: w.ice ? 1 : [0.15, 0, 0.3, 0.65][season],
      tide: Math.sin(seconds * 0.22),
    };
  }
  function current(w, x, y) {
    const power = w.flow / 100;
    return [
      power * (11 * Math.sin(y / 77 + w.sky.tide) + 4),
      power * 6 * Math.cos(x / 120 + w.sky.tide),
    ];
  }
  function traitsFor(w) {
    const dna = {};
    for (const [k, [lo, hi]] of Object.entries(ranges))
      dna[k] = lo + (hi - lo) * random(w);
    return dna;
  }
  // Archive only inherited attributes, ancestry and the final fate. No
  // references to moving animals, so an old ancestor cannot change later.
  function register(w, a) {
    w.kin[a.id] = {
      id: a.id,
      label: a.label,
      generation: a.generation,
      hunter: a.hunter,
      parent: a.parent,
      founder: a.founder,
      children: [],
      traits: a.traits.slice(),
      dna: { ...a.dna },
      mutations: a.mutations,
      born: w.tick,
      end: null,
      cause: "",
    };
    if (a.parent) w.kin[a.parent].children.push(a.id);
    return a;
  }
  function kill(w, a, cause) {
    a.dead = true;
    const record = w.kin[a.id];
    record.end = w.tick;
    record.cause = cause;
  }
  function release(w, design, point) {
    if (w.agents.length >= cap) return null;
    const a = animal(w, design.hunter, null, point, design);
    w.agents.push(a);
    effect(w, a, "birth");
    event(w, "Custom founder #" + a.id + " released");
    return a;
  }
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
    ].map((row, i) => {
      // Additional channels for neighbors, remembered danger and home.
      if (i < 5)
        row.splice(6, 0, i === 0 ? 1.4 : 0, i === 1 ? 2.4 : 0, i === 4 ? 2 : 0);
      return row.map((v) => v + (random(w) - 0.5) * 0.28);
    });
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
    const dna = {};
    for (const [k, [lo, hi]] of Object.entries(ranges))
      dna[k] = gene(p.dna[k], (hi - lo) * 0.48, lo, hi);
    return { traits, net, mutations, dna };
  }
  function animal(w, hunter, parent = null, point = null, design = null) {
    const id = ++w.serial;
    const { traits, net, mutations, dna } = parent
      ? inherit(w, parent)
      : {
          traits: design
            ? design.traits.slice()
            : bounds.map(() => 0.82 + random(w) * 0.36),
          dna: design ? { ...design.dna } : traitsFor(w),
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
    const x = coord(base?.x, W),
      y = coord(base?.y, H);
    const originX = base && apart(w, base, { x }) ? base.x : x;
    return register(w, {
      id,
      dna,
      label: parent?.label ?? design?.label ?? "",
      home: { x: originX, y },
      memory: null,
      pulse: 0,
      signal: null,
      neighbor: 0,
      behavior: "",
      assists: 0,
      thefts: 0,
      hunter,
      traits,
      net,
      mutations,
      founder: parent?.founder ?? id,
      original: parent?.original ?? traits.slice(),
      generation: parent ? parent.generation + 1 : 1,
      parent: parent?.id ?? 0,

      age: 0,
      meals: 0,
      children: 0,
      energy: parent ? 48 : 55 + random(w) * 34,
      rest: parent && hunter ? 3 : 0,
      x: originX,
      y,
      dir: random(w) * TAU,
      phase: random(w) * TAU,
      turn: 0,
      thrust: 0,
      inputs: Array(9).fill(0),
      hidden: Array(5).fill(0),
      state: "Roaming",
      target: null,
    });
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
      kin: {},
      flow: 55,
      divide: false,
      ice: 0,
      eruption: 0,
      interactions: { shared: 0, stolen: 0, warnings: 0, herding: 0 },
    };
    w.sky = climate(w);
    for (let i = 0; i < 115; i++) pellet(w);
    for (let i = 0; i < 52; i++) w.agents.push(animal(w, i < 9));
    record(w);
    return w;
  }
  function nearest(w, a, list, best) {
    let found = null;
    for (const other of list) {
      if (other.dead || other === a || apart(w, a, other)) continue;
      const d = distance(a, other);
      if (d < best) {
        if (
          a.hunter &&
          other.hunter === false &&
          d > (a.range * (1 - 0.38 * other.dna.camouflage)) ** 2
        )
          continue;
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
  const sight = (a, sky = { light: 1 }) =>
    (a.hunter ? 230 : 136) *
    a.traits[1] *
    (0.91 + 0.045 * Math.round(a.dna.eyes)) *
    (0.78 + 0.22 * sky.light + 0.1 * a.dna.intelligence);
  function think(w, a, edible, hunters, group) {
    const d = a.dna;
    const range = (a.range = sight(a, w.sky));
    const mate = nearest(w, a, group, 125 ** 2);
    a.neighbor = mate?.id || 0;
    let target = a.rest > 0 ? null : nearest(w, a, edible, range ** 2);
    const enemy = a.hunter ? null : nearest(w, a, hunters, (range * 0.65) ** 2);
    const call = mate?.pulse > 0 ? mate.signal : null;
    a.pulse = Math.max(0, a.pulse - 1);
    const hears = call && d.social > 0.28 && !apart(w, a, call);
    // Signals carry a location and fade in 0.8 seconds. Hunters can pursue
    // the same prey from different headings. Gliders remember warning sites.
    let pack = false;
    if (hears && a.hunter && !a.rest && call.hunt) {
      const prey = edible.find(
        (v) => !v.dead && v.id === call.hunt && !apart(w, a, v),
      );
      if (prey && (!target || target === prey || d.social > 0.7)) {
        target = prey;
        pack = true;
      }
    }
    const warning = enemy || (!a.hunter && hears && !call.hunt ? call : null);
    if (warning || (w.eruption && distance(a, vent) < 175 ** 2)) {
      const spot = warning || vent;
      a.memory = {
        x: spot.x,
        y: spot.y,
        until: w.tick + Math.round(HZ * (1 + 9 * d.intelligence)),
      };
      if (warning && !enemy && !a.memoryActive) w.interactions.warnings++;
    }
    a.memoryActive = !!warning;
    if (a.memory && (a.memory.until < w.tick || apart(w, a, a.memory)))
      a.memory = null;
    if (!a.pulse && d.social > 0.18 && (enemy || (a.hunter && target))) {
      const spot = enemy || target;
      a.signal = { x: spot.x, y: spot.y, hunt: a.hunter ? target.id : 0 };
      a.pulse = 16;
    }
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
    const herd = mate && !a.hunter && d.social > 0.35;
    const defensive =
      mate &&
      d.territory > 0.6 &&
      a.founder !== mate.founder &&
      distance(a, a.home) < 90 ** 2;
    const avoid = mate && (distance(a, mate) < 30 ** 2 || defensive);
    inputs[6] = mate
      ? bearing(mate, avoid) *
        (avoid ? 0.8 : herd || pack ? d.social * 0.78 : 0)
      : 0;
    inputs[7] =
      a.memory && !enemy
        ? bearing(a.memory, true) *
          clamp(1 - Math.sqrt(distance(a, a.memory)) / 155, 0, 1) *
          d.intelligence
        : 0;
    inputs[8] =
      distance(a, a.home) > 150 ** 2 && !apart(w, a, a.home)
        ? bearing(a.home, false) * d.territory
        : 0;
    if (herd && !avoid) w.interactions.herding++;
    a.behavior = defensive
      ? "Defending"
      : pack
        ? "Pack pursuit"
        : herd && !avoid
          ? "Schooling"
          : inputs[7]
            ? "Avoiding danger"
            : inputs[8]
              ? "Homing"
              : "";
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
    if (a.behavior) a.state = a.behavior;
    return { target, mate, pack };
  }
  function move(w, a) {
    const [speed, vision, size] = a.traits;
    const drive = (0.84 + a.thrust * 0.4) * (a.rest > 0 ? 0.56 : 1);
    const d = a.dna,
      oldX = a.x;
    const region = zone(a);
    const cold = region === "Arctic" ? w.sky.cold + 0.32 : w.sky.cold * 0.35;
    const velocity =
      (a.hunter ? 64 : 36) *
      speed *
      drive *
      (0.9 + 0.1 * d.tail) *
      (0.9 + 0.2 * d.aggression) *
      (1 - 0.09 * cold) *
      (1 - 0.06 * d.armour) *
      Math.sqrt(d.metabolism / size);
    const [vx, vy] = current(w, a.x, a.y);
    a.dir +=
      (a.turn * (a.hunter ? 3.9 : 5.3) * (0.78 + 0.12 * Math.round(d.fins))) /
      size /
      HZ;
    a.x += (Math.cos(a.dir) * velocity + vx) / HZ;
    a.y += (Math.sin(a.dir) * velocity + w.rules.gravity * 0.35 + vy) / HZ;
    if (w.divide && oldX < W / 2 !== a.x < W / 2) {
      a.x = oldX;
      a.dir = Math.PI - a.dir;
    }
    if (a.x < 18 || a.x > W - 18) a.dir = Math.PI - a.dir;
    if (a.y < 18 || a.y > H - 18) a.dir = -a.dir;
    a.dir = angle(a.dir);
    a.x = clamp(a.x, 18, W - 18);
    a.y = clamp(a.y, 18, H - 18);
    // Fast swimmers spend more energy. Large bodies have a wider bite.
    const drain =
      1.35 + 0.9 * (speed * drive) ** 2 + 0.52 * vision ** 2 + 0.48 * size ** 2;
    const upkeep =
      0.14 * d.intelligence +
      0.11 * d.armour +
      0.09 * d.camouflage +
      0.04 * Math.round(d.spikes) +
      cold * (0.52 - 0.29 * d.armour) +
      (region === "Tropics" ? 0.12 : 0);
    a.energy -=
      ((drain + upkeep) *
        (0.67 + 0.33 * d.metabolism) *
        (a.hunter ? 0.71 : 0.89)) /
      HZ;
    if (w.eruption && distance(a, vent) < 105 ** 2)
      a.energy -= 1.5 * (1 - 0.4 * d.armour);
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
    if (kind === "ice") {
      w.ice = w.ice ? 0 : HZ * 30;
      w.sky = climate(w);
      event(w, w.ice ? "Ice age" : "Thaw");
    } else if (kind === "volcano") {
      w.eruption = HZ * 14;
      event(w, "Vent erupting");
    } else if (kind === "divide") {
      w.divide = !w.divide;
      event(w, w.divide ? "Ridge raised" : "Ridge lowered");
    } else if (kind === "extinction") {
      const before = w.agents.length;
      for (const a of w.agents)
        if (random(w) < 0.7) kill(w, a, "Mass extinction");
      w.agents = w.agents.filter((a) => !a.dead);
      w.deaths += before - w.agents.length;
      event(w, "Mass extinction · " + (before - w.agents.length) + " lost");
    } else if (kind === "bloom") {
      for (let i = 0; i < 55; i++) pellet(w, pt);
      effect(w, pt, "bloom");
      event(w, "Plankton bloom");
    } else if (kind === "meteor") {
      const inside = (a) => distance(a, pt) < 140 ** 2;
      const before = w.agents.length;
      for (const a of w.agents) if (inside(a)) kill(w, a, "Meteor");
      w.agents = w.agents.filter((a) => !a.dead);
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
    w.sky = climate(w);
    if (w.tick % (60 * HZ) === 0) event(w, w.sky.season + " begins");
    if (w.ice && !--w.ice) event(w, "Thaw");
    if (w.eruption && !--w.eruption) event(w, "Vent cooling");
    w.effects = w.effects.filter((e) => w.tick - e.tick < HZ * 1.2);
    // Draw a fixed set of possible food locations each tick so that twin
    // worlds share the same weather even when one of them is in drought.
    const rate =
      ((w.drought ? 0 : w.rules.growth / 100) *
        18 *
        w.sky.food *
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
      const {
        target: t,
        mate,
        pack,
      } = think(
        w,
        a,
        a.hunter ? gliders : w.food,
        hunters,
        a.hunter ? hunters : gliders,
      );
      move(w, a);
      // Competition raises the upkeep of crowded hunter populations.
      if (a.hunter) a.energy -= (Math.max(0, hunters.length - 6) * 0.22) / HZ;
      const reach =
        (a.hunter ? 19 : 11) * a.traits[2] * (0.88 + 0.12 * a.dna.build);
      if (t && distance(a, t) < reach ** 2) {
        if (a.hunter) kill(w, t, "Hunted");
        else t.dead = true;
        a.meals++;
        let gain = 19;
        if (a.hunter) {
          gain = 46 - 3 * t.dna.armour - 1.3 * Math.round(t.dna.spikes);
          a.rest = 8;
          if (pack && mate && !mate.dead && distance(a, mate) < 120 ** 2) {
            if (a.dna.loyalty > 0.42) {
              mate.energy = Math.min(145, mate.energy + 9);
              gain -= 6;
              a.assists++;
              w.interactions.shared++;
              event(w, "Shared catch · #" + a.id + " + #" + mate.id);
            } else {
              a.thefts++;
              w.interactions.stolen++;
              event(w, "Kept pack catch · #" + a.id);
            }
          }
        }
        a.energy = Math.min(145, a.energy + gain);
        effect(w, t, a.hunter ? "hunt" : "eat");
      }
      if (a.energy <= 0 || a.age > 95) {
        kill(
          w,
          a,
          a.age > 95
            ? "Old age"
            : w.eruption && distance(a, vent) < 105 ** 2
              ? "Volcano"
              : "Exhausted",
        );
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
    release,
    ranges,
    bounds,
    geneCount,
    current,
    vent,
    zone,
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
