/* ---------------- UI KIT: bottom action sheet (⋮), colour palette, password field ----------------
   Shared building blocks. Session-only UI state lives here (never saved to Firestore). */

// Curated, clearly distinguishable category colours. A category's existing colour is never changed;
// if it isn't in this list it is shown as an extra (selected) swatch.
const CATEGORY_PALETTE = ["#6D5EF0", "#35D0A0", "#F2795B", "#5AA9E6", "#F5A623", "#EC7BB0", "#EF4444", "#A3E635", "#4FD1C5", "#B98BF0"];

let actionSheet = null; // {title, items:[{icon,label,danger,fn}]}
let catExpanded = {}; // categoryId -> bool (expanded options row in إدارة التصنيفات)
let missingSectionOpen = false; // "الناقص عليك": false = short preview, true = all subjects

/* ---- action sheet ---- */
function openActionSheet(title, items) {
  actionSheet = { title, items };
  render();
}
function closeActionSheet() {
  actionSheet = null;
  render();
}
function runSheetAction(i) {
  const it = actionSheet && actionSheet.items[i];
  actionSheet = null;
  render(); // close the sheet first, so a cancelled confirm() doesn't leave it open
  if (it) it.fn();
}
function renderActionSheet() {
  if (!actionSheet) return "";
  return `
  <div class="sheet-overlay" onclick="if(event.target===this) closeActionSheet()">
    <div class="sheet" role="dialog" aria-label="${esc(actionSheet.title)}">
      <div class="sheet-grip"></div>
      <div class="sheet-title">${esc(actionSheet.title)}</div>
      ${actionSheet.items
        .map(
          (it, i) =>
            `<button type="button" class="sheet-item${it.danger ? " danger" : ""}" onclick="runSheetAction(${i})"><i data-lucide="${it.icon}"></i>${esc(it.label)}</button>`,
        )
        .join("")}
      <button type="button" class="sheet-item sheet-cancel" onclick="closeActionSheet()">إلغاء</button>
    </div>
  </div>`;
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && actionSheet) closeActionSheet();
});

/* ---- colour palette (replaces the raw colour input; the hidden input keeps the same id/value contract) ---- */
function palettePickerHTML(inputId, selected) {
  const sel = (selected || CATEGORY_PALETTE[3]).toUpperCase();
  const colors = CATEGORY_PALETTE.some((c) => c.toUpperCase() === sel) ? CATEGORY_PALETTE : [selected, ...CATEGORY_PALETTE];
  return `
  <input type="hidden" id="${inputId}" value="${esc(selected || CATEGORY_PALETTE[3])}">
  <div class="palette" role="radiogroup" aria-label="اللون">
    ${colors
      .map(
        (c) =>
          `<button type="button" class="palette-swatch" role="radio" aria-checked="${c.toUpperCase() === sel}" aria-label="لون ${c}" onclick="pickPaletteColor('${inputId}','${c}',this)"><span style="background:${c};"></span></button>`,
      )
      .join("")}
  </div>`;
}
function pickPaletteColor(inputId, color, btn) {
  const input = document.getElementById(inputId);
  if (input) input.value = color;
  btn.parentElement.querySelectorAll(".palette-swatch").forEach((b) => b.setAttribute("aria-checked", b === btn ? "true" : "false"));
}

/* ---- password field with show/hide ---- */
function passwordFieldHTML(id, autocomplete, placeholder) {
  return `
  <div class="pw-field">
    <input id="${id}" type="password" class="field-input" autocomplete="${autocomplete}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ""}>
    <button type="button" class="pw-toggle" aria-label="إظهار / إخفاء كلمة السر" onclick="togglePwField('${id}', this)"><i data-lucide="eye"></i></button>
  </div>`;
}
function togglePwField(id, btn) {
  const input = document.getElementById(id);
  if (!input) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.innerHTML = `<i data-lucide="${show ? "eye-off" : "eye"}"></i>`;
  if (window.lucide) lucide.createIcons();
}

/* ---- إدارة التصنيفات helpers ---- */
// The toggles/expanders re-render the whole app; keep the list scroll position so long lists don't jump to the top.
function catKeepScroll(fn) {
  const l = document.querySelector(".cat-list");
  const top = l ? l.scrollTop : 0;
  fn();
  const n = document.querySelector(".cat-list");
  if (n) n.scrollTop = top;
}
function toggleCatExpand(id) {
  catKeepScroll(() => {
    catExpanded[id] = !catExpanded[id];
    render();
  });
}
function catToggle(fnName, id) {
  catKeepScroll(() => window[fnName](id)); // existing handlers: toggleCategoryIsTest / CountsInOverall / HasDuration
}
function openCategorySheet(id) {
  const c = state.categories.find((x) => x.id === id);
  if (!c) return;
  openActionSheet(c.name, [
    { icon: "pencil", label: "تعديل الاسم واللون", fn: () => openCategoryEdit(id) },
    { icon: "trash-2", label: "حذف التصنيف", danger: true, fn: () => deleteCategory(id) }, // deleteCategory asks for confirmation
  ]);
}
function toggleMissingSection() {
  missingSectionOpen = !missingSectionOpen;
  render();
}

/* ---- المراجعات: filters / search / collapsed groups (session-only) ---- */
let reviewQuery = "";
let reviewSubject = ""; // subject id or "" = all
let reviewStage = ""; // "0" | "1" | "2" or "" = all
let reviewCollapsed = {}; // subjectId -> bool
function setReviewQuery(v) {
  reviewQuery = v;
  render();
  const el = document.getElementById("rev-search"); // render() rebuilt the input — put the cursor back
  if (el) {
    el.focus();
    el.setSelectionRange(v.length, v.length);
  }
}
function setReviewSubject(id) {
  reviewSubject = id;
  render();
}
function setReviewStage(st) {
  reviewStage = st;
  render();
}
function toggleReviewGroup(id) {
  reviewCollapsed[id] = !reviewCollapsed[id];
  render();
}
