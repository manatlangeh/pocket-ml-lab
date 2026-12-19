const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const tabs = ["Overview", "Documents", "Memories", "Tasks", "Knowledge graph"];
const kinds = ["", "Document", "Memory", "Task"];
const icons = ["⌂", "▤", "✧", "☑", "◉"];
let tab = 0,
  rows = [],
  edges = [],
  timer;
const entry = $("#entry"),
  mode = $("#mode"),
  scope = $("#scope");
$(".mesh").innerHTML =
  '<svg viewBox="0 0 500 300" fill="none" stroke="#548974" stroke-opacity=".28">' +
  Array.from(
    { length: 40 },
    (_, i) =>
      `<path d="M0 ${230 + i * 3} C180 ${270 - i * 8} 260 ${-160 + i * 11} 520 ${125 + i * 3}"/>`,
  ).join("") +
  "</svg>";

function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 4500);
}
window.addEventListener("unhandledrejection", (e) => notify(e.reason.message));
async function api(path, data, method) {
  const res = await fetch("/api/" + path, {
    headers: {
      "X-NeuroDesk": "1",
      "Content-Type":
        data instanceof File ? "application/octet-stream" : "application/json",
    },
    method: method || (data ? "POST" : "GET"),
    body: data instanceof File ? data : JSON.stringify(data),
  });
  if (!res.ok) {
    const detail = (await res.json()).detail;
    throw Error(
      typeof detail === "string"
        ? detail
        : detail?.[0]?.msg || "Request failed",
    );
  }
  return res.json();
}
async function refresh() {
  const state = await api("state");
  rows = state.items;
  edges = state.edges;
  $("#model").textContent = state.model || "Extractive search";
  const old = scope.value;
  scope.innerHTML =
    '<option value="">All sources</option>' +
    rows
      .map((i) => `<option value="${i.id}">${esc(i.title)}</option>`)
      .join("");
  scope.value = rows.some((i) => String(i.id) === old) ? old : "";
  render();
}
function card(i) {
  return `<article id="item${i.id}"><small>${i.kind.toUpperCase()} ${i.due || ""} ${i.done ? "✓ DONE" : ""}</small>
 <h3>${esc(i.title)}</h3><p>${esc(i.body === i.title ? "" : i.body.slice(0, 125))}${i.body.length > 125 ? "…" : ""}</p>
 ${i.body.length > 125 ? `<details><summary>Read full text</summary>${esc(i.body)}</details>` : ""}
 <div class="actions"><button data-ask="${i.id}">Ask</button>
 ${i.kind === "Task" ? `<button data-toggle="${i.id}">${i.done ? "Reopen" : "Complete"}</button>${i.due ? `<button data-calendar="${i.id}">Calendar ↓</button>` : ""}` : `<button data-plan="${i.id}">+ Task</button>`}
 <button data-remove="${i.id}">Delete</button></div></article>`;
}
function map() {
  const points = rows.map((_, i) => {
    const angle = i * 2.4,
      radius = 195 * Math.sqrt(i / rows.length);
    return [
      360 + 1.32 * radius * Math.cos(angle),
      240 + radius * Math.sin(angle),
    ];
  });
  return `<svg id="map" viewBox="0 0 720 480">${edges.map(([i, j, s]) => `<line x1="${points[i][0]}" y1="${points[i][1]}" x2="${points[j][0]}" y2="${points[j][1]}" stroke="#79a28e" stroke-width="${1 + s * 4}"/>`).join("")}
 ${rows.map((r, i) => `<g data-open="${r.id}" transform="translate(${points[i].join(" ")})"><title>${esc(r.title)}</title><circle r="13" fill="${{ Task: "#bb7047", Document: "#215848", Memory: "#7264aa" }[r.kind]}"/><text y="32" font-size="14" text-anchor="middle">${esc(r.title.slice(0, 21))}</text></g>`).join("")}</svg>`;
}
function render() {
  $("nav").innerHTML = tabs
    .map(
      (t, i) =>
        `<button data-tab="${i}" class="${i === tab ? "active" : ""}"><span>${icons[i]}</span>${t}</button>`,
    )
    .join("");
  $("#crumb").textContent = "Workspace  /  " + tabs[tab];
  $("#home").hidden = tab !== 0;
  const list = rows.filter((i) => !kinds[tab] || i.kind === kinds[tab]);
  if (tab === 3)
    list.sort(
      (a, b) =>
        a.done - b.done || (a.due || "9999").localeCompare(b.due || "9999"),
    );
  $("#content").innerHTML =
    `<div class="line"><h2>${tab ? tabs[tab] : "Recent entries"} · ${list.length}</h2>
 ${tab === 0 && rows.length ? '<button data-tab="4">Explore graph ↗</button>' : ""}</div>` +
    (tab === 4 && rows.length
      ? `<p>${edges.length} connections based on shared language. Select a node to inspect its source.</p>${map()}`
      : "") +
    (!rows.length
      ? `<article><h2>Build your first workspace</h2><p>Import a PDF, save a memory or explore a sample product launch.</p><button data-demo="1">Load demo workspace →</button></article>`
      : list.length
        ? `<div class="grid">${(tab ? list : list.slice(0, 6)).map(card).join("")}</div>`
        : "<p>Nothing here yet. Use New entry to get started.</p>");
}
function editor(kind = kinds[tab] || "Memory", title = "", body = "") {
  entry.reset();
  entry.elements.kind.value = kind;
  entry.elements.title.value = title.slice(0, 180);
  entry.elements.body.value = body;
  entry.elements.kind.onchange();
  $("dialog").showModal();
  entry.elements.title.focus();
}
entry.elements.kind.onchange = () =>
  ($("#date").hidden = entry.elements.kind.value !== "Task");
$("#create").onclick = () => editor();
$("#close").onclick = () => $("dialog").close();
entry.onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(entry));
  if (data.kind !== "Task" || !data.due) delete data.due;
  try {
    await api("items", data);
  } catch (error) {
    alert(error.message);
    return;
  }
  $("dialog").close();
  tab = kinds.indexOf(data.kind);
  await refresh();
};
$("#upload").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  notify("Reading file…");
  await api("import?name=" + encodeURIComponent(file.name), file);
  tab = 1;
  await refresh();
  notify("Document saved");
};
function download(name, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function calendar(i) {
  const clean = i.title
    .replaceAll("\\", "\\\\")
    .replace(/[,;]/g, (c) => "\\" + c)
    .replace(/[\r\n]/g, " ");
  download(
    "task.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MarginLoop//Tasks//EN",
      "BEGIN:VEVENT",
      "UID:desk-" + i.id + "@localhost",
      "DTSTAMP:" +
        new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
        "Z",
      "DTSTART;VALUE=DATE:" + i.due.replaceAll("-", ""),
      "SUMMARY:" + clean,
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
  );
}
document.addEventListener("click", async (e) => {
  const target = e.target.closest("button,[data-open]");
  if (!target) return;
  const d = target.dataset;
  const item = rows.find((i) => i.id === Number(Object.values(d)[0]));
  if (d.tab) {
    tab = +d.tab;
    render();
  }
  if (d.demo) {
    target.disabled = true;
    for (const [kind, title, body] of [
      [
        "Document",
        "Orbit launch brief",
        "Orbit launches on 14 July. The pilot targets 40 design teams. Success means 70% weekly retention.",
      ],
      [
        "Memory",
        "Orbit team preferences",
        "Orbit design teams prefer short video walkthroughs to onboarding emails.",
      ],
      [
        "Task",
        "Prepare Orbit demo",
        "Record a video walkthrough for the July pilot.",
      ],
    ])
      await api("items", { kind, title, body });
    await refresh();
    $("#ask textarea").value =
      "When does Orbit launch and who is the pilot for?";
  }
  if (d.toggle) {
    await api("toggle/" + d.toggle, {});
    await refresh();
  }
  if (d.remove && confirm("Delete this entry and clear visible answers?")) {
    await api("items/" + d.remove, undefined, "DELETE");
    $("#answers").replaceChildren();
    await refresh();
  }
  if (d.calendar) calendar(item);
  if (d.plan) editor("Task", "Review " + item.title, "Source: " + item.title);
  if (d.open) $("#item" + d.open).scrollIntoView({ block: "center" });
  if (d.ask) {
    tab = 0;
    render();
    mode.value = "Ask";
    mode.onchange();
    scope.value = d.ask;
    $("#ask textarea").focus();
    window.scrollTo(0, 0);
  }
});
mode.onchange = () => {
  scope.hidden = mode.value === "Wikipedia";
  $("#ask textarea").placeholder = scope.hidden
    ? "Search English Wikipedia (sends query online)…"
    : "Ask a question about your workspace…";
};
$("#ask textarea").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (!$("#send").disabled) $("#ask").requestSubmit();
  }
};
function action(parent, label, fn) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = fn;
  parent.append(button);
}
$("#ask").onsubmit = async (e) => {
  e.preventDefault();
  const query = $("#ask textarea").value.trim();
  if (!query) return;
  const web = mode.value === "Wikipedia";
  const box = document.createElement("article");
  box.textContent = "Searching…";
  $("#answers").prepend(box);
  $("#send").disabled = true;
  try {
    const result = await api(web ? "research" : "ask", {
      query,
      report: mode.value === "Report",
      source: +scope.value || null,
    });
    box.innerHTML = `<small>${esc(web ? "Wikipedia" : result.mode)}</small><h2>${esc(query)}</h2>`;
    if (web) {
      if (!result.length) box.append("No articles found.");
      for (const page of result) {
        const url = "https://en.wikipedia.org/?curid=" + Number(page.pageid);
        box.insertAdjacentHTML(
          "beforeend",
          `<h3><a href="${url}" target="_blank" rel="noopener">${esc(page.title)}</a></h3><p>${esc((page.extract || "").slice(0, 300))}</p>`,
        );
        action(box, "Save article intro", () =>
          editor("Document", page.title, (page.extract || "") + "\n" + url),
        );
      }
    } else {
      box.insertAdjacentHTML("beforeend", `<p>${esc(result.text)}</p>`);
      const citations = result.hits.map(
        (h, i) => `[${i + 1}] ${h.title} · p. ${h.page}`,
      );
      result.hits.forEach((h, i) =>
        box.insertAdjacentHTML(
          "beforeend",
          `<details><summary>${esc(citations[i])}</summary>${esc(h.text)}</details>`,
        ),
      );
      const bar = document.createElement("div");
      bar.className = "actions";
      box.append(bar);
      const report = result.text + "\n\n" + citations.join("\n");
      if (result.hits.length) {
        action(bar, "Save memory", () => editor("Memory", query, report));
        action(bar, "Create task", () => editor("Task", query, report));
        action(bar, "Export ↓", () =>
          download("brief.md", "# " + query + "\n\n" + report),
        );
      }
    }
    action(box, "Dismiss", () => box.remove());
    $("#ask textarea").value = "";
  } catch (err) {
    box.textContent = err.message;
  } finally {
    $("#send").disabled = false;
  }
};
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
$("#voice").hidden = !Speech;
$("#voice").onclick = () => {
  if (
    !confirm(
      "Your browser may send audio to its speech provider. Start dictation?",
    )
  )
    return;
  const mic = new Speech();
  mic.onresult = (e) => ($("#ask textarea").value = e.results[0][0].transcript);
  mic.onerror = (e) => notify(e.error);
  mic.start();
};
refresh();
