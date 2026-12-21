// HOVER summarized Interior response. Never derive lengths from area or drawing scale.
const hoverFields = [
  ["floor_area", "Floor area", "sq ft"],
  ["floor_edges", "Floor edges", "ft"],
  ["ceiling_edges", "Ceiling edges", "ft"],
  ["min_ceiling_height", "Min ceiling height", "ft"],
  ["max_ceiling_height", "Max ceiling height", "ft"],
  [
    "combined_walls_doors_windows_openings_area",
    "Gross wall area incl. openings",
    "sq ft",
  ],
  ["doors.area", "Doors", "sq ft"],
  ["windows.area", "Windows", "sq ft"],
];
function hoverJSON(text) {
  const data = JSON.parse(text);
  if (
    !Array.isArray(data?.rooms) ||
    !data.rooms.length ||
    data.rooms.length > 250
  )
    throw Error("Expected a HOVER interior export with 1–250 rooms.");
  return data.rooms.map((r, i) => {
    if (typeof r?.name !== "string" || !r.name.trim())
      throw Error("Missing room name in section " + (i + 1));
    const values = {};
    for (const [key] of hoverFields) {
      const n = key.split(".").reduce((v, k) => v?.[k], r);
      if (n == null) continue;
      if (!Number.isFinite(n) || n < 0)
        throw Error("Invalid " + key + " in " + r.name);
      values[key] = Number(n.toFixed(2));
    }
    if (!Object.keys(values).length)
      throw Error("No recognized HOVER measurements for " + r.name);
    return { name: r.name.trim(), page: i, values };
  });
}
function hoverText(row) {
  return hoverFields
    .filter(([key]) => row.values[key] != null)
    .map(([key, label, unit]) => label + " " + row.values[key] + " " + unit)
    .join(" · ");
}
function hoverCandidates(pages) {
  const rows = [];
  for (const [page, text] of pages.entries()) {
    let current;
    for (const line of text
      .split(/\r?\n/)
      .map((t) => t.trim().replace(/\s+/g, " "))) {
      const name = line.match(
        /^(?:room(?: name)?\s*[:–-]\s*(.{1,85})|((?:(?:main|primary|guest|master|front|rear|formal) )?(?:kitchen|bedroom|bathroom|living room|family room|dining room|hallway|hall|office|laundry|garage|closet|pantry|foyer|basement|den|utility room|entry)(?: \d+)?))$/i,
      );
      if (name) {
        current = { name: name[1] || name[2], page, values: {} };
        rows.push(current);
        continue;
      }
      if (
        /^(summary|totals?|property summary|floor plan|level summary)\b/i.test(
          line,
        )
      ) {
        current = null;
        continue;
      }
      if (!current) continue;
      const match = line.match(
        /^(floor area|floor edges?|ceiling edges?|(?:min(?:imum)?|max(?:imum)?) ceiling height)\s*[:–-]?\s*(\d+(?:\.\d+)?)\s*(sq\.?\s*ft\.?|sf|ft[²2]|ft\.?|lf|feet|'|′)(?:\s*(\d+(?:\.\d+)?)\s*(?:"|″|in))?$/i,
      );
      if (!match) continue;
      const label = norm(match[1])
        .replace("minimum", "min")
        .replace("maximum", "max")
        .replace(/edge$/, "edges");
      const key = label.replaceAll(" ", "_");
      const area = key === "floor_area";
      if (
        area !== /^(sq|sf|ft[²2])/i.test(match[3]) ||
        (area && match[4]) ||
        Number(match[4]) >= 12
      )
        continue;
      if (key in current.values) {
        current.values[key] = null;
        continue;
      }
      current.values[key] = Number(
        (Number(match[2]) + Number(match[4] || 0) / 12).toFixed(2),
      );
    }
  }
  return rows.slice(0, 250);
}
function sourceLabel(d, row) {
  return d.name + " · " + (d.pdf ? "p. " : "section ") + (row.page + 1);
}
function hoverRows() {
  return c.docs.flatMap((d) =>
    (d.hover?.confirmed || []).map((row) => ({
      ...row,
      source: sourceLabel(d, row),
    })),
  );
}
function roomFacts(name) {
  return hoverRows()
    .filter((r) => norm(r.name) === norm(name))
    .map((r) => hoverText(r) + " — " + r.source)
    .join(". ");
}
function hoverAnswer(q) {
  const entries = hoverRows();
  const room =
    entries
      .map((r) => r.name)
      .sort((a, b) => b.length - a.length)
      .find((n) => norm(q).includes(norm(n))) || c.room;
  const facts = roomFacts(room);
  return facts
    ? room + ": " + facts
    : hoverSource() + " No reviewed measurements for " + room + ".";
}
function hoverReport() {
  return (
    join(
      hoverRows().map(
        (r) =>
          "<article><strong>" +
          esc(r.name) +
          "</strong><br>" +
          esc(hoverText(r)) +
          "<br><small>" +
          esc(r.source) +
          " · Inspector reviewed</small></article>",
      ),
    ) +
    join(
      c.docs.flatMap((d) =>
        (d.hover?.plans || []).map(
          (plan) =>
            "<article><strong>Floor plan · " +
            esc(sourceLabel(d, plan)) +
            '</strong><img src="' +
            plan.image +
            '" alt="Selected floor plan"></article>',
        ),
      ),
    )
  );
}
async function renderHover(file, index) {
  const lib = await import("/pdf.js");
  lib.GlobalWorkerOptions.workerSrc = "/worker.js";
  const doc = await lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  try {
    const page = await doc.getPage(index + 1),
      base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 2000 / Math.max(base.width, base.height),
    });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport })
      .promise;
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally {
    await doc.destroy();
  }
}
function hoverRowForm(r, checked, d) {
  return (
    '<fieldset><label><input class="include" type="checkbox" ' +
    (checked ? "checked" : "") +
    '>Include in plan and report</label><label>Room name<input class="roomName" maxlength="120" value="' +
    esc(r.name) +
    '"></label><label>Source ' +
    (d.pdf ? "page" : "section") +
    '<input class="sourcePage" type="number" min="1" max="' +
    d.pages.length +
    '" value="' +
    (r.page + 1) +
    '"></label><div class="measureGrid">' +
    join(
      hoverFields.map(
        ([key, label, unit]) =>
          "<label>" +
          label +
          " (" +
          unit +
          ')<input type="number" min="0" step="any" data-key="' +
          key +
          '" value="' +
          (r.values[key] ?? "") +
          '"></label>',
      ),
    ) +
    "</div><details><summary>Extracted source text</summary>" +
    esc(d.pages[r.page] || "Image only") +
    "</details></fieldset>"
  );
}
function reviewHover(i) {
  const d = c.docs[i],
    h = d.hover;
  const list = [
    ...(h.confirmed || []),
    ...h.candidates.filter(
      (r, index) => !h.confirmed?.some((x) => x.candidate === index),
    ),
  ];
  const suggested =
    h.plans?.map((p) => p.page) ??
    d.pages
      .flatMap((t, j) => (/\bfloor\s*plan\b/i.test(t) ? [j] : []))
      .slice(0, 5);
  popup(
    "Review HOVER import",
    "<p>" +
      esc(d.name) +
      " · " +
      esc(c.address) +
      "<br>Check each value and source page. Rename repeated rooms by floor. Matching names reuse existing inspection areas.</p>" +
      (h.file
        ? '<label>Preview PDF page<select id="pageSelect">' +
          join(
            d.pages.map(
              (_, j) =>
                '<option value="' + j + '">Page ' + (j + 1) + "</option>",
            ),
          ) +
          '</select></label><div id="pageImage"></div>'
        : "") +
      '<form id="review">' +
      (h.file
        ? '<label>Floor plan pages to keep, separated by commas<input id="planPages" placeholder="e.g. 2, 4" value="' +
          suggested.map((j) => j + 1).join(", ") +
          '"></label><p>Verify suggested pages. Leave blank for none. Up to 10 pages.</p>'
        : "") +
      "<strong>Room measurements</strong><p>" +
      (list.length
        ? "Check the rooms to include. Editing a field selects that room."
        : "No labeled rooms recognized. Add values from the source manually.") +
      '</p><div id="roomFields">' +
      join(list.map((r) => hoverRowForm(r, h.confirmed?.includes(r), d))) +
      '</div><button type="button" id="newRoom">Add room manually</button><p role="alert" id="reviewMsg"></p><button class="green" id="confirmImport">Save reviewed import</button></form>' +
      button("Source document", "viewDoc(" + i + ")"),
  );
  const form = el("review"),
    msg = el("reviewMsg");
  form.addEventListener("input", (e) => {
    const field = e.target.closest("fieldset");
    if (!field) return;
    if (!e.target.matches(".include"))
      field.querySelector(".include").checked = true;
    if (e.target.matches(".sourcePage")) {
      const page = Number(e.target.value) - 1;
      field.querySelector("details").innerHTML =
        "<summary>Extracted source text</summary>" +
        esc(d.pages[page] || "No text available");
    }
  });
  const pageIndex = () => Number(el("pageSelect")?.value || 0);
  if (h.file) {
    const target = el("pageImage");
    el("pageSelect").value = String(suggested[0] ?? 0);
    el("pageSelect").onchange = async () => {
      const n = pageIndex();
      target.textContent = "Loading page…";
      try {
        const img = await renderHover(h.file, n);
        if (pageIndex() === n)
          target.innerHTML =
            '<img alt="PDF page ' + (n + 1) + '" src="' + img + '">';
      } catch {
        target.textContent =
          "Unable to display this page. Verify in the original PDF.";
      }
    };
    el("pageSelect").onchange();
  }
  el("newRoom").onclick = () => {
    el("roomFields").insertAdjacentHTML(
      "beforeend",
      hoverRowForm({ name: "", page: pageIndex(), values: {} }, true, d),
    );
    el("roomFields").lastElementChild.querySelector(".roomName").focus();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const confirmed = [];
    for (const [index, field] of form.querySelectorAll("fieldset").entries()) {
      if (!field.querySelector(".include").checked) continue;
      const name = field.querySelector(".roomName").value.trim(),
        page = Number(field.querySelector(".sourcePage").value) - 1,
        values = {};
      for (const input of field.querySelectorAll("[data-key]"))
        if (input.value !== "") values[input.dataset.key] = Number(input.value);
      if (
        !name ||
        page < 0 ||
        !Object.keys(values).length ||
        values.min_ceiling_height > values.max_ceiling_height
      )
        return (msg.textContent =
          "Check room name, page, ceiling heights and at least one measurement for each selected room.");
      if (
        confirmed.some((x) => norm(x.name) === norm(name)) ||
        c.docs.some(
          (doc) =>
            doc !== d &&
            doc.hover?.confirmed?.some((row) => norm(row.name) === norm(name)),
        )
      )
        return (msg.textContent =
          "Duplicate room. Add a floor or another identifier to " + name + ".");
      const candidate =
        list[index]?.candidate ?? h.candidates.indexOf(list[index]);
      confirmed.push({ name, page, values, candidate });
    }
    const indices = [
      ...new Set(
        (el("planPages")?.value || "")
          .split(",")
          .filter((s) => s.trim())
          .map((s) => Number(s) - 1),
      ),
    ];
    if (
      indices.length > 10 ||
      indices.some((n) => !Number.isInteger(n) || n < 0 || n >= d.pages.length)
    )
      return (msg.textContent = "Choose up to 10 valid PDF page numbers.");
    if (!confirmed.length && !indices.length)
      return (msg.textContent = "Select a room or a floor plan page.");
    const submit = el("confirmImport");
    submit.disabled = true;
    msg.textContent = "Preparing import…";
    try {
      const plans = [];
      for (const page of indices)
        plans.push({ page, image: await renderHover(h.file, page) });
      if (!modal.open || !form.isConnected) return;
      h.confirmed = confirmed;
      h.plans = plans;
      for (const row of confirmed)
        if (!c.rooms.some((n) => norm(n) === norm(row.name)))
          c.rooms.push(row.name);
      save();
      toolbar();
      plan();
    } catch {
      submit.disabled = false;
      msg.textContent =
        "Unable to render the selected floor plan. Check the source PDF.";
    }
  };
}
async function sampleHover() {
  const claim = c;
  try {
    const res = await fetch("/hover-sample.json"),
      data = await res.json();
    if (c !== claim || !modal.open) return;
    const f = modal.querySelector("form");
    if (!f?.elements.text) return;
    f.elements.type.value = "HOVER report";
    f.elements.namedItem("name").value = "HOVER · Official sample";
    f.elements.text.value = JSON.stringify(data);
    el("docfile").value = "";
    f.requestSubmit();
  } catch {
    toast("Sample unavailable");
  }
}
