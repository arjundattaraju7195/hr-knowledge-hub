// Small UI kit. Elements are built with textContent only (no innerHTML), so content can never inject markup.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false || kid === true || kid === 0) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// One icon style: 24px grid, 1.75 stroke, round caps.
const ICONS = {
  home: "M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  bell: "M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  chevron: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  share: "M12 15V4M8 7l4-4 4 4M5 12v8h14v-8",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19",
  moon: "M20 14A8 8 0 1110 4a7 7 0 0010 10z",
  auto: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7a5 5 0 010 10z",
  check: "M5 12l5 5 9-10",
  alert: "M12 4l9 16H3zM12 10v4M12 17v.5",
  travel: "M3 11l9-7 9 7M5 10v10h14V10M9 20v-6h6v6",
  retirement: "M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9",
  perks: "M4 9h16v11H4zM4 9l1-3h14l1 3M12 6v14M12 6C10 2 6 3 8 6M12 6c2-4 6-3 4 0",
  family: "M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z",
  basics: "M5 4h14v16H5zM8 8h8M8 12h2M14 12h2M8 16h2M14 16h2",
  more: "M5 12h.5M12 12h.5M19 12h.5"
};

function icon(name, size = 20) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor",
    "stroke-width": "1.75", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "icon" })) svg.setAttribute(k, v);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICONS[name] || ICONS.more);
  svg.append(path);
  return svg;
}

// A table that becomes stacked label/value blocks on narrow screens (see .table in CSS).
function dataTable(columns, rows, caption) {
  return h("table", { class: "table" },
    h("caption", { class: "sr" }, caption),
    h("thead", {}, h("tr", {}, columns.map(c => h("th", { scope: "col" }, c)))),
    h("tbody", {}, rows.map(r => h("tr", {}, r.map((cell, i) =>
      i === 0 ? h("th", { scope: "row" }, cell) : h("td", { "data-label": columns.length > 2 ? columns[i] : null }, cell))))));
}

let toastTimer;
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
