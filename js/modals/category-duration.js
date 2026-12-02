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
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:720px; max-width:95vw; padding:22px; max-height:88vh; display:flex; flex-direction:column;">
      <div class="modal-title modal-title-tight">إدارة التصنيفات</div>
      <div style="color:var(--muted); font-size:12px; margin-bottom:16px;">فعّل "تصنيف اختبار" لأي تصنيف فيه اختبارات عايز تسجل عليه درجات وأخطاء (زي كويز أو واجب) — تلقائيًا هيظهر في "قسم الاختبارات". و"يحسب في التقدم الكلي" لو عايز تستبعد تصنيف معين (زي المراجعات) من حاسبة التقدم فوق مع فضل الملفات موجودة عادي. و\"ليه مدة\" بتخلي ملفات التصنيف ده ليها وقت (ساعات ودقائق) تحدده لكل ملف، ويتجمع في رسالة \"الناقص عليك\".</div>
      ${
        state.categories.length
          ? `<div style="overflow-y:auto; flex:1; min-height:0; display:flex; flex-direction:column; gap:8px; margin:-4px -4px 18px; padding:4px;">
        ${state.categories
          .map(
            (c) => `
          <div class="manage-row">
            <span class="color-dot" style="background:${c.color};"></span>
            <span class="manage-row-name" title="${esc(c.name)}">${esc(c.name)}</span>
            <div class="row-8 grow">
              <div class="cat-pill" data-selected="${categoryIsTest(c)}" style="font-size:11px; padding:5px 9px; flex:1; white-space:nowrap;" onclick="toggleCategoryIsTest('${c.id}')">
                <i data-lucide="graduation-cap" class="ico-11" style="vertical-align:-2px;"></i> تصنيف اختبار
              </div>
              <div class="cat-pill" data-selected="${c.countsInOverall !== false}" style="font-size:11px; padding:5px 9px; flex:1; white-space:nowrap;" onclick="toggleCategoryCountsInOverall('${c.id}')">
                <i data-lucide="pie-chart" class="ico-11" style="vertical-align:-2px;"></i> يحسب في التقدم الكلي
              </div>
              <div class="cat-pill" data-selected="${categoryHasDuration(c)}" title="الملفات في التصنيف ده ليها مدة (ساعات ودقائق)" style="font-size:11px; padding:5px 9px; flex:1; white-space:nowrap;" onclick="toggleCategoryHasDuration('${c.id}')">
                <i data-lucide="clock" class="ico-11" style="vertical-align:-2px;"></i> ليه مدة
              </div>
            </div>
            <button onclick="openCategoryEdit('${c.id}')" title="تعديل الاسم واللون" class="icon-btn">
              <i data-lucide="pencil" class="ico-14"></i>
            </button>
            <button onclick="deleteCategory('${c.id}')" title="حذف" class="icon-btn danger">
              <i data-lucide="trash-2" class="ico-14"></i>
            </button>
          </div>`,
          )
          .join("")}
      </div>`
          : `<div class="empty-state compact" style="margin-bottom:18px;">لسه معملتش أي تصنيف</div>`
      }
      <div style="flex-shrink:0;">
        <label class="field-label">تصنيف جديد</label>
        <div style="display:flex; gap:8px; margin-bottom:16px;">
          <input id="new-cat-name" class="field-input" placeholder="مثال: كويز، مذاكرة، ملخص..." style="flex:1;">
          <input id="new-cat-color" type="color" value="#5AA9E6" class="color-input">
        </div>
        <div class="modal-actions">
          <button class="btn-ghost" onclick="closeModal()">تم</button>
          <button class="btn-primary" onclick="addCategory()">إضافة</button>
        </div>
      </div>
    </div>
  </div>`;
}
