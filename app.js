const app = document.getElementById("app");
const tabsEl = document.getElementById("tabs");
const actionsEl = document.getElementById("actions");
const searchEl = document.getElementById("search");
let DATA = null;
let stopSpy = null;

const DASHBOARD_DAYS = 30; // a rule update stays on the home page this long

// Presentation-only grouping. A topic not listed here still shows, under "More".
const GROUPS = [
  { id: "travel", title: "Home and travel", topics: ["hra", "lta", "car-fuel-driver", "car-lease"] },
  { id: "retirement", title: "Retirement and exit", topics: ["epf", "nps", "gratuity", "leave-encashment"] },
  { id: "perks", title: "Everyday perks", topics: ["meals", "mobile", "internet", "books", "gifts"] },
  { id: "family", title: "Family, health and growth", topics: ["health-medical", "cea", "professional-development"] },
  { id: "basics", title: "Tax basics", topics: ["standard-deduction"] }
];

/* ---------- data helpers ---------- */

const fmtDate = iso => {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
const name = t => t.shortName || t.title;
// Two libraries share one content file: salary components, and benefit guides (category "benefit-guides").
const GUIDES = "benefit-guides";
const salaryCategory = () => DATA.categories.find(c => c.id !== GUIDES);
const idsIn = c => (c ? c.topics.map(id => DATA.topics[id]).filter(Boolean) : []);
const allTopics = () => idsIn(salaryCategory());
const allGuides = () => idsIn(DATA.categories.find(c => c.id === GUIDES));
const hrefFor = t => (allGuides().includes(t) ? "#/g/" : "#/t/") + t.id;

function groups() {
  const left = new Set(allTopics().map(t => t.id));
  const out = GROUPS.map(g => ({ ...g, topics: g.topics.filter(id => left.delete(id)) })).filter(g => g.topics.length);
  if (left.size) out.push({ id: "more", title: "More", topics: [...left] });
  return out;
}
const groupOf = id => groups().find(g => g.topics.includes(id));
const browseHref = () => "#/c/" + salaryCategory().id;

function recentRuleUpdates() {
  const cutoff = Date.now() - DASHBOARD_DAYS * 86400000;
  return allTopics()
    .flatMap(t => t.changelog.filter(c => c.type === "update" && new Date(c.date + "T00:00:00").getTime() >= cutoff).map(c => ({ ...c, topic: t })))
    .sort((a, b) => b.date.localeCompare(a.date));
}

// Small preferences are kept on this device only.
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }
};

/* ---------- shell ---------- */

const THEMES = { auto: "Theme: follows your device", light: "Theme: light", dark: "Theme: dark" };
const currentTheme = () => document.documentElement.dataset.theme || "auto";

function renderActions() {
  const theme = currentTheme();
  actionsEl.replaceChildren(
    h("button", { class: "search-trigger", type: "button", onclick: openSearch, "aria-label": "Search benefits", title: "Search ( / or Ctrl+K )" },
      icon("search", 18), h("span", {}, "Search"), h("kbd", {}, "/")),
    h("button", { class: "icon-btn", type: "button", "aria-label": THEMES[theme] + ". Change theme", title: THEMES[theme], onclick: cycleTheme },
      icon(theme === "light" ? "sun" : theme === "dark" ? "moon" : "auto"))
  );
}

function cycleTheme() {
  const order = ["auto", "light", "dark"];
  const next = order[(order.indexOf(currentTheme()) + 1) % order.length];
  if (next === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = next;
  try { next === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", next); } catch { /* ignore */ }
  renderActions();
  actionsEl.querySelector(".icon-btn").focus();
  toast(THEMES[next]);
}

function renderTabs(active) {
  const items = [["home", "#/", "Home", "home"], ["browse", browseHref(), "Salary", "basics"], ["guides", "#/b", "Benefits", "family"], ["updates", "#/updates", "Updates", "bell"]];
  tabsEl.replaceChildren(...items.map(([key, href, label, ic]) =>
    h("a", { href, "aria-current": active === key ? "page" : null }, icon(ic, 22), h("span", {}, label))));
}

function page(title, ...nodes) {
  document.title = title ? title + " · HR Knowledge Hub" : "HR Knowledge Hub";
  app.replaceChildren(h("div", { class: "view" }, ...nodes));
}

/* ---------- shared pieces ---------- */

function topicRows(ids) {
  return h("ul", { class: "rows" }, ids.map(id => DATA.topics[id]).map(t =>
    h("li", {}, h("a", { class: "row", href: "#/t/" + t.id },
      h("span", { class: "row-text" }, h("strong", {}, t.title), h("span", {}, t.short)),
      icon("chevron", 18)))));
}

const sectionHead = (title, link) => h("div", { class: "section-head" }, h("h2", {}, title), link);

/* ---------- views ---------- */

// What each benefit guide teaches. Also the section order on a guide page.
const GUIDE_COVERS = ["Key terms in plain words", "Calculations to check", "Red flags", "Questions to ask"];

function ruleList(topics) {
  return h("ol", { class: "feed" }, topics.map(t =>
    h("li", {}, h("a", { href: "#/t/" + t.id },
      h("span", { class: "eyebrow" }, name(t) + " · " + fmtDate(t.latestUpdate.effectiveDate)),
      h("strong", {}, t.latestUpdate.headline)))));
}
const byEffectiveDate = () => allTopics().filter(t => t.latestUpdate).sort((a, b) => b.latestUpdate.effectiveDate.localeCompare(a.latestUpdate.effectiveDate));

const stat = (value, label) => h("div", {}, h("dd", {}, value), h("dt", {}, label));

function salaryPanel() {
  const updates = recentRuleUpdates();
  const rules = byEffectiveDate();
  const checked = allTopics().map(t => t.lastVerified).sort().pop();
  return [
    h("p", { class: "lede" }, "Tax rules for the parts of your salary: who can claim, how it is worked out and what to check at work."),
    h("dl", { class: "stats" }, stat(allTopics().length, "components"), stat(rules.filter(t => t.latestUpdate.effectiveDate >= "2026-04-01").length, "changed since Apr 2026"), stat(fmtDate(checked).replace(/ \d{4}$/, ""), "last checked")),
    h("a", { class: "button", href: browseHref() }, "Open salary components"),
    updates.length && h("section", {}, sectionHead("Just updated"),
      h("ul", { class: "rows notice" }, updates.map(u => h("li", {}, h("a", { class: "row", href: "#/t/" + u.topic.id },
        h("span", { class: "row-text" },
          h("strong", {}, name(u.topic) + " has been updated as of " + fmtDate(u.date) + "."), h("span", {}, u.note)),
        icon("chevron", 18)))))),
    h("section", {}, sectionHead("Latest rule changes", h("a", { class: "more-link", href: "#/updates" }, "All", icon("arrow", 16))), ruleList(rules.slice(0, 3)))
  ];
}

function guidesPanel() {
  const guides = allGuides();
  const count = key => guides.reduce((n, g) => n + (g[key] || []).length, 0);
  return [
    h("p", { class: "lede" }, "Understand a benefit before you accept it: the terms, the sums and the warning signs."),
    guides.length
      ? [h("dl", { class: "stats" }, stat(guides.length, guides.length === 1 ? "guide" : "guides"), stat(count("terms"), "terms explained"), stat(count("redFlags"), "red flags")),
         h("a", { class: "button", href: "#/b" }, "Open benefit guides")]
      : h("div", { class: "empty" }, h("strong", {}, "No guides yet"), h("p", {}, "They are added one at a time. Each one will cover:"),
          h("ul", { class: "ticks" }, GUIDE_COVERS.map(x => h("li", {}, icon("check", 18), h("span", {}, x)))))
  ];
}

const SECTIONS = [
  { id: "salary", label: "Salary components", panel: salaryPanel },
  { id: "benefits", label: "Benefit guides", panel: guidesPanel }
];

function viewHome() {
  renderTabs("home");
  const panel = h("div", { class: "panel", id: "dash-panel", role: "tabpanel" });
  const tabs = SECTIONS.map(sec => h("button", { type: "button", role: "tab", id: "dash-" + sec.id, "aria-controls": "dash-panel", onclick: () => select(sec) }, sec.label));
  function select(sec) {
    tabs.forEach((tab, i) => { const on = SECTIONS[i] === sec; tab.setAttribute("aria-selected", on); tab.tabIndex = on ? 0 : -1; });
    panel.setAttribute("aria-labelledby", "dash-" + sec.id);
    panel.replaceChildren(h("div", { class: "view" }, sec.panel()));
    store.set("section", sec.id);
  }
  const switcher = h("div", { class: "segmented", role: "tablist", "aria-label": "Dashboard section" }, tabs);
  switcher.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = (tabs.indexOf(document.activeElement) + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    select(SECTIONS[next]);
    tabs[next].focus();
  });
  page(null,
    h("header", { class: "page-head" }, h("h1", {}, "Dashboard")),
    h("button", { class: "search-field", type: "button", onclick: openSearch }, icon("search"), h("span", {}, "Try “rent”, “meal card” or “resign”")),
    switcher, panel);
  select(SECTIONS.find(x => x.id === store.get("section", "salary")) || SECTIONS[0]);
}

function viewGuides() {
  renderTabs("guides");
  const guides = allGuides();
  page("Benefit guides",
    h("header", { class: "page-head" }, h("h1", {}, "Benefit guides"), h("p", { class: "lede" }, "The terms, calculations and red flags to know for each benefit.")),
    guides.length
      ? h("section", {}, h("ul", { class: "rows" }, guides.map(g => h("li", {}, h("a", { class: "row", href: "#/g/" + g.id },
          h("span", { class: "row-text" }, h("strong", {}, g.title), h("span", {}, g.short)), icon("chevron", 18))))))
      : h("div", { class: "state" }, icon("family", 32), h("p", {}, "No guides yet. They are added one at a time."),
          h("a", { class: "button", href: browseHref() }, "See salary components"))
  );
}

// Guide content: terms[], calculations[{title, formula, rows[{label,value}], result}], redFlags[{sign, why, ask}], questions[].
function viewGuide(id) {
  const g = allGuides().find(x => x.id === id);
  if (!g) return viewMissing();
  renderTabs("guides");
  const sections = [
    g.overview && ["overview", "Overview", "What is it?", [h("p", { class: "lead-para" }, g.overview)]],
    g.terms?.length && ["terms", "Terms", "Terms to know", [h("dl", { class: "pairs" }, g.terms.map(x =>
      h("div", {}, h("dt", {}, x.term), h("dd", {}, x.meaning), x.why && h("dd", { class: "why" }, "Why it matters: " + x.why))))]],
    g.calculations?.length && ["sums", "Calculations", "Calculations to check", g.calculations.map(c =>
      h("div", { class: "receipt" }, h("h3", {}, c.title), c.formula && h("p", { class: "formula" }, c.formula),
        c.rows && h("dl", {}, c.rows.map(r => h("div", {}, h("dt", {}, r.label), h("dd", {}, r.value)))),
        c.result && h("p", { class: "total" }, c.result)))],
    g.redFlags?.length && ["flags", "Red flags", "Red flags", [h("ul", { class: "redflags" }, g.redFlags.map(f =>
      h("li", {}, h("strong", {}, icon("alert", 18), h("span", {}, f.sign)), f.why && h("p", {}, f.why), f.ask && h("p", { class: "ask" }, "Ask: " + f.ask))))]],
    g.questions?.length && ["ask", "Ask", "Questions to ask", [h("ul", { class: "ticks" }, g.questions.map(q => h("li", {}, icon("check", 18), h("span", {}, q))))]]
  ].filter(Boolean).map(([key, label, title, kids]) => Object.assign(block(key, title, ...kids), { label }));

  const jump = jumpBar(sections);
  page(g.title,
    h("div", { class: "topbar" }, h("a", { class: "back", href: "#/b" }, icon("back", 18), "Benefit guides"),
      h("button", { class: "ghost", type: "button", title: "Share this page", onclick: () => share(g) }, icon("share", 18), "Share")),
    h("header", { class: "page-head" }, h("h1", {}, g.title), h("p", { class: "lede" }, g.short),
      h("p", { class: "meta" }, "Last checked " + fmtDate(g.lastVerified))),
    h("div", { class: "jump-wrap" }, jump, h("div", { class: "progress", "aria-hidden": "true" })),
    sections);
  spy(jump, sections);
}

function viewBrowse(categoryId, filter) {
  const c = salaryCategory().id === categoryId ? salaryCategory() : null;
  if (!c) return viewMissing();
  renderTabs("browse");
  const all = groups();
  const shown = all.some(g => g.id === filter) ? all.filter(g => g.id === filter) : all;
  const pill = (id, label) => h("a", { class: "chip", href: browseHref() + (id ? "/" + id : ""), "aria-current": (shown.length === 1 && all.length > 1 ? shown[0].id : "") === id ? "true" : null }, label);
  page(c.title,
    h("header", { class: "page-head" }, h("h1", {}, "Salary components"), h("p", { class: "lede" }, c.blurb)),
    h("nav", { class: "chips filter", "aria-label": "Filter by need" }, pill("", "All"), all.map(g => pill(g.id, g.title))),
    shown.map(g => h("section", {}, sectionHead(g.title), topicRows(g.topics)))
  );
  const on = app.querySelector('.filter [aria-current]');
  if (on) on.parentElement.scrollLeft = on.offsetLeft - 20;
}

function block(id, title, ...kids) {
  return h("section", { class: "block", id: "s-" + id, "aria-labelledby": "h-" + id }, h("h2", { id: "h-" + id }, title), ...kids);
}

function viewTopic(id) {
  const t = DATA.topics[id];
  if (!t) return viewMissing();
  renderTabs("browse");

  const group = groupOf(id);
  const order = groups().flatMap(g => g.topics);
  const i = order.indexOf(id);
  const u = t.latestUpdate, ex = t.example;

  const sections = [
    block("overview", "What is it?",
      h("p", { class: "lead-para" }, t.whatIsIt),
      h("h3", {}, "How does it save tax?"), h("p", {}, t.benefit),
      h("h3", {}, "Who can claim?"), h("ul", { class: "ticks" }, t.whoCanClaim.map(x => h("li", {}, icon("check", 18), h("span", {}, x))))),

    block("calculate", t.calcHeading || "How the exempt amount is worked out",
      h("p", {}, t.howCalculated.intro),
      h("ol", { class: "steps" }, t.howCalculated.steps.map(s => h("li", {}, s))),
      t.table && [h("h3", {}, t.table.heading), dataTable(t.table.columns, t.table.rows, t.table.heading)],
      t.metroCities && [h("h3", {}, "Cities with the 50% limit"),
        h("div", { class: "tags" }, t.metroCities.fifty.map(c => h("span", {}, c))),
        h("p", { class: "muted" }, t.metroCities.note)]),

    ex && block("example", "Worked example",
      h("div", { class: "receipt" },
        h("p", {}, ex.scenario),
        h("dl", {}, ex.rows.map(r => h("div", {}, h("dt", {}, r.label), h("dd", {}, r.value)))),
        h("p", { class: "total" }, ex.result),
        h("p", { class: "muted" }, ex.compare))),

    t.admin && block("work", "How it is administered",
      h("p", { class: "muted" }, "Typical practice. It varies by employer, so check your company policy."),
      h("h3", {}, t.admin.cycleHeading),
      h("ol", { class: "timeline" }, t.admin.cycle.map(([step, what]) => h("li", {}, h("strong", {}, step), h("span", {}, what)))),
      h("h3", {}, "Situations to check in your company policy"),
      h("dl", { class: "pairs" }, t.admin.situations.map(([s, what]) => h("div", {}, h("dt", {}, s), h("dd", {}, what))))),

    block("rules", "Rules and fine print",
      h("div", { class: "clauses" }, t.clauses.map(c => h("details", {}, h("summary", {}, h("span", {}, c.title), icon("chevron", 18)), h("p", {}, c.text)))),
      h("h3", {}, "Watch out"),
      h("ul", { class: "cautions" }, t.watchOut.map(x => h("li", {}, icon("alert", 18), h("span", {}, x)))),
      h("h3", {}, "Documents to keep"),
      h("ul", { class: "ticks" }, t.documents.map(x => h("li", {}, icon("check", 18), h("span", {}, x)))))
  ].filter(Boolean);

  const labels = { overview: "Overview", calculate: "Calculate", example: "Example", work: "At work", rules: "Rules" };
  for (const sec of sections) sec.label = labels[sec.id.slice(2)];
  const jump = jumpBar(sections);

  const pager = (otherId, dir) => otherId && h("a", { class: "pager-" + dir, href: "#/t/" + otherId },
    h("span", {}, dir === "prev" ? "Previous" : "Next"), h("strong", {}, name(DATA.topics[otherId])));

  page(t.title,
    h("div", { class: "topbar" },
      h("a", { class: "back", href: browseHref() + "/" + group.id }, icon("back", 18), group.title),
      h("button", { class: "ghost", type: "button", title: "Share this page", onclick: () => share(t) }, icon("share", 18), "Share")),
    h("header", { class: "page-head" },
      h("h1", {}, t.title),
      h("p", { class: "lede" }, t.short),
      h("p", { class: "meta" }, "Last checked " + fmtDate(t.lastVerified), h("span", { "aria-hidden": "true" }, " · "), "Last changed " + fmtDate(t.lastChanged))),

    u && h("aside", { class: "callout", "aria-label": "Latest update" },
      h("p", { class: "eyebrow" }, "Latest update · from " + fmtDate(u.effectiveDate)),
      h("p", { class: "headline" }, u.headline),
      u.status && h("p", { class: "flag" }, icon("alert", 16), u.status),
      u.details.length && h("details", {}, h("summary", {}, h("span", {}, "What changed"), icon("chevron", 16)), h("ul", {}, u.details.map(d => h("li", {}, d))))),

    h("div", { class: "jump-wrap" }, jump, h("div", { class: "progress", "aria-hidden": "true" })),
    sections,

    h("details", { class: "history" }, h("summary", {}, h("span", {}, "Page history"), icon("chevron", 18)),
      h("ul", {}, t.changelog.map(c => h("li", {}, h("time", { datetime: c.date }, fmtDate(c.date)), c.note)))),

    h("nav", { class: "pager", "aria-label": "More components" }, pager(order[i - 1], "prev"), pager(order[i + 1], "next"))
  );
  spy(jump, sections);
}

function jumpBar(sections) {
  return h("nav", { class: "jump", "aria-label": "On this page" }, sections.map(sec => h("button", { type: "button", "data-target": sec.id, onclick: () => {
    sec.scrollIntoView();
    const heading = sec.querySelector("h2");
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  } }, sec.label)));
}

// Highlights the section currently being read.
function spy(jump, sections) {
  let frame = 0, active;
  const update = () => {
    frame = 0;
    const line = jump.getBoundingClientRect().bottom + 24;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let current = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s;
    if (atEnd) current = sections[sections.length - 1];
    const first = sections[0].offsetTop, last = document.documentElement.scrollHeight - window.innerHeight;
    jump.parentElement.style.setProperty("--read", Math.min(1, Math.max(0, (window.scrollY - first) / Math.max(1, last - first))).toFixed(3));
    if (current === active) return;
    active = current;
    for (const b of jump.children) {
      const on = b.dataset.target === current.id;
      b.toggleAttribute("aria-current", on);
      if (on) jump.scrollTo({ left: b.offsetLeft - (jump.clientWidth - b.offsetWidth) / 2 });
    }
  };
  const onScroll = () => { frame ||= requestAnimationFrame(update); };
  window.addEventListener("scroll", onScroll, { passive: true });
  stopSpy = () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  update();
}

async function share(t) {
  const data = { title: t.title, text: t.short, url: location.href };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(data.url); toast("Link copied"); }
  } catch (e) {
    if (e.name !== "AbortError") toast("Could not share. Copy the address from your browser.");
  }
}

function viewUpdates() {
  renderTabs("updates");
  const rules = byEffectiveDate();
  const history = [...allTopics(), ...allGuides()].flatMap(t => t.changelog.map(c => ({ ...c, topic: t }))).sort((a, b) => b.date.localeCompare(a.date));
  const years = [...new Set(rules.map(t => t.latestUpdate.effectiveDate.slice(0, 4)))];
  page("Updates",
    h("header", { class: "page-head" }, h("h1", {}, "Updates"), h("p", { class: "lede" }, "The latest rule change on each benefit, by the date it took effect.")),
    years.map(year => h("section", {}, sectionHead(year), ruleList(rules.filter(t => t.latestUpdate.effectiveDate.startsWith(year))))),
    h("details", { class: "history" }, h("summary", {}, h("span", {}, "Changes to this guide"), icon("chevron", 18)),
      h("ul", {}, history.map(c => h("li", {}, h("time", { datetime: c.date }, fmtDate(c.date)),
        h("a", { href: hrefFor(c.topic) }, name(c.topic)), " " + c.note))))
  );
}

function viewMissing() {
  renderTabs(null);
  page("Page not found",
    h("div", { class: "state" }, icon("search", 32), h("h1", {}, "We couldn't find that page"),
      h("p", {}, "The link may be old or mistyped."), h("a", { class: "button", href: browseHref() }, "See salary components")));
}

/* ---------- search ---------- */

let index = null;
function buildIndex() {
  return [...allTopics(), ...allGuides()].map(t => {
    const passages = [t.short, t.whatIsIt, t.benefit, t.overview, ...(t.whoCanClaim || []), ...(t.howCalculated?.steps || []),
      ...(t.admin?.situations || []).map(p => p.join(": ")), ...(t.clauses || []).map(c => c.title + ": " + c.text),
      ...(t.terms || []).map(x => x.term + ": " + x.meaning), ...(t.redFlags || []).map(f => f.sign + ". " + (f.why || "")), ...(t.questions || []),
      t.latestUpdate?.headline, ...(t.watchOut || [])].filter(Boolean);
    return { t, title: (t.title + " " + name(t)).toLowerCase(), passages };
  });
}

// Everyday words people type, mapped to the wording used on the pages.
const SYNONYMS = {
  resign: ["resignation", "leaving", "you leave", "exit"], quit: ["resign", "leaving", "you leave", "exit"],
  phone: ["mobile"], wifi: ["internet", "broadband"], food: ["meal"], lunch: ["meal"],
  petrol: ["fuel"], diesel: ["fuel"], school: ["education"], holiday: ["travel"], pf: ["provident fund"]
};

// Every typed word must appear (matched from the start of a word); title matches rank first.
function search(query) {
  index ||= buildIndex();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const escape = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Titles match on the start of a word. In body text, short words must be whole ("car" is not "carry").
  const matcher = whole => w => new RegExp("(^|[^a-z0-9₹])(" + [w, ...(SYNONYMS[w] || [])].map(escape).join("|") + ")" + (whole && w.length <= 3 ? "s?(?![a-z0-9])" : ""), "i");
  const titleTests = words.map(matcher(false));
  const tests = words.map(matcher(true));
  return index.map(entry => {
    const body = entry.passages.join(" ");
    if (!words.every((_, i) => titleTests[i].test(entry.title) || tests[i].test(body))) return null;
    const inTitle = titleTests.filter(re => re.test(entry.title)).length;
    const snippet = inTitle === words.length ? entry.t.short : entry.passages.find(p => tests.some(re => re.test(p))) || entry.t.short;
    const mentions = entry.passages.filter(p => tests.some(re => re.test(p))).length;
    return { t: entry.t, snippet, score: inTitle * 100 + tests.filter(re => re.test(entry.t.short)).length * 10 + mentions };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
}

function openSearch() {
  if (searchEl.open || !DATA) return;
  const input = h("input", { type: "search", placeholder: "Search", "aria-label": "Search", autocomplete: "off", enterkeyhint: "search" });
  const results = h("div", { class: "results" });
  const status = h("p", { class: "sr", role: "status" });
  let links = [], at = 0;

  const mark = () => links.forEach((a, n) => { a.classList.toggle("at", n === at); if (n === at) a.scrollIntoView({ block: "nearest" }); });
  const show = () => {
    const query = input.value.trim();
    const found = query ? search(query) : [...allTopics(), ...allGuides()].map(t => ({ t, snippet: t.short }));
    status.textContent = query ? found.length + (found.length === 1 ? " result" : " results") : "";
    links = found.map(r => h("a", { href: hrefFor(r.t), onclick: () => searchEl.close() }, h("strong", {}, r.t.title + (allGuides().includes(r.t) ? " · guide" : "")), h("span", {}, r.snippet)));
    results.replaceChildren(...(links.length ? links : [h("div", { class: "state" }, h("p", {}, "Nothing matches “" + query + "”."), h("p", { class: "muted" }, "Try a shorter word, such as “car”, “loan” or “exit”."))]));
    at = 0;
    mark();
    if (!query) results.scrollTop = 0;
  };

  input.addEventListener("input", show);
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (links.length) { at = (at + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length; mark(); }
    } else if (e.key === "Enter" && links[at]) { e.preventDefault(); links[at].click(); }
  });

  searchEl.replaceChildren(
    h("div", { class: "search-bar" }, icon("search"), input,
      h("button", { class: "icon-btn", type: "button", "aria-label": "Close search", onclick: () => searchEl.close() }, icon("close"))),
    status, results);
  searchEl.showModal();
  show();
  input.focus();
}

searchEl.addEventListener("click", e => { if (e.target === searchEl) searchEl.close(); });
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if ((e.key === "/" && !typing) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); }
});
document.getElementById("skip").addEventListener("click", e => { e.preventDefault(); app.focus(); });

/* ---------- routing and loading ---------- */

function route() {
  stopSpy?.();
  stopSpy = null;
  if (searchEl.open) searchEl.close();
  const [, kind, id, extra] = location.hash.split("/");
  window.scrollTo({ top: 0, behavior: "instant" });
  if (!kind) viewHome();
  else if (kind === "c") viewBrowse(id, extra);
  else if (kind === "t" && allTopics().some(t => t.id === id)) viewTopic(id);
  else if (kind === "b") viewGuides();
  else if (kind === "g") viewGuide(id);
  else if (kind === "updates") viewUpdates();
  else viewMissing();
}

// Content comes from Supabase. The publishable key is public by design: access rules allow reading only.
const SUPABASE_URL = "https://ejqgeemsqrkwrimmpzdh.supabase.co";
const SUPABASE_KEY = "sb_publishable_ibJoEaIafevoUPPYcixAGw_35QRVgxD";

function getJson(url, options) {
  return fetch(url, options).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
}

function fromSupabase() {
  const rows = table => getJson(SUPABASE_URL + "/rest/v1/" + table + "?select=data&order=position",
    { headers: { apikey: SUPABASE_KEY }, cache: "no-cache", signal: AbortSignal.timeout(6000) });
  return Promise.all([rows("categories"), rows("topics")]).then(([categories, topics]) => {
    if (!categories.length || !topics.length) throw new Error("no content in database");
    return { categories: categories.map(r => r.data), topics: Object.fromEntries(topics.map(r => [r.data.id, r.data])) };
  });
}

function viewError(error) {
  console.error("Content could not be loaded:", error);
  page("Could not load",
    h("div", { class: "state", role: "alert" }, icon("alert", 32), h("h1", {}, "We couldn't load the guide"),
      h("p", {}, "Check your connection and try again."), h("button", { class: "button", type: "button", onclick: () => location.reload() }, "Try again")));
}

// If the database is unreachable (free projects can pause), use the copy shipped with the site.
renderActions();
// On this computer, show the local file so unpublished content can be previewed.
(location.hostname === "localhost" ? getJson("content/topics.json", { cache: "no-cache" }) : fromSupabase())
  .catch(e => {
    console.warn("Supabase unavailable, using the bundled copy:", e.message);
    return getJson("content/topics.json", { cache: "no-cache" });
  })
  .then(d => { DATA = d; window.addEventListener("hashchange", route); route(); })
  .catch(viewError);
