"use strict";
const $ = (s) => document.querySelector(s);
const all = (s) => document.querySelectorAll(s);
const { W, H, HZ, clamp } = Ocean;
const { mint, coral } = Reef;
const icons = {
  book: "M12 6Q6 3 2 5V19Q6 17 12 20Q18 17 22 19V5Q18 3 12 6V20",
  split: "M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3 M12 3V21",
  dice: "M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3 M7 7h.7 M16 7h.7 M7 17h.7 M16 17h.7 M11.6 12h.7",
  minus: "M5 12H19",
  plus: "M5 12H19M12 5V19",
  close: "M5 5L19 19M19 5L5 19",
  step: "M5 5L15 12L5 19Z M19 5V19",
  play: "M6 4L19 12L6 20Z",
  pause: "M7 5H10V19H7Z M14 5H17V19H14Z",
  reset: "M4 10A8.5 8.5 0 1 1 6 18M4 4V10H10",
  world:
    "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12 M3 12H21 M12 3C6 8 6 16 12 21C18 16 18 8 12 3",
  scan: "M8 3H3V8 M16 3H21V8 M8 21H3V16 M16 21H21V16 M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
  leaf: "M5 18Q0 6 21 3Q20 22 6 18 M3 21L15 10",
  sun: "M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12 M12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4",
  meteor:
    "M3 12L12 3M8 13L17 4M12 17L21 8 M12 16A4.5 4.5 0 1 1 3 16A4.5 4.5 0 1 1 12 16",
};
function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="${["play", "pause"].includes(name) ? "currentColor" : "none"}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[name]}"/></svg>`;
}
all("[data-icon]").forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
const set = (s, x) => {
  const el = $(s);
  if (el.textContent !== String(x)) el.textContent = x;
};
const pressed = (el, value) => el.setAttribute("aria-pressed", String(value));
const time = (t) =>
  [Math.floor(t / HZ / 60), Math.floor(t / HZ) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
let a = Ocean.create(),
  b = null,
  forkTick = 0,
  paused = false,
  speed = 1,
  tool = "",
  panel = "world";
let selected = null,
  following = false,
  showTraits = false,
  feedbackTimer,
  drag = null;
let hover = null;
const world = () => b || a;
const cam = { x: W / 2, y: H / 2, z: 1 };
const canvasA = $("#sea"),
  canvasB = $("#twin");
const modal = $("#modal");
function notice(msg) {
  clearTimeout(feedbackTimer);
  set("#feedback", msg);
  $("#feedback").hidden = false;
  feedbackTimer = setTimeout(() => ($("#feedback").hidden = true), 2700);
}
function playback() {
  const title = (paused ? "Play" : "Pause") + " (Space)";
  $("#play").innerHTML = "<i>" + icon(paused ? "play" : "pause") + "</i>";
  $("#play").title = title;
  $("#play").setAttribute("aria-label", title);
  $("#live").classList.toggle("paused", paused);
  all("[data-speed]").forEach((el) => pressed(el, +el.dataset.speed === speed));
}
function tick() {
  Ocean.step(a);
  if (b) Ocean.step(b);
}
$("#play").onclick = () => {
  paused = !paused;
  playback();
};
$("#step").onclick = () => {
  paused = true;
  tick();
  playback();
  update();
};
all("[data-speed]").forEach(
  (el) =>
    (el.onclick = () => {
      speed = +el.dataset.speed;
      paused = false;
      playback();
    }),
);
function switchPanel(to) {
  panel = to;
  for (const name of ["world", "planet", "animal"])
    $("#" + name).hidden = name !== to;
  all("[data-panel]").forEach((el) => pressed(el, el.dataset.panel === to));
  if (to !== "animal") {
    following = false;
    selected = null;
  }
  chooseTool("");
  $("aside").scrollTop = 0;
  update();
}
all("[data-panel]").forEach(
  (el) => (el.onclick = () => switchPanel(el.dataset.panel)),
);
$("#back").onclick = () => switchPanel("world");
const settings = Object.keys(Ocean.rules);
function readSettings() {
  for (const k of settings) {
    const el = $("#" + k);
    el.value = world().rules[k];
    el.style.setProperty(
      "--pct",
      (100 * (el.value - el.min)) / (el.max - el.min) + "%",
    );
    set("#" + k + "Out", el.value + "%");
  }
}
for (const k of settings) {
  const slider = $("#" + k);
  slider.oninput = () => {
    world().rules[k] = Number(slider.value);
    readSettings();
  };
  slider.onchange = () =>
    log(
      slider.labels[0].firstChild.textContent.trim() +
        " · " +
        slider.value +
        "%",
    );
}
function log(msg) {
  const w = world();
  w.events.unshift({ tick: w.tick, msg });
  w.events.length = Math.min(24, w.events.length);
  update();
}
$("#defaults").onclick = () => {
  world().rules = { ...Ocean.rules };
  readSettings();
  log("Environment reset");
};
$("#chartMode").onclick = () => {
  showTraits = !showTraits;
  update();
};
function chart(w) {
  const list = w.history;
  const peak = Math.max(10, ...list.map((x) => Math.max(x.gliders, x.hunters)));
  let svg = "<defs>";
  for (const [k, color] of [
    ["gliders", mint],
    ["hunters", coral],
  ])
    svg += `<linearGradient id="g${k}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient>`;
  svg +=
    '</defs><path d="M0 12 H300 M0 47 H300 M0 82 H300" stroke="#263445" stroke-dasharray="3 4"/>';
  for (const [k, color] of [
    ["gliders", mint],
    ["hunters", coral],
  ]) {
    const path = list
      .map(
        (e, i) =>
          (i ? "L" : "M") +
          ((i * 297) / Math.max(list.length - 1, 1)).toFixed(2) +
          " " +
          (82 - (72 * e[k]) / peak).toFixed(2),
      )
      .join(" ");
    svg += `<path d="${path}V82 H0 Z" fill="url(#g${k})"/><path d="${path}" stroke="${color}" fill="none" stroke-width="2" stroke-linejoin="round"/><circle cx="${list.length > 1 ? 297 : 0}" cy="${82 - (72 * list.at(-1)[k]) / peak}" r="2.8" fill="${color}"/>`;
  }
  $("#chart").innerHTML = svg;
  set("#span", list.length - 1 + "s ago");
}
const traitNames = ["Speed", "Sight", "Size"];
function means(w, hunter) {
  const group = w.agents.filter((x) => x.hunter === hunter);
  return traitNames.map((_, i) =>
    group.length
      ? (group.reduce((s, x) => s + x.traits[i], 0) / group.length).toFixed(2)
      : "—",
  );
}
function traits() {
  const rows = [["Group", ...traitNames]];
  for (const w of b ? [a, b] : [a])
    for (const h of [false, true])
      rows.push([
        (b ? (w === a ? "A · " : "B · ") : "") + (h ? "Hunter" : "Glider"),
        ...means(w, h),
      ]);
  $("#traits").innerHTML =
    "<table>" +
    rows
      .map(
        (row) =>
          "<tr>" + row.map((str) => "<td>" + str + "</td>").join("") + "</tr>",
      )
      .join("") +
    '</table><p class="meta">Living averages. 1.00 is the base value.</p>';
}
function badge(key, w) {
  const s = Ocean.stats(w);
  $("#badge" + key).innerHTML =
    `<b>${key}</b><span class="mint">${s.gliders} gliders</span><span class="coral">${s.hunters} hunters</span>`;
}
let drawn = null;
function update() {
  const w = world(),
    s = Ocean.stats(w);
  set("#seed", String(w.seed).padStart(4, "0"));
  set("#elapsed", time(w.tick));
  set("#generation", (b ? "B · " : "") + "Gen " + s.gen);
  set("#fit", cam.z.toFixed(cam.z % 1 ? 1 : 0) + "×");
  $("#minus").disabled = cam.z <= 1;
  $("#plus").disabled = cam.z >= 4;
  if (b) {
    badge("A", a);
    badge("B", b);
    $("#forkInfo").innerHTML =
      "<b>Editing B</b> · " +
      time(w.tick - forkTick) +
      " since split<br>A continues with its original settings.";
  }
  if (selected && !w.agents.includes(selected)) {
    const child = w.agents.find((x) => x.parent === selected.id);
    if (following && child) {
      selected = child;
      notice("Following offspring #" + child.id);
    } else {
      selected = null;
      following = false;
      notice("That swimmer is gone. Pick another.");
    }
  }
  if (panel === "planet") {
    showPlanet(w);
    return;
  }
  if (panel === "animal") {
    inspect();
    return;
  }
  for (const k of ["gliders", "hunters", "food"]) set("#" + k, s[k]);
  $("#chartbox").hidden = showTraits;
  $("#traits").hidden = !showTraits;
  set("#chartMode", showTraits ? "Show chart" : "Show traits");
  if (showTraits) traits();
  else if (drawn !== w.history.at(-1)) {
    chart(w);
    drawn = w.history.at(-1);
  }
  pressed($("#drought"), !!w.drought);
  set(
    "#drought span",
    w.drought ? "Dry · " + Math.ceil(w.drought / HZ) + "s" : "Drought",
  );
  const events = w.events.slice(0, 4);
  const lines =
    events
      .map((e) => `<div><time>${time(e.tick)}</time>${e.msg}</div>`)
      .join("") || "<div>Founders released</div>";
  if ($("#log").innerHTML !== lines) $("#log").innerHTML = lines;
  set(
    "#hint",
    !w.agents.length
      ? "No swimmers left. Use Introduce to repopulate."
      : !s.hunters || !s.gliders
        ? "One species is extinct. Use Introduce to bring it back."
        : "Select a swimmer to see what its brain is doing.",
  );
}
function diagram(agent) {
  const inputs = [
    "Bearing",
    "Proximity",
    "Escape",
    "Danger",
    "Energy",
    "Drift",
    "Peer",
    "Memory",
    "Home",
  ];
  const outputs = ["Turn", "Thrust"];
  const layers = [agent.inputs, agent.hidden, [agent.turn, agent.thrust]];
  const x = [78, 154, 228];
  const y = (i, j) => 106 + (j - (layers[i].length - 1) / 2) * [23, 38, 72][i];
  let svg = "";
  for (let i = 0; i < 2; i++)
    layers[i + 1].forEach((v, j) =>
      layers[i].forEach((n, k) => {
        const weight = agent.net[(i ? 5 : 0) + j][k];
        const strength = Math.min(1, Math.abs(n * weight));
        svg += `<path d="M${x[i]} ${y(i, k)}L${x[i + 1]} ${y(i + 1, j)}" stroke="${weight > 0 ? mint : coral}" opacity="${0.1 + strength * 0.8}" stroke-width="${1 + strength}"/>`;
      }),
    );
  layers.forEach((layer, i) =>
    layer.forEach((n, j) => {
      svg += `<circle cx="${x[i]}" cy="${y(i, j)}" r="6" fill="#0a111d" stroke="${n >= 0 ? mint : coral}"/><circle cx="${x[i]}" cy="${y(i, j)}" r="5" fill="${n >= 0 ? mint : coral}" opacity="${Math.abs(n)}"/>`;
      if (i !== 1)
        svg += `<text x="${i ? 242 : 0}" y="${y(i, j) + 4}" font-size="13" fill="#d8e6fa">${(i ? outputs : inputs)[j]}</text>`;
    }),
  );
  $("#neural").innerHTML = svg;
}
function inspect() {
  const p = selected;
  $("#empty").hidden = !!p;
  $("#profile").hidden = !p;
  $("#findGlider").disabled = !world().agents.some((x) => !x.hunter);
  $("#findHunter").disabled = !world().agents.some((x) => x.hunter);
  if (!p) return;
  set("#name", (p.hunter ? "Hunter" : "Glider") + " #" + p.id);
  set("#behavior", p.state);
  set("#follow", following ? "Release" : "Follow");
  set("#life", "Gen " + p.generation + " · " + Math.floor(p.age) + "s old");
  Reef.portrait($("#portrait"), p);
  set(
    "#social",
    (p.label ? p.label + " · " : "") +
      Ocean.zone(p) +
      " · " +
      (p.memory
        ? "Danger memory " +
          Math.ceil((p.memory.until - world().tick) / HZ) +
          "s"
        : "No danger stored") +
      (p.hunter ? " · " + p.assists + " shared · " + p.thefts + " kept" : ""),
  );
  set("#fuel", Math.ceil(p.energy) + " / 106 to breed");
  $("#energy").style.width = Math.min(100, (100 * p.energy) / 106) + "%";
  set(
    "#family",
    p.meals +
      " meals · " +
      p.children +
      " offspring · " +
      (p.parent ? "Parent #" + p.parent : "Founder"),
  );
  $("#genes").innerHTML = traitNames
    .map((name, i) => {
      const change = Math.round((p.traits[i] / p.original[i] - 1) * 100);
      return `<div class="row"><span>${name}</span><span>${p.traits[i].toFixed(2)}× &nbsp; <span class="${change >= 0 ? "mint" : "coral"}">${change > 0 ? "+" : ""}${change}%</span></span></div>`;
    })
    .join("");
  set(
    "#ancestry",
    "Compared with founder #" +
      p.founder +
      ". " +
      p.mutations +
      " of 80 genes mutated at birth.",
  );
  $("#genes").insertAdjacentHTML("beforeend", bodySummary(p));
  diagram(p);
}
function select(p) {
  selected = p;
  following = false;
  switchPanel("animal");
  if (innerWidth <= 900)
    notice(
      (p.hunter ? "Hunter" : "Glider") +
        " #" +
        p.id +
        " · " +
        p.state +
        " · Details below",
    );
}
function find(h) {
  const group = world().agents.filter((x) => x.hunter === h);
  if (group.length) select(group[Math.floor(Math.random() * group.length)]);
}
$("#findGlider").onclick = () => find(false);
$("#findHunter").onclick = () => find(true);
$("#follow").onclick = () => {
  following = !following;
  cam.z = following ? 2.2 : 1;
  update();
};
const toolNames = {
  custom: "Release founder",
  bloom: "Place bloom",
  meteor: "Place impact",
  hunter: "Add hunters",
  glider: "Add gliders",
};
function chooseTool(kind) {
  tool = kind;
  all("[data-tool]").forEach((el) => pressed(el, el.dataset.tool === tool));
  $("#cancel").hidden = !kind;
  if (kind) {
    set(
      "#cancel",
      toolNames[kind] + (b ? " in B" : " in ocean") + " · Cancel ×",
    );
    if (innerWidth <= 900) $("#tank").scrollIntoView({ block: "center" });
  }
}
all("[data-tool]").forEach(
  (el) =>
    (el.onclick = () =>
      chooseTool(tool === el.dataset.tool ? "" : el.dataset.tool)),
);
$("#add").onclick = () => {
  chooseTool("");
  $("#species").hidden = !$("#species").hidden;
  pressed($("#add"), !$("#species").hidden);
};
$("#cancel").onclick = () => chooseTool("");
$("#drought").onclick = () => {
  Ocean.intervene(world(), "drought");
  update();
};
function zoom(z, p = cam) {
  const prev = cam.z;
  cam.z = clamp(Math.round(z * 10) / 10, 1, 4);
  cam.x += (p.x - cam.x) * (1 - prev / cam.z);
  cam.y += (p.y - cam.y) * (1 - prev / cam.z);
  Reef.clampCam(cam);
  update();
}
$("#plus").onclick = () => zoom(cam.z + 0.5);
$("#minus").onclick = () => zoom(cam.z - 0.5);
$("#fit").onclick = () => {
  following = false;
  zoom(1);
};
for (const el of [canvasA, canvasB]) {
  const pos = (e) => Reef.position(el, cam, e.clientX, e.clientY);
  el.onwheel = (e) => {
    e.preventDefault();
    zoom(cam.z + (e.deltaY > 0 ? -0.25 : 0.25), pos(e));
  };
  el.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
  };
  el.onpointermove = (e) => {
    if (!e.isPrimary) return;
    hover = { el, ...pos(e) };
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved && cam.z > 1) {
      following = false;
      cam.x = drag.cx - (dx * W) / el.clientWidth / cam.z;
      cam.y = drag.cy - (dy * H) / el.clientHeight / cam.z;
      Reef.clampCam(cam);
    }
  };
  el.onpointerleave = () => (hover = null);
  el.onpointercancel = () => (drag = null);
  el.onpointerup = (e) => {
    if (!e.isPrimary || !drag) return;
    const click = !drag.moved;
    drag = null;
    hover = null;
    if (!click) return;
    if (b && el === canvasA) {
      notice("A is the control. Select in B.");
      return;
    }
    const point = pos(e);
    if (tool) {
      if (tool === "custom") {
        const p = Ocean.release(world(), design, point);
        chooseTool("");
        if (!p) notice("Population limit reached");
        else {
          select(p);
          notice(p.label + " #" + p.id + " released");
        }
        return;
      }
      const ok = Ocean.intervene(world(), tool, point);
      chooseTool("");
      if (!ok) notice("Population limit reached");
      update();
    } else {
      const p = Reef.pick(world(), point);
      if (p) select(p);
      else if (selected) switchPanel("world");
      else notice("Tap directly on a swimmer to inspect it.");
    }
  };
}
function dialog(title, html) {
  modal.classList.remove("large");
  set("#heading", title);
  $("#body").innerHTML = html;
  modal.showModal();
}
$("#close").onclick = () => modal.close();
$("#help").onclick = () => dialog("Field guide", $("#guide").innerHTML);
function configure() {
  $("#experiment").hidden = !b;
  $("#tank").classList.toggle("split", !!b);
  $("#forkInfo").hidden = !b;
  set("#split span", b ? "End split" : "Split world");
  pressed($("#split"), !!b);
  chooseTool("");
  readSettings();
  switchPanel("world");
  zoom(1);
}
$("#split").onclick = () => {
  if (!b) {
    b = structuredClone(a);
    forkTick = a.tick;
    configure();
    notice("Two identical worlds. Change the rules in B.");
    return;
  }
  dialog(
    "Keep one world",
    '<p>The other branch will be discarded.</p><div class="actions"><button id="keepA">Keep A</button><button id="keepB">Keep B</button></div>',
  );
  for (const id of ["A", "B"])
    $("#keep" + id).onclick = () => {
      if (id === "B") a = b;
      b = null;
      modal.close();
      configure();
    };
};
function start(seed) {
  a = Ocean.create(seed);
  b = null;
  paused = false;
  speed = 1;
  modal.close();
  configure();
  playback();
}
$("#restart").onclick = () => {
  dialog(
    "Restart this seed?",
    '<p>Return to the original founders and default conditions. This clears the current run.</p><button class="wide primary" id="confirm">Restart</button>',
  );
  $("#confirm").onclick = () => start(a.seed);
};
$("#new").onclick = () => {
  dialog(
    "New world",
    `<form><p>Use the same seed to repeat a starting population. Starting over clears this run.</p><label for="number">Seed · current ${a.seed}</label><input id="number" type="number" min="1" max="999999" required value="${1 + Math.floor(Math.random() * 999999)}"><button class="wide primary">Start world</button></form>`,
  );
  $("#body form").onsubmit = (e) => {
    e.preventDefault();
    start(Number($("#number").value));
  };
};
$("#export").onclick = () => {
  const rows = [
    "seed,world,seconds,gliders,hunters,plankton,highest_living_generation",
  ];
  for (const w of b ? [a, b] : [a])
    for (const s of w.history) {
      if (!b || s.tick >= forkTick)
        rows.push(
          [
            w.seed,
            w === a ? "A" : "B",
            s.tick / HZ,
            s.gliders,
            s.hunters,
            s.food,
            s.gen,
          ].join(","),
        );
    }
  if (rows.length === 1) {
    notice("Run until the next simulated second first.");
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([rows.join("\n")], { type: "text/csv" }),
  );
  link.download = "evolv-" + a.seed + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};
window.addEventListener("keydown", (e) => {
  if (
    modal.open ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target.matches("input")
  )
    return;
  if (e.key === "Escape") chooseTool("");
  if (e.key === " " && !e.target.matches("button")) {
    e.preventDefault();
    $("#play").click();
  }
  if (e.key === ".") $("#step").click();
  if (/^[1-4]$/.test(e.key)) all("[data-speed]")[+e.key - 1].click();
  if (e.key === "+") $("#plus").click();
  if (e.key === "-") $("#minus").click();
});
let last = 0,
  carry = 0,
  ui = 0;
function frame(now) {
  if (!paused && !modal.open && !document.hidden) {
    carry += (Math.min(120, now - last) * HZ * speed) / 1000;
    while (carry >= 1) {
      tick();
      carry--;
    }
  }
  last = now;
  if (now - ui >= 120) {
    update();
    ui = now;
  }
  if (following && selected) {
    cam.x = selected.x;
    cam.y = selected.y;
    Reef.clampCam(cam);
  }
  Reef.paint(
    canvasA,
    a,
    cam,
    b ? null : selected?.id,
    !b && hover?.el === canvasA ? hover : null,
    tool,
  );
  if (b)
    Reef.paint(
      canvasB,
      b,
      cam,
      selected?.id,
      hover?.el === canvasB ? hover : null,
      tool,
    );
  requestAnimationFrame(frame);
}
for (let i = 0; i < 30 * HZ; i++) tick();
configure();
playback();
last = performance.now();
requestAnimationFrame(frame);
