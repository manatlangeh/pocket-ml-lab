const $ = (s) => document.querySelector(s),
  out = $("#result"),
  input = $("input");
$("svg").innerHTML =
  '<g transform="translate(150 137)" fill="none" stroke="#5347a0">' +
  Array.from(
    { length: 12 },
    (_, i) => `<ellipse rx="129" ry="46" transform="rotate(${i * 15})"/>`,
  ).join("") +
  '<circle r="15" fill="#f57947" stroke="none"/></g>';
const key = "marginloop.demo.v1";
let cards = JSON.parse(localStorage.getItem(key) || "[]");
function save() {
  localStorage.setItem(key, JSON.stringify(cards));
  $("#queue").textContent =
    "Review · " + cards.filter((c) => c.due <= Date.now()).length;
}
function add(parent, tag, label, click) {
  const node = document.createElement(tag);
  node.textContent = label;
  if (click) node.onclick = click;
  parent.append(node);
  return node;
}
function tab(review) {
  out.replaceChildren();
  $("#study").setAttribute("aria-pressed", !review);
  $("#queue").setAttribute("aria-pressed", review);
  save();
}
function search() {
  tab(false);
  const q = input.value.trim();
  const known = notes.find((n) => n.q === q);
  const words = new Set(q.toLowerCase().match(/[a-z]{4,}/g) || []);
  for (const w of [
    "what",
    "does",
    "where",
    "when",
    "with",
    "from",
    "that",
    "this",
    "have",
    "which",
  ])
    words.delete(w);
  const ranked = notes
    .map((n, i) => ({
      i,
      score: [...words].filter((w) =>
        (n.title + " " + n.text).toLowerCase().includes(w),
      ).length,
    }))
    .sort((a, b) => b.score - a.score);
  if (!known && !ranked[0].score) {
    add(
      out,
      "article",
      "No keyword match. Try a topic above or search for “electric field”.",
    );
    return;
  }
  const i = known ? known.match : ranked[0].i;
  const box = add(out, "article", "");
  add(
    box,
    "small",
    notes[i].title +
      " · p. " +
      (i + 1) +
      (known ? " · MiniLM + keywords" : " · Keyword match"),
  );
  add(box, "p", notes[i].text);
  const exists = cards.some((c) => c.i === i && c.q === q);
  add(box, "button", exists ? "Open review" : "Make flashcard", () => {
    if (!exists) cards.push({ q, i, due: 0, stage: 0 });
    review();
  });
}
function review() {
  tab(true);
  const c = cards.find((c) => c.due <= Date.now());
  const box = add(out, "article", "");
  if (!c) {
    add(
      box,
      "p",
      cards.length
        ? "Next review on " +
            new Date(Math.min(...cards.map((c) => c.due))).toLocaleDateString()
        : "Choose a notebook passage to make your first card.",
    );
    add(box, "button", "Back to notebook", search);
    return;
  }
  add(box, "small", "ACTIVE RECALL");
  add(box, "p", c.q);
  const show = add(box, "button", "Show answer", () => {
    show.remove();
    add(box, "small", notes[c.i].title + " · p. " + (c.i + 1));
    add(box, "p", notes[c.i].text);
    for (const good of [false, true])
      add(box, "button", good ? "Got it" : "Again tomorrow", () => {
        c.stage = good ? Math.min(5, c.stage + 1) : 0;
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + [1, 1, 3, 7, 14, 30][c.stage]);
        c.due = d.getTime();
        review();
      });
  });
}
notes.forEach((n) =>
  add($("#examples"), "button", n.title, () => {
    input.value = n.q;
    search();
  }),
);
$("form").onsubmit = (e) => {
  e.preventDefault();
  search();
};
$("#reset").onclick = () => {
  if (confirm("Clear demo flashcards on this browser?")) {
    cards = [];
    search();
  }
};
$("#study").onclick = search;
$("#queue").onclick = review;
search();
