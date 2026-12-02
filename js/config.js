/* ---------------- constants ---------------- */
const DEFAULT_CATEGORIES = [
  { id: "cat-platform", name: "منصة", color: "#5AA9E6", isTest: false, countsInOverall: true },
  { id: "cat-youtube", name: "يوتيوب", color: "#EF4444", isTest: false, countsInOverall: true },
  { id: "cat-hw", name: "واجب", color: "#F2795B", isTest: true, countsInOverall: true },
];
function getCategoryColor(name) {
  const c = (state.categories || []).find((x) => x.name === name);
  return c ? c.color : "var(--accent)";
}
// isTest replaces the old separate trackMistakes/trackGrades flags — a category marked as
// "اختبار" automatically gets both grade + mistake tracking together in "قسم الاختبارات".
// Falls back to the old flags for accounts saved before this change.
function categoryIsTest(cat) {
  if (!cat) return false;
  if (cat.isTest !== undefined) return !!cat.isTest;
  return !!(cat.trackMistakes || cat.trackGrades);
}
function isTestFile(f) {
  const cat = state.categories.find((c) => c.name === f.category);
  return categoryIsTest(cat);
}

/* ---------------- durations ("ساعة" on a category) ----------------
   A category can be flagged hasDuration (clock pill in إدارة التصنيفات). Files in such a category
   get a duration, stored as file.durationMin (whole minutes; 0 / missing = not set). */
function categoryHasDuration(cat) {
  return !!(cat && cat.hasDuration);
}
// minutes a file contributes to time totals: its own duration, but only while its category still has the clock on
function fileDurationMin(f) {
  if (!f || !(f.durationMin > 0)) return 0;
  const cat = state.categories.find((c) => c.name === f.category);
  return categoryHasDuration(cat) ? f.durationMin : 0;
}
/* ---------------- actual time ("الوقت الفعلي") ----------------
   Optional setting. When on, completing a file whose category has the clock asks how long it really
   took, with the same hours/minutes picker, and stores it as file.actualMin next to the planned
   file.durationMin — the raw numbers future stats (planned vs actual, completion %) can be built on. */
function needsActualTime(f) {
  return !!(state.settings && state.settings.trackActualTime) && categoryHasDuration(state.categories.find((c) => c.name === f.category));
}
function fileActualMin(f) {
  if (!f || !f.done || !(f.actualMin > 0)) return 0;
  return categoryHasDuration(state.categories.find((c) => c.name === f.category)) ? f.actualMin : 0;
}
function toggleTrackActualTime() {
  state.settings = { ...(state.settings || {}), trackActualTime: !(state.settings && state.settings.trackActualTime) };
  saveData();
  render();
}
function renderActualTimeModal(m) {
  const subj = getSubject(m.subjectId);
  const folder = subj && getFolder(subj, m.folderId);
  const file = folder && getFile(folder, m.fileId);
  if (!file) return "";
  const prev = file.actualMin > 0 ? file.actualMin : 0; // re-completing a file starts from the time saved last time
  pickedDurH = Math.floor(prev / 60);
  pickedDurM = prev % 60;
  const planned = fileDurationMin(file);
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:400px; padding:22px;">
      <div class="modal-title modal-title-tight">الوقت الفعلي</div>
      <div class="modal-subtitle truncate">${esc(file.title)}</div>
      ${planned ? `<div class="t-muted" style="margin-bottom:12px;">المدة المتوقعة: ${formatDurationLong(planned)}</div>` : ""}
      <label class="field-label">خدت قد إيه فعليًا؟</label>
      ${durationPickerHTML()}
      <div class="modal-actions" style="margin-top:18px; flex-wrap:wrap;">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-ghost" onclick="confirmActualTime(true)">إكمال من غير وقت</button>
        <button class="btn-primary" onclick="confirmActualTime(false)">تأكيد وإكمال</button>
      </div>
    </div>
  </div>`;
}
function confirmActualTime(skip) {
  const m = state.modal;
  if (!m || m.type !== "actual-time") return;
  const subj = getSubject(m.subjectId);
  const folder = subj && getFolder(subj, m.folderId);
  const f = folder && getFile(folder, m.fileId);
  if (!f) {
    closeModal();
    return;
  }
  const total = pickedDurH * 60 + pickedDurM;
  if (!skip && total > 0) f.actualMin = total; // 0 chosen = nothing recorded, same as skipping
  state.modal = null;
  toggleFile(m.subjectId, m.folderId, m.fileId, true);
}
// short form for chips: "1س 30د" / "45د" / "2س"
function formatDurationShort(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h ? `${h}س` : "", m ? `${m}د` : ""].filter(Boolean).join(" ");
}
// long Arabic form for the copied message: "ساعة ونصف" style is avoided on purpose — exact numbers read better
function arPlural(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  return n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
}
function formatDurationLong(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const parts = [];
  if (h) parts.push(arPlural(h, "ساعة", "ساعتين", "ساعات", "ساعة"));
  if (m) parts.push(arPlural(m, "دقيقة", "دقيقتين", "دقائق", "دقيقة"));
  return parts.join(" و");
}
const DEFAULT_MISTAKE_TYPES = [
  { id: "mt-rush", name: "تسرع", color: "#F2795B" },
  { id: "mt-focus", name: "قلة تركيز", color: "#EF4444" },
  { id: "mt-understand", name: "سوء فهم السؤال", color: "#5AA9E6" },
  { id: "mt-forget", name: "نسيان المعلومة", color: "#B98BF0" },
];
function getMistakeTypeColor(id) {
  const t = (state.mistakeTypes || []).find((x) => x.id === id);
  return t ? t.color : "var(--accent)";
}
function getMistakeTypeName(id) {
  const t = (state.mistakeTypes || []).find((x) => x.id === id);
  return t ? t.name : "بدون نوع";
}
const REVIEW_INTERVALS_DAYS = [1, 21, 30]; // بعد يوم، بعد 3 أسابيع، بعد شهر
const REVIEW_STAGE_LABELS = ["مراجعة أولى", "مراجعة تانية", "مراجعة أخيرة"];
const SUBJECT_PALETTE = ["#6D5EF0", "#35D0A0", "#F2795B", "#5AA9E6", "#F5A623", "#B98BF0", "#EC7BB0", "#4FD1C5"];
