/* ---------- SPOILER BLOCK: category auto-pick from the title (skip reading this if you want to solve it yourself) ---------- */
let categoryManuallyPicked = false;
let autoPickBase = null; // the category that was selected before an auto-pick, so it can be restored
function pickCategoryManual(c) {
  categoryManuallyPicked = true;
  pickCategory(c);
}
function titleWords(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w));
}
function matchCategoryFromTitle(title) {
  const words = titleWords(title);
  let best = null;
  state.categories.forEach((c) => {
    const cw = titleWords(c.name);
    if (!cw.length) return;
    for (let i = 0; i + cw.length <= words.length; i++) {
      if (cw.every((w, j) => words[i + j] === w)) {
        if (!best || i < best.pos || (i === best.pos && cw.length > best.len)) best = { name: c.name, pos: i, len: cw.length };
        break;
      }
    }
  });
  return best ? best.name : null;
}
function autoPickCategory(title) {
  const m = state.modal;
  if (!m || m.type !== "file" || m.fileId || categoryManuallyPicked) return;
  const name = matchCategoryFromTitle(title);
  if (name) {
    if (autoPickBase === null) autoPickBase = pickedCategory;
    if (name !== pickedCategory) pickCategory(name);
  } else if (autoPickBase !== null) {
    if (autoPickBase !== pickedCategory) pickCategory(autoPickBase);
    autoPickBase = null;
  }
}
/* ---------- end spoiler block ---------- */

/* ----- duration picker: two scroll lists (hours / minutes) in the app's own pill style ----- */
let pickedDurH = 0;
let pickedDurM = 0;
function durationPickerHTML() {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const mins = Array.from({ length: 60 }, (_, i) => i);
  const opt = (kind, v, label, sel) =>
    `<div class="dur-opt" data-kind="${kind}" data-val="${v}" data-selected="${sel}" onclick="pickDuration('${kind}',${v})">${label}</div>`;
  return `
    <div class="dur-picker">
      <div class="dur-col">
        <div class="dur-col-label">ساعات</div>
        <div class="dur-list" id="dur-list-h">${hours.map((v) => opt("h", v, v, v === pickedDurH)).join("")}</div>
      </div>
      <div class="dur-sep">:</div>
      <div class="dur-col">
        <div class="dur-col-label">دقائق</div>
        <div class="dur-list" id="dur-list-m">${mins.map((v) => opt("m", v, String(v).padStart(2, "0"), v === pickedDurM)).join("")}</div>
      </div>
    </div>
    <div class="row-between" style="margin-top:8px;">
      <span id="dur-summary" class="t-muted">${durationSummaryText()}</span>
      <span class="t-faint-sm" style="cursor:pointer;" onclick="pickDuration('clear')">مسح</span>
    </div>`;
}
function durationSummaryText() {
  const total = pickedDurH * 60 + pickedDurM;
  return total ? `المدة: ${formatDurationLong(total)}` : "لسه ما اخترتش مدة";
}
function pickDuration(kind, v) {
  if (kind === "clear") {
    pickedDurH = 0;
    pickedDurM = 0;
  } else if (kind === "h") pickedDurH = v;
  else pickedDurM = v;
  document.querySelectorAll(".dur-opt").forEach((el) => {
    const k = el.getAttribute("data-kind");
    const val = Number(el.getAttribute("data-val"));
    el.setAttribute("data-selected", String(k === "h" ? val === pickedDurH : val === pickedDurM));
  });
  const s = document.getElementById("dur-summary");
  if (s) s.textContent = durationSummaryText();
  if (kind === "clear") scrollDurationSelection();
}
// bring the currently selected hour/minute into view inside each list (needs the block to be visible)
function scrollDurationSelection() {
  ["h", "m"].forEach((k) => {
    const list = document.getElementById(`dur-list-${k}`);
    const sel = list && list.querySelector('.dur-opt[data-selected="true"]');
    if (list && sel) list.scrollTop = sel.offsetTop - list.clientHeight / 2 + sel.clientHeight / 2;
  });
}
function renderCategoriesModal() {
  const options = [
    { fn: "toggleCategoryIsTest", label: "تصنيف اختبار", hint: "درجات وأخطاء، ويظهر في قسم الاختبارات", on: (c) => categoryIsTest(c) },
    { fn: "toggleCategoryCountsInOverall", label: "يُحتسب في التقدم الكلي", hint: "يدخل في حاسبة التقدم في الرئيسية", on: (c) => c.countsInOverall !== false },
    { fn: "toggleCategoryHasDuration", label: "له مدة", hint: "ساعات ودقائق لكل ملف في التصنيف", on: (c) => categoryHasDuration(c) },
  ];
  const summary = (c) => {
    const parts = [];
    if (categoryIsTest(c)) parts.push("اختبار");
    if (c.countsInOverall !== false) parts.push("في التقدم");
    if (categoryHasDuration(c)) parts.push("له مدة");
    return parts.length ? parts.join(" · ") : "بدون خيارات مفعّلة";
  };
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card cat-modal">
      <div class="modal-title">إدارة التصنيفات</div>
      ${
        state.categories.length
          ? `<div class="cat-list">
        ${state.categories
          .map((c) => {
            const open = !!catExpanded[c.id];
            return `
        <div class="cat-item">
          <div class="cat-item-main">
            <button type="button" class="cat-item-name" aria-expanded="${open}" onclick="toggleCatExpand('${c.id}')">
              <span class="color-dot" style="background:${c.color};"></span>
              <span class="cat-item-text">
                <span class="cat-name-text">${esc(c.name)}</span>
                <span class="cat-summary">${summary(c)}</span>
              </span>
              <i data-lucide="${open ? "chevron-up" : "chevron-down"}" class="cat-chevron"></i>
            </button>
            <button type="button" class="tap-btn" aria-label="خيارات ${esc(c.name)}" onclick="openCategorySheet('${c.id}')"><i data-lucide="more-vertical"></i></button>
          </div>
          ${
            open
              ? `<div class="cat-options">
            ${options
              .map(
                (o) => `<button type="button" class="opt-row" role="switch" aria-checked="${o.on(c)}" onclick="catToggle('${o.fn}','${c.id}')">
              <span class="opt-text"><span class="opt-label">${o.label}</span><span class="opt-hint">${o.hint}</span></span>
              <span class="sw"></span>
            </button>`,
              )
              .join("")}
          </div>`
              : ""
          }
        </div>`;
          })
          .join("")}
      </div>`
          : `<div class="empty-state compact" style="margin-bottom:18px;">لسه معملتش أي تصنيف</div>`
      }
      <div class="cat-add">
        <label class="field-label">تصنيف جديد</label>
        <input id="new-cat-name" class="field-input cat-add-name" placeholder="مثال: كويز، مذاكرة، ملخص..." onkeydown="if(event.key==='Enter') addCategory()">
        ${palettePickerHTML("new-cat-color", CATEGORY_PALETTE[3])}
        <div class="cat-add-actions">
          <button class="btn-primary" onclick="addCategory()">إضافة</button>
          <button class="btn-ghost" onclick="closeModal()">تم</button>
        </div>
      </div>
    </div>
  </div>`;
}
