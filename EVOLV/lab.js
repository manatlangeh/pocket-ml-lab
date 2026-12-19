// The lab reads the active world. In a split experiment only B can be edited.
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const titleOf = (p) => p.label || (p.hunter ? "Hunter" : "Glider");
const pct = (n) => Math.round(n * 100) + "%";
const row = (key, value) =>
  `<div class="row metric"><span>${key}</span><b>${value}</b></div>`;
const fields = [
  ["speed", "Speed"],
  ["sight", "Sight"],
  ["size", "Size"],
  ["fins", "Fin pairs"],
  ["eyes", "Eye pairs"],
  ["spikes", "Spines"],
  ["tail", "Tail length"],
  ["build", "Body width"],
  ["armour", "Armour"],
  ["camouflage", "Camouflage"],
  ["pattern", "Pattern"],
  ["colour", "Pigment"],
  ["intelligence", "Intelligence"],
  ["aggression", "Aggression"],
  ["metabolism", "Metabolism"],
  ["social", "Sociability"],
  ["loyalty", "Loyalty"],
  ["territory", "Territoriality"],
];
function geneValue(p, i) {
  return i < 3 ? p.traits[i] : p.dna[fields[i][0]];
}
function format(i, x) {
  if (i >= 3 && i <= 5) return Math.round(x);
  if (i === 10) return ["Spots", "Bands", "Rim"][Math.round(x)];
  return [0, 1, 2, 6, 7, 14].includes(i) ? x.toFixed(2) + "×" : pct(x);
}
function bodySummary(p) {
  const d = p.dna;
  return `<p class="meta">${Math.round(d.fins)} fin pair${Math.round(d.fins) === 1 ? "" : "s"} · ${Math.round(d.eyes)} eye pair${Math.round(d.eyes) === 1 ? "" : "s"} · ${Math.round(d.spikes)} spine${Math.round(d.spikes) === 1 ? "" : "s"} · ${format(10, d.pattern)}</p>`;
}
function showPlanet(w) {
  set("#season", w.sky.season + (w.ice ? " · Frozen" : ""));
  set(
    "#day",
    (b ? "B · " : "") +
      (w.sky.light > 0.48 ? "Day" : "Night") +
      " · " +
      pct(w.sky.light) +
      " light",
  );
  for (const [i, k] of ["Arctic", "Open ocean", "Tropics"].entries()) {
    const group = w.agents.filter((p) => Ocean.zone(p) === k);
    set(["#polar", "#openwater", "#warm"][i], group.length + " swimmers");
  }
  const slider = $("#flow");
  slider.value = w.flow;
  slider.style.setProperty("--pct", w.flow / 1.5 + "%");
  set("#flowOut", w.flow + "%");
  set("#divide", w.divide ? "Lower ridge" : "Raise ridge");
  set("#ice", w.ice ? "Thaw · " + Math.ceil(w.ice / HZ) + "s" : "Ice age");
  set(
    "#volcano",
    w.eruption
      ? "Erupting · " + Math.ceil(w.eruption / HZ) + "s"
      : "Erupt vent",
  );
  $("#volcano").disabled = !!w.eruption;
  for (const k of ["divide", "ice", "volcano"])
    pressed($("#" + k), !!w[k === "volcano" ? "eruption" : k]);
  set(
    "#planetNote",
    (b ? "Changes apply only to B. " : "") +
      "The ridge isolates east from west. Ice cuts food for 30s. The vent heats its surroundings for 14s.",
  );
  $("#islands").innerHTML = w.divide
    ? ["West", "East"]
        .map((name, i) => {
          const list = w.agents.filter((p) => Number(p.x >= W / 2) === i);
          const speed = list.reduce((n, p) => n + p.traits[0], 0) / list.length;
          return row(
            name,
            list.length +
              " living" +
              (list.length ? " · " + speed.toFixed(2) + "× speed" : ""),
          );
        })
        .join("")
    : "";
  const m = w.interactions;
  $("#society").innerHTML =
    row("Shared catches", m.shared) +
    row("Pack catches kept", m.stolen) +
    row("Warnings received", m.warnings) +
    row("Schooling time, summed", Math.floor(m.herding / HZ) + "s");
}
$("#flow").oninput = (e) => {
  world().flow = +e.target.value;
  update();
};
for (const k of ["divide", "ice", "volcano"])
  $("#" + k).onclick = () => {
    Ocean.intervene(world(), k);
    update();
  };
$("#extinction").onclick = () => {
  dialog(
    "Trigger mass extinction?",
    `<p>Each living swimmer in ${b ? "B" : "this ocean"} has a 70% chance of dying. Their family records will remain.</p><button class="wide" id="confirmLoss">Trigger event</button>`,
  );
  $("#confirmLoss").onclick = () => {
    Ocean.intervene(world(), "extinction");
    modal.close();
    update();
  };
};
let design;
const templates = {
  Comet: {
    hunter: false,
    traits: [1.26, 1.02, 0.89],
    values: [
      3, 1, 0, 1.45, 0.76, 0.13, 0.26, 2, 0.92, 0.65, 0.69, 1.08, 0.84, 0.88,
      0.14,
    ],
  },
  Bastion: {
    hunter: false,
    traits: [0.88, 1.17, 1.21],
    values: [
      1, 2, 4, 0.82, 1.27, 0.94, 0.53, 1, 0.19, 0.8, 0.31, 0.91, 0.61, 0.8,
      0.88,
    ],
  },
  Ember: {
    hunter: true,
    traits: [1.08, 1.34, 1.06],
    values: [
      2, 3, 2, 1.15, 1.08, 0.36, 0.05, 0, 0.44, 0.8, 0.83, 1.06, 0.79, 0.91,
      0.24,
    ],
  },
};
function preset(key) {
  const t = templates[key];
  return {
    label: key,
    hunter: t.hunter,
    traits: t.traits.slice(),
    dna: Object.fromEntries(fields.slice(3).map(([k], i) => [k, t.values[i]])),
  };
}
design = preset("Comet");
function drawPreview() {
  // The creator edits a draft in place. Give the sprite cache a fresh key.
  Reef.portrait($("#preview"), { ...design, dna: { ...design.dna } });
  set("#previewName", design.hunter ? "Hunter" : "Glider");
  set(
    "#previewHint",
    "Memory " +
      (1 + 9 * design.dna.intelligence).toFixed(1) +
      "s · " +
      (design.hunter
        ? design.dna.loyalty > 0.42
          ? "Shares pack catches"
          : "Keeps pack catches"
        : design.dna.social > 0.35
          ? "Schools with peers"
          : "Swims alone"),
  );
}
function controls(group) {
  $("#sliders").innerHTML = fields
    .map(([k, name], i) => {
      if (group !== (i < 3 || i === 14 ? "Motion" : i < 12 ? "Body" : "Mind"))
        return "";
      const [lo, hi] = i < 3 ? Ocean.bounds[i] : Ocean.ranges[k];
      const v = geneValue(design, i);
      return `<div><label for="dna${i}">${name}<output>${format(i, v)}</output></label><input type="range" id="dna${i}" data-gene="${i}" min="${lo}" max="${hi}" step="${[3, 4, 5, 10].includes(i) ? 1 : 0.01}" value="${v}"></div>`;
    })
    .join("");
  all("[data-group]").forEach((el) => pressed(el, el.dataset.group === group));
  set(
    "#tradeoff",
    {
      Motion:
        "Speed, sight and size cost energy. A high metabolism increases speed and upkeep.",
      Body: "Extra fins help turning. Spines and armour make a catch less rewarding. Camouflage shortens detection range. Tail length and markings are cosmetic.",
      Mind: "Intelligence extends memory and sight. Aggression raises speed. Social swimmers signal to peers. Loyalty affects pack meals. Territorial swimmers turn home.",
    }[group],
  );
  all("[data-gene]").forEach((el) => {
    el.oninput = () => {
      const i = +el.dataset.gene,
        v = +el.value;
      if (i < 3) design.traits[i] = v;
      else design.dna[fields[i][0]] = v;
      el.labels[0].querySelector("output").textContent = format(i, v);
      el.style.setProperty(
        "--pct",
        (100 * (v - el.min)) / (el.max - el.min) + "%",
      );
      drawPreview();
    };
    el.style.setProperty(
      "--pct",
      (100 * (el.value - el.min)) / (el.max - el.min) + "%",
    );
  });
}
function creator() {
  dialog(
    "Creature creator",
    `
 <div class="maker">
 <div><div class="specimen"><canvas id="preview" width="520" height="320"></canvas><h3 id="previewName"></h3><p id="previewHint"></p></div>
 <label for="nickname">Family name</label><input type="text" id="nickname" maxlength="22" value="${esc(design.label)}">
 <div class="switch"><button id="herb">Glider</button><button id="carn">Hunter</button></div>
 </div>
 <div><div class="switch"><button data-group="Motion">Motion</button><button data-group="Body">Body</button><button data-group="Mind">Mind</button></div>
 <div id="sliders"></div><p class="meta" id="tradeoff"></p></div></div>
 <div class="launch"><div><small>Try a preset</small> ${Object.keys(templates)
   .map((k) => `<button class="subtle" data-preset="${k}">${k}</button>`)
   .join(" ")}</div>
 <button class="primary" id="launch">Place in ${b ? "B" : "ocean"}</button></div>`,
  );
  modal.classList.add("large");
  function refresh() {
    pressed($("#herb"), !design.hunter);
    pressed($("#carn"), design.hunter);
    drawPreview();
  }
  $("#herb").onclick = () => {
    design.hunter = false;
    refresh();
  };
  $("#carn").onclick = () => {
    design.hunter = true;
    refresh();
  };
  all("[data-group]").forEach(
    (el) => (el.onclick = () => controls(el.dataset.group)),
  );
  all("[data-preset]").forEach(
    (el) =>
      (el.onclick = () => {
        design = preset(el.dataset.preset);
        $("#nickname").value = design.label;
        refresh();
        controls("Motion");
      }),
  );
  $("#launch").onclick = () => {
    design.label = $("#nickname").value.trim() || "Drifter";
    modal.close();
    chooseTool("custom");
  };
  refresh();
  controls("Motion");
}
$("#make").onclick = creator;

// A focused branch stays readable even after hundreds of generations.
// Descendant counts propagate backwards because a parent always has a lower ID.
function familyTree(focus = 0) {
  const w = world(),
    allKin = Object.values(w.kin);
  const counts = Array(w.serial + 1).fill(0);
  for (let i = allKin.length - 1; i >= 0; i--) {
    const node = allKin[i];
    if (node.end === null) counts[node.id]++;
    counts[node.parent] += counts[node.id];
  }
  const roots = allKin
    .filter((n) => !n.parent)
    .sort(
      (x, y) =>
        Number(!!y.label) - Number(!!x.label) ||
        counts[y.id] - counts[x.id] ||
        y.id - x.id,
    );
  dialog(b ? "Family trees · B" : "Family trees", "");
  modal.classList.add("large");
  function link(node) {
    return `<button class="relative ${node.end === null ? "alive" : ""}" data-node="${node.id}"><span class="${node.hunter ? "coral" : "mint"}">${esc(titleOf(node))} #${node.id}</span><small>Gen ${node.generation} · ${node.end === null ? "Living" : esc(node.cause)}</small><small>${counts[node.id]} living in branch</small></button>`;
  }
  function render(id) {
    const n = w.kin[id];
    if (!n) {
      $("#body").innerHTML =
        `<p>Founders by surviving family size. Custom families appear first. Select any branch to trace it.</p><div class="branches">${roots.map(link).join("")}</div>`;
    } else {
      const path = [];
      for (let p = w.kin[n.parent]; p; p = w.kin[p.parent]) path.unshift(p);
      const parent = path.at(-1);
      const changes = parent
        ? fields
            .flatMap(([key, label], i) => {
              const old = geneValue(parent, i),
                now = geneValue(n, i);
              if (format(i, old) === format(i, now)) return [];
              return [row(label, format(i, old) + " → " + format(i, now))];
            })
            .join("")
        : "";
      $("#body").innerHTML =
        `<div class="row"><button class="subtle" data-node="0">All founders</button><span class="meta">Line #${n.founder} · ${counts[n.founder]} alive</span></div>
    <div class="ancestors">${path.map((p) => `<button data-node="${p.id}">#${p.id}</button>`).join(" / ")}</div>
    <div class="branchCard">
    <div class="specimen"><canvas id="kinPic" width="460" height="260"></canvas></div>
    <div><span class="meta">Gen ${n.generation} · Born ${time(n.born)} · ${n.end === null ? "Living" : n.cause + " " + time(n.end)}</span>
    <h3>${esc(titleOf(n))} #${n.id}</h3>${bodySummary(n)}
    <p class="meta">${parent ? n.mutations + " of 80 genes rolled for mutation. Changes from parent #" + parent.id + " below." : "Founding swimmer"} </p>
    ${changes || (parent ? '<p class="meta">No visible changes at this precision.</p>' : "")}
    <details class="genome"><summary>Full trait list</summary>${fields.map(([, key], i) => row(key, format(i, geneValue(n, i)))).join("")}</details>
    ${n.end === null ? '<button id="inspectKin" class="wide primary">Follow swimmer</button>' : ""}</div></div>
    <h3>Offspring · ${n.children.length}</h3>
    <div class="branches">${n.children.map((i) => link(w.kin[i])).join("") || '<p class="meta">No offspring yet.</p>'}</div>`;
      Reef.portrait($("#kinPic"), n);
      $(".ancestors").scrollLeft = $(".ancestors").scrollWidth;
      if ($("#inspectKin"))
        $("#inspectKin").onclick = () => {
          const live = w.agents.find((p) => p.id === n.id);
          modal.close();
          select(live);
          following = true;
          zoom(2.2);
          if (innerWidth <= 900) $("#tank").scrollIntoView({ block: "center" });
        };
    }
    all("[data-node]").forEach(
      (el) => (el.onclick = () => render(+el.dataset.node)),
    );
    modal.scrollTop = 0;
  }
  render(focus);
}
$("#trees").onclick = () => familyTree();
$("#kin").onclick = () => familyTree(selected.id);
