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

/* ---------------- firebase ---------------- */
const firebaseConfig = {
  apiKey: "AIzaSyDIAc6YYSuPulqLREY19o2Y8xOcL_SkNFo",
  authDomain: "study-manager-d446c.firebaseapp.com",
  projectId: "study-manager-d446c",
  storageBucket: "study-manager-d446c.firebasestorage.app",
  messagingSenderId: "978923860016",
  appId: "1:978923860016:web:134be1b5e53d643add3df5",
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
let saveTimer = null;

/* ---------------- state ---------------- */
let state = {
  subjects: [], // {id,name,color,platformId,folders:[{id,name,files:[...],folders:[...nested...]}]}
  tasks: [], // {id, subjectId, folderId, fileId}
  history: [], // {id, date:'YYYY-MM-DD', time:'HH:MM', fileId, title, category, subjectName, subjectColor, folderName}
  platforms: [], // {id, name, logoUrl}
  view: "home", // 'home' | 'explorer' | 'due-reviews' | 'tests' | 'history' | 'settings'
  selectedSubjectId: null,
  folderPath: [], // array of folder ids, from subject root down to the currently open folder
  modal: null,
  loaded: false,
  taskFilter: "all", // 'all' | 'pending' | 'done'
  missingExpandedSubjects: {}, // subjectId -> bool, for the "الناقص عليك" accordion (session-only, not saved)
  settings: { trackActualTime: false }, // per-account preferences, saved with the rest of the data
  categories: [], // {id, name, color, isTest, countsInOverall} — user-defined file categories
  mistakeTypes: [], // {id, name, color} — user-defined error/mistake types
  mistakes: [], // {id, typeIds, text, subjectId, folderId, fileId, createdAt}
  grades: [], // {id, title, totalQuestions, correctCount, breakdown:[{label,total,correct}], subjectId, folderId, fileId, createdAt} — one per file max, edited in place afterwards
  // --- قسم الاختبارات (tests section) — mirrors the real file/folder tree, filtered to isTest files ---
  testsSubjectId: null, // which subject's tests page is open (null = subjects overview)
  testsCollapsedFolders: {}, // folderId -> true when the user has collapsed that section of the tree (default: expanded)
  testsOpenFileKey: null, // key of the file row whose grade/mistakes dropdown is expanded
  selectionMode: false, // explorer multi-select toggle
  selectedItems: [], // [{type:'file', subjectId, folderId, fileId} | {type:'folder', subjectId, folderId}]
  clipboard: null, // array of selected-item shapes, staged by "قص" until "لصق"
  settingsPwBusy: false,
  settingsPwMsg: "",
  settingsPwMsgType: "error", // 'error' | 'success' — filters the "المهام" list on the home screen
  // --- auth ---
  authChecked: false, // becomes true once Firebase tells us whether a user is signed in
  user: null, // {uid, email}
  authMode: "login", // 'login' | 'signup'
  authError: "",
  authBusy: false,
  authPwVisible: false,
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function esc(s) {
  return (s || "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function seedData() {
  return {
    subjects: [],
    tasks: [],
    history: [],
    platforms: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    mistakeTypes: DEFAULT_MISTAKE_TYPES.map((t) => ({ ...t })),
    mistakes: [],
    grades: [],
  };
}

/* ---------------- date helpers ---------------- */
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayFormatted() {
  const d = new Date();
  try {
    return d.toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  } catch (e) {
    return d.toLocaleDateString();
  }
}

/* ---------------- cloud storage (Firestore — synced to the user's account) ---------------- */
async function loadDataForUser(uid) {
  state.loaded = false;
  render();
  try {
    const docRef = db.collection("users").doc(uid);
    const snap = await docRef.get();
    if (snap.exists) {
      const data = snap.data() || {};
      state.subjects = data.subjects || [];
      state.tasks = data.tasks || [];
      state.history = data.history || [];
      state.platforms = data.platforms || [];
      state.categories =
        data.categories && data.categories.length ? data.categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.mistakeTypes =
        data.mistakeTypes && data.mistakeTypes.length
          ? data.mistakeTypes
          : DEFAULT_MISTAKE_TYPES.map((t) => ({ ...t }));
      state.mistakes = data.mistakes || [];
      state.grades = data.grades || [];
      state.settings = { trackActualTime: false, ...(data.settings || {}) };
    } else {
      const seed = seedData();
      state.subjects = seed.subjects;
      state.tasks = seed.tasks;
      state.history = seed.history || [];
      state.platforms = seed.platforms || [];
      state.categories = seed.categories;
      state.mistakeTypes = seed.mistakeTypes;
      state.mistakes = seed.mistakes;
      state.grades = seed.grades;
      state.settings = { trackActualTime: false };
      await docRef.set({
        subjects: state.subjects,
        tasks: state.tasks,
        history: state.history,
        platforms: state.platforms,
        categories: state.categories,
        mistakeTypes: state.mistakeTypes,
        mistakes: state.mistakes,
        grades: state.grades,
        settings: state.settings,
      });
    }
  } catch (e) {
    console.error("load failed", e);
    state.subjects = [];
    state.tasks = [];
    state.history = [];
    state.platforms = [];
    state.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    state.mistakeTypes = DEFAULT_MISTAKE_TYPES.map((t) => ({ ...t }));
    state.mistakes = [];
    state.grades = [];
    state.settings = { trackActualTime: false };
  }
  state.selectedSubjectId = state.subjects[0] ? state.subjects[0].id : null;
  state.folderPath = [];
  state.loaded = true;
  render();
}
function saveData() {
  if (!state.user) return;
  const uid = state.user.uid;
  const snapshot = {
    subjects: state.subjects,
    tasks: state.tasks,
    history: state.history,
    platforms: state.platforms,
    categories: state.categories,
    mistakeTypes: state.mistakeTypes,
    mistakes: state.mistakes,
    grades: state.grades,
    settings: state.settings,
  };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    db.collection("users")
      .doc(uid)
      .set(snapshot)
      .catch((e) => console.error("save failed", e));
  }, 500);
}

/* ---------------- auth ---------------- */
function switchAuthMode(mode) {
  state.authMode = mode;
  state.authError = "";
  render();
}
function togglePasswordVisibility() {
  state.authPwVisible = !state.authPwVisible;
  const input = document.getElementById("auth-password");
  const icon = document.getElementById("auth-pw-toggle-icon");
  if (input) input.type = state.authPwVisible ? "text" : "password";
  if (icon && window.lucide) {
    icon.setAttribute("data-lucide", state.authPwVisible ? "eye-off" : "eye");
    lucide.createIcons();
  }
}
function authFieldsOnEnter(e) {
  if (e.key === "Enter") submitAuth();
}
async function submitAuth() {
  const email = (document.getElementById("auth-email") || {}).value?.trim();
  const password = (document.getElementById("auth-password") || {}).value?.trim();
  if (!email || !password) {
    state.authError = "من فضلك اكتب الإيميل والباسورد";
    render();
    return;
  }
  state.authBusy = true;
  state.authError = "";
  render();
  try {
    if (state.authMode === "signup") {
      await auth.createUserWithEmailAndPassword(email, password);
    } else {
      await auth.signInWithEmailAndPassword(email, password);
    }
  } catch (e) {
    state.authError = authErrorMessage(e);
    state.authBusy = false;
    render();
  }
}
function authErrorMessage(e) {
  const code = (e && e.code) || "";
  if (code.includes("email-already-in-use")) return "الإيميل ده مسجل قبل كده، جرب تسجل دخول بدل إنشاء حساب";
  if (code.includes("invalid-email")) return "صيغة الإيميل غلط";
  if (code.includes("weak-password")) return "الباسورد لازم يكون 6 حروف/أرقام على الأقل";
  if (code.includes("user-not-found") || code.includes("wrong-password") || code.includes("invalid-credential"))
    return "الإيميل أو الباسورد غلط";
  if (code.includes("network-request-failed")) return "مفيش اتصال بالإنترنت";
  return "حصل خطأ، حاول تاني";
}
function doLogout() {
  auth.signOut();
}

auth.onAuthStateChanged(function (user) {
  state.authChecked = true;
  state.authBusy = false;
  if (user) {
    state.user = { uid: user.uid, email: user.email };
    loadDataForUser(user.uid);
  } else {
    state.user = null;
    state.loaded = false;
    state.subjects = [];
    state.tasks = [];
    state.history = [];
    render();
  }
});

/* ---------------- lookups (recursive — folders can be nested) ---------------- */
function getSubject(id) {
  return state.subjects.find((s) => s.id === id);
}
function findFolderRec(folders, id) {
  for (const f of folders || []) {
    if (f.id === id) return f;
    const found = findFolderRec(f.folders, id);
    if (found) return found;
  }
  return null;
}
function getFolder(subj, id) {
  return subj ? findFolderRec(subj.folders, id) : null;
}
function getFile(folder, id) {
  return folder ? folder.files.find((f) => f.id === id) : null;
}
function resolveTask(t) {
  const subj = getSubject(t.subjectId);
  const folder = getFolder(subj, t.folderId);
  const file = getFile(folder, t.fileId);
  return { subj, folder, file };
}
// container = the object (subject or folder) whose .folders array directly holds folderId
function findFolderContainer(subj, folderId) {
  function search(container) {
    for (const f of container.folders || []) {
      if (f.id === folderId) return container;
      const res = search(f);
      if (res) return res;
    }
    return null;
  }
  return subj ? search(subj) : null;
}

function findFolderPathIds(folders, targetId, trail) {
  for (const f of folders || []) {
    const newTrail = trail.concat(f.id);
    if (f.id === targetId) return newTrail;
    const res = findFolderPathIds(f.folders, targetId, newTrail);
    if (res) return res;
  }
  return null;
}

/* ---------------- drag-and-drop reordering (same-container only — not a move) ----------------
   Reorders siblings within the exact same parent: files within one folder, or folders within
   one parent (another folder, or a subject's root). Moving an item to a *different* folder/subject
   is a separate, deliberate action — the existing "move" button/modal — so a drop is only honoured
   when subjectId+parentId match the dragged item's own; otherwise it's silently ignored. */
let dragState = null; // {type:'file'|'folder', subjectId, parentId, id} — parentId: containing folder id for files; parent folder id, or null for the subject root, for folders
function onRowDragStart(e, type, subjectId, parentId, id) {
  dragState = { type, subjectId, parentId, id };
  e.dataTransfer.effectAllowed = "move";
  try {
    e.dataTransfer.setData("text/plain", id); // Firefox refuses to start a drag without this
  } catch (err) {}
}
function onRowDragOver(e, type, subjectId, parentId, targetId) {
  const d = dragState;
  if (!d || d.type !== type || d.subjectId !== subjectId || d.parentId !== parentId || d.id === targetId) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  e.currentTarget.classList.add("drag-over");
}
function onRowDragLeave(e) {
  e.currentTarget.classList.remove("drag-over");
}
function onRowDragEnd() {
  dragState = null;
  document.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
}
function onRowDrop(e, type, subjectId, parentId, targetId) {
  e.preventDefault();
  e.currentTarget.classList.remove("drag-over");
  const d = dragState;
  dragState = null;
  if (!d || d.type !== type || d.subjectId !== subjectId || d.parentId !== parentId || d.id === targetId) return;
  const subj = getSubject(subjectId);
  const container = type === "folder" ? (parentId ? getFolder(subj, parentId) : subj) : getFolder(subj, parentId);
  const arr = container && (type === "folder" ? container.folders : container.files);
  if (!arr) return;
  const from = arr.findIndex((x) => x.id === d.id);
  const to = arr.findIndex((x) => x.id === targetId);
  if (from === -1 || to === -1) return;
  const [item] = arr.splice(from, 1);
  arr.splice(to, 0, item);
  saveData();
  render();
}
function goToFileInExplorer(subjectId, folderId, fileId) {
  const subj = getSubject(subjectId);
  if (!subj) return;
  state.selectedSubjectId = subjectId;
  state.folderPath = findFolderPathIds(subj.folders, folderId, []) || [];
  state.view = "explorer";
  render();
  setTimeout(() => {
    const el = document.getElementById("file-row-" + fileId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("flash-highlight");
      setTimeout(() => el.classList.remove("flash-highlight"), 1600);
    }
  }, 60);
}

function getPathTrail(subj, path) {
  let trail = [],
    folders = subj ? subj.folders : [];
  for (const id of path) {
    const f = (folders || []).find((x) => x.id === id);
    if (!f) break;
    trail.push(f);
    folders = f.folders;
  }
  return trail;
}

/* ---------------- stats (recursive across nested folders) ---------------- */
function collectFiles(folder) {
  let files = folder.files ? [...folder.files] : [];
  (folder.folders || []).forEach((sf) => (files = files.concat(collectFiles(sf))));
  return files;
}
function subjectAllFiles(subj) {
  let files = [];
  (subj.folders || []).forEach((f) => (files = files.concat(collectFiles(f))));
  return files;
}
function collectFilesWithFolder(folder) {
  let items = (folder.files || []).map((f) => ({ folder, file: f }));
  (folder.folders || []).forEach((sf) => {
    items = items.concat(collectFilesWithFolder(sf));
  });
  return items;
}
function subjectAllFilesWithFolder(subj) {
  let items = [];
  (subj.folders || []).forEach((f) => {
    items = items.concat(collectFilesWithFolder(f));
  });
  return items;
}
function getDueReviews() {
  const due = [];
  const now = new Date();
  const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  state.subjects.forEach((subj) => {
    subjectAllFilesWithFolder(subj).forEach(({ folder, file: f }) => {
      if (!f.done || !f.completedAt) return;
      const stage = f.reviewStage || 0;
      if (stage >= REVIEW_INTERVALS_DAYS.length) return;
      const dueDate = new Date(new Date(f.completedAt).getTime() + REVIEW_INTERVALS_DAYS[stage] * 86400000);
      const dueDateOnly = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
      if (dueDateOnly <= todayOnly) due.push({ subj, folder, file: f, stage });
    });
  });
  return due;
}
function markReviewDone(subjectId, folderId, fileId) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const f = getFile(folder, fileId);
  if (!f) return;
  f.reviewStage = (f.reviewStage || 0) + 1;
  saveData();
  render();
}
function reviewNoticeStorageKey() {
  return `study-review-notice-dismissed-${state.user ? state.user.uid : "anon"}-${todayStr()}`;
}
function isReviewNoticeDismissed() {
  try {
    return localStorage.getItem(reviewNoticeStorageKey()) === "1";
  } catch (e) {
    return false;
  }
}
function dismissReviewNotice() {
  try {
    localStorage.setItem(reviewNoticeStorageKey(), "1");
  } catch (e) {}
  render();
}
function subjectStats(subj) {
  const excludedCategoryNames = new Set(state.categories.filter((c) => c.countsInOverall === false).map((c) => c.name));
  const files = subjectAllFiles(subj).filter((f) => !(f.category && excludedCategoryNames.has(f.category)));
  const total = files.length,
    done = files.filter((f) => f.done).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}
function taskStats() {
  let total = 0,
    done = 0;
  state.tasks.forEach((t) => {
    const { file } = resolveTask(t);
    if (file) {
      total++;
      if (file.done) done++;
    }
  });
  return { total, done, remaining: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}

/* ---------------- "الناقص عليك" — everything not done yet, read-only view over the real library ---------------- */
// Unlike state.tasks (files the student has manually chosen to work on), this needs no picking:
// it's derived straight from the subject/folder tree, same exclusion rule as overallStats().
function missingFilesBySubject() {
  const excludedNames = new Set(state.categories.filter((c) => c.countsInOverall === false).map((c) => c.name));
  const taskKey = (subjectId, folderId, fileId) => `${subjectId}|${folderId}|${fileId}`;
  const taskKeys = new Set(state.tasks.map((t) => taskKey(t.subjectId, t.folderId, t.fileId)));
  return state.subjects
    .map((subj) => {
      const items = subjectAllFilesWithFolder(subj)
        .filter(({ file }) => !file.done && !(file.category && excludedNames.has(file.category)))
        .map(({ folder, file }) => ({ folder, file, inTasks: taskKeys.has(taskKey(subj.id, folder.id, file.id)) }));
      return { subject: subj, items };
    })
    .filter((g) => g.items.length > 0);
}

// Plain-text message for sharing outside the app (WhatsApp/notes/etc.) — same grouping as the
// screen: subject (root folder) -> missing file titles, nothing else (no IDs, no links/notes).
function subjectMissingMinutes(g) {
  return g.items.reduce((n, it) => n + fileDurationMin(it.file), 0);
}
function missingTotalMinutes(groups) {
  return groups.reduce((n, g) => n + subjectMissingMinutes(g), 0);
}
function buildMissingReportText() {
  const groups = missingFilesBySubject();
  if (!groups.length) return "مفيش حاجة ناقصة عليك دلوقتي 🎉";
  const lines = ["الناقص عليّ:"];
  groups.forEach((g) => {
    const subjMin = subjectMissingMinutes(g);
    lines.push("", `${g.subject.name} (${g.items.length})${subjMin ? ` — ${formatDurationLong(subjMin)}` : ""}:`);
    g.items.forEach((it) => {
      const m = fileDurationMin(it.file);
      lines.push(`- ${it.file.title}${m ? ` — ${formatDurationLong(m)}` : ""}`);
    });
  });
  const totalMin = missingTotalMinutes(groups);
  if (totalMin) {
    lines.push("", `إجمالي الوقت المتوقع: ${formatDurationLong(totalMin)} (للمهام اللي ليها مدة بس)`);
  }
  return lines.join("\n");
}
async function copyMissingReport() {
  const text = buildMissingReportText();
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    // clipboard API can be blocked (insecure context / permissions) — fall back to a hidden textarea
    try {
      const tmp = document.createElement("textarea");
      tmp.value = text;
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      ok = document.execCommand("copy");
      document.body.removeChild(tmp);
    } catch (e2) {
      ok = false;
    }
  }
  const label = document.getElementById("missing-copy-label");
  if (!label) return;
  label.textContent = ok ? "اتنسخ ✓" : "معرفتش أنسخ";
  setTimeout(() => {
    const l = document.getElementById("missing-copy-label");
    if (l) l.textContent = "نسخ كرسالة";
  }, 2000);
}
function toggleMissingSubject(subjectId) {
  state.missingExpandedSubjects[subjectId] = !state.missingExpandedSubjects[subjectId];
  render();
}
function missingFileRowHTML(subj, it) {
  const { folder, file, inTasks } = it;
  return `
  <div class="import-row" style="border:1px solid var(--border-soft);">
    <div class="grow truncate" style="font-size:13px;">${esc(file.title)} <span class="t-faint-sm">${esc(folder.name)}</span></div>
    ${durationChipHTML(file)}
    ${
      inTasks
        ? `<span class="t-faint-sm row" style="gap:4px; flex-shrink:0;"><i data-lucide="check" class="ico-12"></i> في مهامي</span>`
        : `<button class="btn-ghost btn-xs" style="flex-shrink:0;" onclick="importTask('${subj.id}','${folder.id}','${file.id}')">أضف لمهامي</button>`
    }
  </div>`;
}
function missingSubjectGroupHTML(g) {
  const expanded = !!state.missingExpandedSubjects[g.subject.id];
  return `
  <div style="border:1px solid var(--border-soft); border-radius:11px; margin-bottom:8px; overflow:hidden;">
    <div onclick="toggleMissingSubject('${g.subject.id}')" style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; cursor:pointer;">
      <div class="row-8">
        <span style="width:9px;height:9px;border-radius:50%;background:${esc(g.subject.color)}; flex-shrink:0;"></span>
        <span style="font-weight:700; font-size:13.5px;">${esc(g.subject.name)}</span>
      </div>
      <div class="row-8">
        <span class="mono t-faint-sm">${g.items.length}</span>
        <i data-lucide="${expanded ? "chevron-up" : "chevron-down"}" class="ico-14" style="color:var(--faint);"></i>
      </div>
    </div>
    ${expanded ? `<div style="padding:0 10px 10px; display:flex; flex-direction:column; gap:5px;">${g.items.map((it) => missingFileRowHTML(g.subject, it)).join("")}</div>` : ""}
  </div>`;
}
function missingSectionHTML() {
  const groups = missingFilesBySubject();
  const totalMissing = groups.reduce((n, g) => n + g.items.length, 0);
  const totalMin = missingTotalMinutes(groups);
  return `
  <div class="dash-card" style="padding:18px; margin-bottom:20px;">
    <div class="row-between" style="margin-bottom:${groups.length ? "14px" : "0"};">
      <div style="font-weight:800; font-size:16px;">الناقص عليك</div>
      <div class="row-8">
        ${totalMin ? `<span class="t-muted-sm row" style="gap:4px;" title="إجمالي مدة المهام اللي ليها مدة"><i data-lucide="clock" class="ico-12"></i> ${formatDurationShort(totalMin)}</span>` : ""}
        ${totalMissing ? `<span class="mono t-muted-sm">${totalMissing} ملف</span>` : ""}
        <button id="missing-copy-btn" class="btn-ghost btn-xs row" onclick="copyMissingReport()">
          <i data-lucide="copy" class="ico-12"></i> <span id="missing-copy-label">نسخ كرسالة</span>
        </button>
      </div>
    </div>
    ${
      groups.length === 0
        ? `<div class="empty-state compact">مفيش ملفات ناقصة — كل حاجة مسجّلة كمكتملة 🎉</div>`
        : groups.map(missingSubjectGroupHTML).join("")
    }
  </div>`;
}
function overallStats() {
  let allFiles = [];
  state.subjects.forEach((s) => {
    allFiles = allFiles.concat(subjectAllFiles(s));
  });
  const excludedCategoryNames = new Set(state.categories.filter((c) => c.countsInOverall === false).map((c) => c.name));
  const countedFiles = allFiles.filter((f) => !(f.category && excludedCategoryNames.has(f.category)));
  const total = countedFiles.length;
  const done = countedFiles.filter((f) => f.done).length;
  const byCategory = {};
  countedFiles.forEach((f) => {
    const cat = f.category || "بدون تصنيف";
    if (!byCategory[cat]) byCategory[cat] = { total: 0, done: 0 };
    byCategory[cat].total++;
    if (f.done) byCategory[cat].done++;
  });
  const orderedNames = state.categories.map((c) => c.name).filter((n) => byCategory[n]);
  const leftoverNames = Object.keys(byCategory).filter((n) => !orderedNames.includes(n));
  const categories = [...orderedNames, ...leftoverNames].map((name) => {
    const { total: catTotal, done: catDone } = byCategory[name];
    return { name, total: catTotal, done: catDone, pct: catTotal ? Math.round((catDone / catTotal) * 100) : 0 };
  });
  return {
    total,
    done,
    remaining: total - done,
    pct: total ? Math.round((done / total) * 100) : 0,
    categories,
    excludedCategoryCount: excludedCategoryNames.size,
  };
}
function excludedCategoriesLabel(n) {
  if (n === 1) return "فيه قسم واحد مستبعد من حساب التقدم الكلي";
  if (n === 2) return "فيه قسمين مستبعدين من حساب التقدم الكلي";
  return `فيه ${n} أقسام مستبعدة من حساب التقدم الكلي`;
}

/* ---------------- cascade cleanup ---------------- */
function pruneOrphanTasks() {
  state.tasks = state.tasks.filter((t) => {
    const { file } = resolveTask(t);
    return !!file;
  });
}

/* ---------------- history (log of what got done, by day) ---------------- */
function recordHistory(subj, folder, file) {
  if (!state.history) state.history = [];
  const today = todayStr();
  const exists = state.history.some((h) => h.fileId === file.id && h.date === today);
  if (exists) return;
  state.history.unshift({
    id: uid(),
    date: today,
    time: new Date().toTimeString().slice(0, 5),
    fileId: file.id,
    title: file.title,
    category: file.category,
    subjectName: subj.name,
    subjectColor: subj.color,
    folderName: folder.name,
  });
}
function unrecordHistoryToday(fileId) {
  const today = todayStr();
  state.history = (state.history || []).filter((h) => !(h.fileId === fileId && h.date === today));
}
function removeHistoryEntry(id) {
  state.history = (state.history || []).filter((h) => h.id !== id);
  saveData();
  render();
}

/* ---------------- nav actions ---------------- */
function setView(v) {
  state.view = v;
  render();
}
function selectSubject(id) {
  state.selectedSubjectId = id;
  state.folderPath = [];
  render();
}
function openFolder(id) {
  state.folderPath.push(id);
  render();
}
function goUp() {
  state.folderPath.pop();
  render();
}
function goToDepth(i) {
  state.folderPath = state.folderPath.slice(0, i + 1);
  render();
} // i=-1 => subject root

function openModal(m) {
  state.modal = m;
  render();
}
function closeModal() {
  state.modal = null;
  render();
}

/* ---------------- subject / folder / file CRUD ---------------- */
let pickedColor = SUBJECT_PALETTE[0];
let pickedPlatformId = null;
function addSubject(name, color, platformId) {
  if (!name.trim()) return;
  state.subjects.push({ id: uid(), name: name.trim(), color, platformId: platformId || null, folders: [] });
  state.selectedSubjectId = state.subjects[state.subjects.length - 1].id;
  state.folderPath = [];
  saveData();
  closeModal();
}
function deleteSubject(id) {
  if (!confirm("حذف هذه المادة وكل الفولدرات والملفات جواها؟ لا يمكن التراجع.")) return;
  state.subjects = state.subjects.filter((s) => s.id !== id);
  pruneOrphanTasks();
  if (state.selectedSubjectId === id) {
    state.selectedSubjectId = state.subjects[0] ? state.subjects[0].id : null;
    state.folderPath = [];
  }
  saveData();
  render();
}

/* ---------------- platforms (each subject can be linked to one) ---------------- */
function getPlatform(id) {
  return state.platforms.find((p) => p.id === id);
}
function addPlatform(name, logoUrl, link) {
  if (!name.trim()) return;
  state.platforms.push({
    id: uid(),
    name: name.trim(),
    logoUrl: (logoUrl || "").trim(),
    link: (link || "").trim(),
  });
  saveData();
  closeModal();
  render();
}
function deletePlatform(id) {
  if (!confirm("حذف هذه المنصة؟ المواد المرتبطة بيها هتفضل موجودة بس من غير لوجو.")) return;
  state.platforms = state.platforms.filter((p) => p.id !== id);
  state.subjects.forEach((s) => {
    if (s.platformId === id) s.platformId = null;
  });
  saveData();
  render();
}

function editPlatform(id, name, logoUrl, link) {
  const p = getPlatform(id);
  if (!p || !name.trim()) return;
  p.name = name.trim();
  p.logoUrl = (logoUrl || "").trim();
  p.link = (link || "").trim();
  saveData();
  closeModal();
  render();
}

function subjectIconHTML(subj, size) {
  size = size || 16;
  const plat = subj.platformId ? getPlatform(subj.platformId) : null;
  if (plat && plat.logoUrl) {
    return `<img src="${esc(plat.logoUrl)}" alt="${esc(plat.name)}" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:5px;flex-shrink:0;" onerror="this.style.display='none'">`;
  }
  return folderIconSVG(subj.color, size);
}
// small chips: planned "🕐 1س 30د", and once done with a recorded time "⏱ فعلي 1س 10د" (green if within the plan, amber if over)
function durationChipHTML(file) {
  const planned = fileDurationMin(file);
  const actual = fileActualMin(file);
  const p = planned
    ? `<span class="t-faint-sm row" style="gap:3px; flex-shrink:0;" title="مدة المهمة"><i data-lucide="clock" class="ico-11"></i> ${formatDurationShort(planned)}</span>`
    : "";
  const color = !planned ? "var(--muted)" : actual <= planned ? "var(--success)" : "var(--warning)";
  const a = actual
    ? `<span class="t-faint-sm row" style="gap:3px; flex-shrink:0; color:${color};" title="الوقت الفعلي"><i data-lucide="timer" class="ico-11"></i> فعلي ${formatDurationShort(actual)}</span>`
    : "";
  return p + a;
}
function categoryBadgeHTML(cat, subj) {
  const catColor = getCategoryColor(cat);
  if (cat === "يوتيوب") {
    return `<span class="badge" style="background:${catColor}22; color:${catColor}; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="play-circle" class="ico-11"></i> ${esc(cat)}</span>`;
  }
  if (cat === "واجب") {
    return `<span class="badge" style="background:${catColor}22; color:${catColor}; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="clipboard-list" class="ico-11"></i> ${esc(cat)}</span>`;
  }
  if (cat === "منصة") {
    const plat = subj && subj.platformId ? getPlatform(subj.platformId) : null;
    if (plat) {
      const logo = plat.logoUrl
        ? `<img src="${esc(plat.logoUrl)}" style="width:11px;height:11px;object-fit:contain;border-radius:3px;" onerror="this.style.display='none'">`
        : `<i data-lucide="layout-grid" class="ico-11"></i>`;
      return `<span class="badge" style="background:${catColor}22; color:${catColor}; display:inline-flex; align-items:center; gap:4px;">${logo} ${esc(plat.name)}</span>`;
    }
  }
  return `<span class="badge" style="background:${catColor}22; color:${catColor}; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="tag" class="ico-11"></i> ${esc(cat)}</span>`;
}

// parentFolderId null => add at subject root. Otherwise adds as a subfolder inside that folder (تفرعات).
function addFolder(subjectId, parentFolderId, name) {
  if (!name.trim()) return;
  const subj = getSubject(subjectId);
  if (!subj) return;
  const container = parentFolderId ? getFolder(subj, parentFolderId) : subj;
  if (!container) return;
  if (!container.folders) container.folders = [];
  container.folders.push({ id: uid(), name: name.trim(), folders: [], files: [] });
  saveData();
  closeModal();
}
function deleteFolder(subjectId, folderId) {
  if (!confirm("حذف هذا الفولدر وكل الفولدرات الفرعية والملفات جواه؟ لا يمكن التراجع.")) return;
  const subj = getSubject(subjectId);
  if (!subj) return;
  const container = findFolderContainer(subj, folderId);
  if (!container) return;
  container.folders = container.folders.filter((f) => f.id !== folderId);
  pruneOrphanTasks();
  const idx = state.folderPath.indexOf(folderId);
  if (idx !== -1) state.folderPath = state.folderPath.slice(0, idx);
  saveData();
  render();
}
function renameFolder(subjectId, folderId, name) {
  if (!name.trim()) return;
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  if (!folder) return;
  folder.name = name.trim();
  saveData();
  closeModal();
}

/* ---------------- move (drag-free "file explorer" relocate: files & folders can be
         moved to any folder / subject. Review progress (done/completedAt/reviewStage) lives
         on the file object itself and getDueReviews() walks the live tree each render, so a
         moved file's due-review always resolves to its new, correct location automatically.
         Imported tasks store their own subjectId/folderId snapshot though, so those are
         re-pointed here to keep "المهام" pointing at the right place after a move. ---------------- */
function collectDescendantFolderIds(folder) {
  let ids = [folder.id];
  (folder.folders || []).forEach((sf) => {
    ids = ids.concat(collectDescendantFolderIds(sf));
  });
  return ids;
}
// Silent core movers — no saveData/closeModal/render/navigation, just the data change.
// Return true on success (including a harmless no-op move to the same place), false when skipped (invalid target).
function moveFileToLocation(subjectId, folderId, fileId, targetSubjectId, targetFolderId) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const file = getFile(folder, fileId);
  const targetSubj = getSubject(targetSubjectId);
  const targetFolder = targetSubj ? getFolder(targetSubj, targetFolderId) : null;
  if (!file || !targetFolder) return false;
  if (targetFolder === folder) return true;
  folder.files = folder.files.filter((f) => f.id !== fileId);
  if (!targetFolder.files) targetFolder.files = [];
  targetFolder.files.push(file);
  state.tasks.forEach((t) => {
    if (t.subjectId === subjectId && t.folderId === folderId && t.fileId === fileId) {
      t.subjectId = targetSubjectId;
      t.folderId = targetFolderId;
    }
  });
  return true;
}
function moveFolderToLocation(subjectId, folderId, targetSubjectId, targetParentFolderId) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  if (!folder) return false;
  const excluded = collectDescendantFolderIds(folder);
  if (targetParentFolderId && excluded.includes(targetParentFolderId)) return false;
  const container = findFolderContainer(subj, folderId);
  if (!container) return false;
  const targetSubj = getSubject(targetSubjectId);
  if (!targetSubj) return false;
  const targetContainer = targetParentFolderId ? getFolder(targetSubj, targetParentFolderId) : targetSubj;
  if (!targetContainer) return false;
  if (targetContainer === container) return true;
  container.folders = container.folders.filter((f) => f.id !== folderId);
  if (!targetContainer.folders) targetContainer.folders = [];
  targetContainer.folders.push(folder);
  if (targetSubjectId !== subjectId) {
    const fileIds = new Set(collectFiles(folder).map((f) => f.id));
    state.tasks.forEach((t) => {
      if (t.subjectId === subjectId && fileIds.has(t.fileId)) t.subjectId = targetSubjectId;
    });
  }
  return true;
}
// Wrappers used by the per-row move buttons (single item, via the move-file/move-folder modal).
function moveFile(subjectId, folderId, fileId, targetSubjectId, targetFolderId) {
  const ok = moveFileToLocation(subjectId, folderId, fileId, targetSubjectId, targetFolderId);
  if (!ok) {
    closeModal();
    return;
  }
  const targetSubj = getSubject(targetSubjectId);
  state.selectedSubjectId = targetSubjectId;
  state.folderPath = findFolderPathIds(targetSubj.folders, targetFolderId, []) || [];
  saveData();
  closeModal();
  render();
}
function moveFolder(subjectId, folderId, targetSubjectId, targetParentFolderId) {
  const ok = moveFolderToLocation(subjectId, folderId, targetSubjectId, targetParentFolderId);
  if (!ok) {
    closeModal();
    return;
  }
  const targetSubj = getSubject(targetSubjectId);
  state.selectedSubjectId = targetSubjectId;
  state.folderPath = findFolderPathIds(targetSubj.folders, folderId, []) || [];
  saveData();
  closeModal();
  render();
}
// Batch mover for multi-select "نقل المحدد" (move-multi modal).
function moveSelectedTo(targetSubjectId, targetFolderId) {
  const items = state.selectedItems || [];
  let successCount = 0,
    skipCount = 0;
  items.forEach((it) => {
    const ok =
      it.type === "file"
        ? moveFileToLocation(it.subjectId, it.folderId, it.fileId, targetSubjectId, targetFolderId)
        : moveFolderToLocation(it.subjectId, it.folderId, targetSubjectId, targetFolderId);
    ok ? successCount++ : skipCount++;
  });
  saveData();
  state.selectedItems = [];
  state.selectionMode = false;
  const targetSubj = getSubject(targetSubjectId);
  state.selectedSubjectId = targetSubjectId;
  state.folderPath = targetFolderId ? findFolderPathIds(targetSubj.folders, targetFolderId, []) || [] : [];
  closeModal();
  render();
  if (skipCount > 0) {
    setTimeout(
      () => alert(`اتنقل ${successCount} عنصر. ${skipCount} اتجاهلوا (مينفعش تنقل فولدر جوه نفسه أو جوه فرع منه).`),
      50,
    );
  }
}

/* ---------------- multi-select + cut/paste ---------------- */
function toggleSelectionMode() {
  state.selectionMode = !state.selectionMode;
  if (!state.selectionMode) state.selectedItems = [];
  render();
}
function isSelected(type, subjectId, folderId, fileId) {
  return state.selectedItems.some(
    (it) =>
      it.type === type &&
      it.subjectId === subjectId &&
      it.folderId === folderId &&
      (type === "file" ? it.fileId === fileId : true),
  );
}
function toggleSelectItem(type, subjectId, folderId, fileId) {
  const idx = state.selectedItems.findIndex(
    (it) =>
      it.type === type &&
      it.subjectId === subjectId &&
      it.folderId === folderId &&
      (type === "file" ? it.fileId === fileId : true),
  );
  if (idx === -1)
    state.selectedItems.push(type === "file" ? { type, subjectId, folderId, fileId } : { type, subjectId, folderId });
  else state.selectedItems.splice(idx, 1);
  render();
}
function clearSelection() {
  state.selectedItems = [];
  state.selectionMode = false;
  render();
}
function openMoveSelected() {
  if (!state.selectedItems.length) return;
  openModal({ type: "move-multi", items: state.selectedItems.slice() });
}
function cutSelection() {
  if (!state.selectedItems.length) return;
  state.clipboard = state.selectedItems.slice();
  state.selectedItems = [];
  state.selectionMode = false;
  render();
}
function cancelClipboard() {
  state.clipboard = null;
  render();
}
function pasteClipboard() {
  if (!state.clipboard || !state.clipboard.length) return;
  const targetSubjectId = state.selectedSubjectId;
  const targetFolderId = state.folderPath.length ? state.folderPath[state.folderPath.length - 1] : null;
  const hasFiles = state.clipboard.some((it) => it.type === "file");
  if (!targetFolderId && hasFiles) {
    alert("الملفات لازم تتحط جوه فولدر — افتح فولدر الأول وبعدين الصق");
    return;
  }
  let successCount = 0,
    skipCount = 0;
  state.clipboard.forEach((it) => {
    const ok =
      it.type === "file"
        ? moveFileToLocation(it.subjectId, it.folderId, it.fileId, targetSubjectId, targetFolderId)
        : moveFolderToLocation(it.subjectId, it.folderId, targetSubjectId, targetFolderId);
    ok ? successCount++ : skipCount++;
  });
  saveData();
  state.clipboard = null;
  render();
  if (skipCount > 0) {
    setTimeout(
      () => alert(`اتلصق ${successCount} عنصر. ${skipCount} اتجاهلوا (مينفعش تنقل فولدر جوه نفسه أو جوه فرع منه).`),
      50,
    );
  }
}

function saveFile(subjectId, folderId, fileId, data) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  if (!folder) return;
  if (!folder.files) folder.files = [];
  if (fileId) {
    const f = getFile(folder, fileId);
    Object.assign(f, data);
  } else {
    folder.files.push({ id: uid(), done: false, note: "", ...data });
  }
  saveData();
  closeModal();
}
function toggleFile(subjectId, folderId, fileId, skipActualPrompt) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const f = getFile(folder, fileId);
  if (!f.done && !skipActualPrompt && needsActualTime(f)) {
    openModal({ type: "actual-time", subjectId, folderId, fileId });
    return;
  }
  f.done = !f.done;
  if (f.done) {
    recordHistory(subj, folder, f);
    f.completedAt = new Date().toISOString();
    f.reviewStage = 0;
  } else {
    unrecordHistoryToday(f.id);
    f.completedAt = null;
    f.reviewStage = 0;
  }
  saveData();
  render();
}
function deleteFile(subjectId, folderId, fileId) {
  if (!confirm("حذف هذا الملف نهائيًا؟")) return;
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  folder.files = folder.files.filter((x) => x.id !== fileId);
  pruneOrphanTasks();
  saveData();
  render();
}
function saveNote(subjectId, folderId, fileId, note) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const f = getFile(folder, fileId);
  f.note = note;
  saveData();
}

/* ---------------- rich notes (formatted text + images, per file) ---------------- */
function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  return (div.textContent || div.innerText || "").trim();
}
function hasNoteContent(f) {
  if (f.noteHtml) return !!stripHtml(f.noteHtml);
  return !!(f.note && f.note.trim());
}
function sanitizeNoteHTML(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  div.querySelectorAll("script, style, iframe, object, embed").forEach((el) => el.remove());
  div.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const val = (attr.value || "").trim().toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      if ((name === "href" || name === "src") && val.startsWith("javascript:")) el.removeAttribute(attr.name);
    });
  });
  return div.innerHTML;
}
function saveNoteRich(subjectId, folderId, fileId, html) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const f = getFile(folder, fileId);
  if (!f) return;
  const clean = sanitizeNoteHTML(html);
  f.noteHtml = clean;
  f.note = stripHtml(clean);
  saveData();
}
function compressImageFile(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width,
          h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
let noteSavedRange = null;
function saveNoteSelection() {
  const sel = window.getSelection();
  const editor = document.getElementById("note-editor");
  if (sel && sel.rangeCount > 0 && editor && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
    noteSavedRange = sel.getRangeAt(0).cloneRange();
  }
}
function restoreNoteSelection() {
  const editor = document.getElementById("note-editor");
  if (!editor) return;
  editor.focus();
  const sel = window.getSelection();
  sel.removeAllRanges();
  if (noteSavedRange) {
    sel.addRange(noteSavedRange);
  } else {
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    sel.addRange(range);
  }
}
function insertImageIntoNote(dataUrl) {
  restoreNoteSelection();
  const sel = window.getSelection();
  if (sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const img = document.createElement("img");
  img.src = dataUrl;
  range.insertNode(img);
  range.setStartAfter(img);
  range.setEndAfter(img);
  sel.removeAllRanges();
  sel.addRange(range);
  noteSavedRange = range.cloneRange();
}

function noteExec(cmd) {
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand(cmd, false, null);
  updateNoteToolbarState();
}
function insertNoteText(text) {
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand("insertText", false, text);
}
function insertNoteFraction() {
  const num = prompt("البسط (الرقم اللي فوق شرطة الكسر):", "");
  if (num === null) return;
  const den = prompt("المقام (الرقم اللي تحت شرطة الكسر):", "");
  if (den === null) return;
  const n = esc(num.trim() || "a");
  const d = esc(den.trim() || "b");
  const html = `<span class="note-frac">&nbsp;<span class="note-frac-num">${n}</span><span class="note-frac-den">${d}</span>&nbsp;</span>&nbsp;`;
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand("insertHTML", false, html);
}
function toggleNoteSymbols() {
  const row = document.getElementById("note-symbols-row");
  if (!row) return;
  const open = row.getAttribute("data-open") === "true";
  row.setAttribute("data-open", open ? "false" : "true");
}
function updateNoteToolbarState() {
  const editor = document.getElementById("note-editor");
  const toolbar = document.getElementById("note-toolbar");
  if (!editor || !toolbar) return;
  const sel = window.getSelection();
  if (!sel.rangeCount || !editor.contains(sel.getRangeAt(0).commonAncestorContainer)) return;
  toolbar.querySelectorAll("[data-cmd]").forEach((btn) => {
    const cmd = btn.getAttribute("data-cmd");
    let active = false;
    try {
      active = document.queryCommandState(cmd);
    } catch (e) {}
    btn.setAttribute("data-active", active ? "true" : "false");
  });
}

function toggleNoteExpand(id) {
  const el = document.getElementById("note-display-" + id);
  const btn = document.getElementById("note-toggle-" + id);
  if (!el || !btn) return;
  const label = btn.querySelector(".note-toggle-label");
  const icon = btn.querySelector("i");
  const isCollapsed = el.classList.contains("collapsed");
  if (isCollapsed) {
    el.classList.remove("collapsed");
    label.textContent = "عرض أقل";
    icon.setAttribute("data-lucide", "chevron-up");
  } else {
    el.classList.add("collapsed");
    label.textContent = "عرض المزيد";
    icon.setAttribute("data-lucide", "chevron-down");
  }
  if (window.lucide) lucide.createIcons();
}
function initNoteToggles() {
  document.querySelectorAll(".rich-note-display.collapsed").forEach((el) => {
    const id = el.id.replace("note-display-", "");
    const btn = document.getElementById("note-toggle-" + id);
    if (!btn) return;
    btn.style.display = el.scrollHeight > el.clientHeight + 4 ? "inline-flex" : "none";
  });
}

document.addEventListener("selectionchange", updateNoteToolbarState);

async function handleNoteImageUpload(input) {
  const file = input.files && input.files[0];
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    input.value = "";
    return;
  }
  try {
    const dataUrl = await compressImageFile(file);
    insertImageIntoNote(dataUrl);
  } catch (e) {
    console.error(e);
    alert("تعذر رفع الصورة");
  }
  input.value = "";
}
function handleNotePaste(e) {
  const items = (e.clipboardData && e.clipboardData.items) || [];
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      e.preventDefault();
      const file = item.getAsFile();
      saveNoteSelection();
      compressImageFile(file)
        .then(insertImageIntoNote)
        .catch((err) => console.error(err));
      return;
    }
  }
  const html = e.clipboardData && e.clipboardData.getData("text/html");
  if (html && html.trim()) {
    e.preventDefault();
    const cleaned = cleanPastedHTML(html);
    const editor = document.getElementById("note-editor");
    if (editor) editor.focus();
    document.execCommand("insertHTML", false, cleaned || "");
    return;
  }
  // no rich HTML available (e.g. plain unicode text) — let the browser's
  // default plain-text paste happen, this already preserves things like
  // copied ⇌ ² ₂ Δ characters since they're just normal text.
}
// keeps a formula/fraction's structure (bold, sub/sup, tables, images,
// links, our own note-frac fraction spans) when pasted from elsewhere,
// while stripping fonts/colors/junk markup so notes stay consistent.
function cleanPastedHTML(html) {
  const allowedTags = new Set([
    "B",
    "STRONG",
    "I",
    "EM",
    "U",
    "SUB",
    "SUP",
    "BR",
    "P",
    "DIV",
    "UL",
    "OL",
    "LI",
    "SPAN",
    "IMG",
    "A",
    "TABLE",
    "TBODY",
    "TR",
    "TD",
  ]);
  const div = document.createElement("div");
  div.innerHTML = html;
  div.querySelectorAll("script, style, iframe, object, embed, meta, link, head, title").forEach((el) => el.remove());
  const cleanNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 1) {
        if (!allowedTags.has(child.tagName)) {
          while (child.firstChild) child.parentNode.insertBefore(child.firstChild, child);
          child.parentNode.removeChild(child);
          return;
        }
        const isFracPart =
          child.classList.contains("note-frac") ||
          child.classList.contains("note-frac-num") ||
          child.classList.contains("note-frac-den");
        [...child.attributes].forEach((attr) => {
          const name = attr.name.toLowerCase();
          if (name === "class" && isFracPart) return;
          if (child.tagName === "IMG" && name === "src" && !attr.value.trim().toLowerCase().startsWith("javascript:"))
            return;
          if (child.tagName === "A" && name === "href" && !attr.value.trim().toLowerCase().startsWith("javascript:"))
            return;
          child.removeAttribute(attr.name);
        });
        cleanNode(child);
      } else if (child.nodeType !== 3) {
        child.remove();
      }
    });
  };
  cleanNode(div);
  return div.innerHTML;
}
/* ---------------- note drafts (sessionStorage) — survive an accidental modal close,
         cleared on explicit Cancel or a real Save ---------------- */
let noteDraftTimer = null;
function noteDraftKey(subjectId, folderId, fileId) {
  const uidPart = state.user ? state.user.uid : "anon";
  return `study-note-draft-${uidPart}-${subjectId}-${folderId}-${fileId}`;
}
function scheduleNoteDraftSave(subjectId, folderId, fileId) {
  clearTimeout(noteDraftTimer);
  noteDraftTimer = setTimeout(() => {
    const el = document.getElementById("note-editor");
    if (!el) return;
    try {
      sessionStorage.setItem(noteDraftKey(subjectId, folderId, fileId), el.innerHTML);
    } catch (e) {}
  }, 500);
}
function clearNoteDraft(subjectId, folderId, fileId) {
  try {
    sessionStorage.removeItem(noteDraftKey(subjectId, folderId, fileId));
  } catch (e) {}
}
function cancelNoteEdit(subjectId, folderId, fileId) {
  clearNoteDraft(subjectId, folderId, fileId);
  closeModal();
}
function submitNote(subjectId, folderId, fileId) {
  const editor = document.getElementById("note-editor");
  const html = editor ? editor.innerHTML : "";
  saveNoteRich(subjectId, folderId, fileId, html);
  clearNoteDraft(subjectId, folderId, fileId);
  closeModal();
}

/* ---------------- backup (export / import everything as a file) ---------------- */
function exportBackup() {
  const data = {
    app: "study-manager",
    version: 1,
    exportedAt: new Date().toISOString(),
    subjects: state.subjects,
    tasks: state.tasks,
    history: state.history || [],
    platforms: state.platforms || [],
    categories: state.categories || [],
    mistakeTypes: state.mistakeTypes || [],
    mistakes: state.mistakes || [],
    grades: state.grades || [],
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `study-backup-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function triggerImportBackup() {
  const input = document.getElementById("backup-file-input");
  if (input) input.click();
}
function handleImportBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || !Array.isArray(data.subjects) || !Array.isArray(data.tasks)) {
        alert("ملف النسخة الاحتياطية غير صالح.");
        return;
      }
      if (
        !confirm(
          "استيراد النسخة الاحتياطية هيستبدل كل البيانات الحالية (المواد، الملفات، المهام، السجل، المنصات). متأكد؟",
        )
      )
        return;
      state.subjects = data.subjects || [];
      state.tasks = data.tasks || [];
      state.history = data.history || [];
      state.platforms = data.platforms || [];
      state.categories =
        data.categories && data.categories.length ? data.categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.mistakeTypes =
        data.mistakeTypes && data.mistakeTypes.length
          ? data.mistakeTypes
          : DEFAULT_MISTAKE_TYPES.map((t) => ({ ...t }));
      state.mistakes = data.mistakes || [];
      state.grades = data.grades || [];
      state.selectedSubjectId = state.subjects[0] ? state.subjects[0].id : null;
      state.folderPath = [];
      state.view = "home";
      saveData();
      render();
    } catch (err) {
      alert("تعذر قراءة ملف النسخة الاحتياطية.");
    }
  };
  reader.readAsText(file);
  input.value = "";
}

/* ---------------- tasks (import references) ---------------- */
function importTask(subjectId, folderId, fileId) {
  const already = state.tasks.find((t) => t.subjectId === subjectId && t.folderId === folderId && t.fileId === fileId);
  if (already) return;
  state.tasks.push({ id: uid(), subjectId, folderId, fileId });
  saveData();
  render();
}
function removeTask(taskId) {
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  saveData();
  render();
}
function setTaskFilter(f) {
  state.taskFilter = f;
  render();
}
function clearCompletedTasks() {
  const doneTasks = state.tasks.filter((t) => {
    const { file } = resolveTask(t);
    return file && file.done;
  });
  if (doneTasks.length === 0) return;
  if (!confirm(`مسح ${doneTasks.length} مهمة مكتملة من اللستة؟ (السجل هيفضل محفوظ)`)) return;
  const doneIds = new Set(doneTasks.map((t) => t.id));
  state.tasks = state.tasks.filter((t) => !doneIds.has(t.id));
  saveData();
  render();
}

/* ---------------- categories (user-defined; drive the file "التصنيف" picker + overall progress breakdown) ---------------- */
function addCategory() {
  const nameInput = document.getElementById("new-cat-name");
  const colorInput = document.getElementById("new-cat-color");
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    return;
  }
  if (state.categories.some((c) => c.name === name)) {
    nameInput.focus();
    return;
  }
  state.categories.push({
    id: uid(),
    name,
    color: colorInput.value,
    isTest: false,
    countsInOverall: true,
    hasDuration: false,
  });
  nameInput.value = "";
  saveData();
  render();
}
function deleteCategory(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  if (!confirm(`حذف تصنيف "${cat.name}"؟ الملفات اللي متصنفة بيه هتفضل زي ما هي بس من غير لون مخصص.`)) return;
  state.categories = state.categories.filter((c) => c.id !== id);
  saveData();
  render();
}
function openCategoryEdit(id) {
  openModal({ type: "category-edit", categoryId: id });
}
// Files store their category by NAME (file.category === "واجب"), not by id, so a rename has to
// rewrite every file that referenced the old name — otherwise they all silently lose their
// category (badge disappears, isTest stops applying, grades drop out of قسم الاختبارات).
function renameCategoryOnFiles(oldName, newName) {
  if (oldName === newName) return 0;
  let touched = 0;
  state.subjects.forEach((subj) => {
    subjectAllFiles(subj).forEach((file) => {
      if (file.category === oldName) {
        file.category = newName;
        touched += 1;
      }
    });
  });
  return touched;
}
function submitCategoryEdit(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  const nameInput = document.getElementById("edit-cat-name");
  const colorInput = document.getElementById("edit-cat-color");
  const name = nameInput ? nameInput.value.trim() : "";
  if (!name) {
    if (nameInput) nameInput.focus();
    alert("اكتب اسم للتصنيف");
    return;
  }
  if (state.categories.some((c) => c.id !== id && c.name === name)) {
    if (nameInput) nameInput.focus();
    alert("فيه تصنيف تاني بنفس الاسم — اختار اسم مختلف");
    return;
  }
  renameCategoryOnFiles(cat.name, name);
  cat.name = name;
  if (colorInput) cat.color = colorInput.value;
  saveData();
  closeModal();
  render();
}
function renderCategoryEditModal(m) {
  const cat = state.categories.find((c) => c.id === m.categoryId);
  if (!cat) return "";
  const affected = state.subjects.reduce(
    (n, subj) => n + subjectAllFiles(subj).filter((f) => f.category === cat.name).length,
    0,
  );
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:380px; padding:22px;">
      <div class="modal-title modal-title-tight">تعديل التصنيف</div>
      <div class="modal-subtitle">${affected ? `${affected} ملف متصنف بيه حاليًا — الاسم الجديد هيتطبق عليهم كلهم` : "لا يوجد ملفات متصنفة بيه حاليًا"}</div>

      <label class="field-label">اسم التصنيف</label>
      <input id="edit-cat-name" class="field-input" value="${esc(cat.name)}" style="margin-bottom:16px;"
             onkeydown="if(event.key==='Enter') submitCategoryEdit('${cat.id}')">

      <label class="field-label field-label-lg">اللون</label>
      <div class="row-8" style="margin-bottom:12px;">
        <input id="edit-cat-color" type="color" value="${cat.color}" class="color-input">
        <div class="pill-row" style="margin-bottom:0;">
          ${SUBJECT_PALETTE.map(
            (c) =>
              `<div class="swatch" data-color="${c}" style="background:${c};" title="${c}" onclick="document.getElementById('edit-cat-color').value='${c}'"></div>`,
          ).join("")}
        </div>
      </div>
      <div class="field-hint" style="margin-bottom:20px;">اختار من الألوان الجاهزة أو افتح منتقي الألوان لأي لون تاني.</div>

      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitCategoryEdit('${cat.id}')">حفظ</button>
      </div>
    </div>
  </div>`;
}
function toggleCategoryIsTest(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  cat.isTest = !categoryIsTest(cat);
  saveData();
  render();
}
function toggleCategoryHasDuration(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  cat.hasDuration = !categoryHasDuration(cat);
  saveData();
  render();
}
function toggleCategoryCountsInOverall(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  cat.countsInOverall = cat.countsInOverall === false ? true : false;
  saveData();
  render();
}
function toggleTaskDone(t) {
  const { subj, folder, file } = resolveTask(t);
  if (!file) return;
  if (!file.done && needsActualTime(file)) {
    openModal({ type: "actual-time", subjectId: subj.id, folderId: folder.id, fileId: file.id });
    return;
  }
  file.done = !file.done;
  if (file.done) {
    recordHistory(subj, folder, file);
    file.completedAt = new Date().toISOString();
    file.reviewStage = 0;
  } else {
    unrecordHistoryToday(file.id);
    file.completedAt = null;
    file.reviewStage = 0;
  }
  saveData();
  render();
}

/* ---------------- rendering helpers ---------------- */
function ringHTML(pct, color, size, thick) {
  return `<div class="ring" style="--pct:${pct}; --ring-color:${color}; --thick:${thick}px; width:${size}px; height:${size}px;">
    <div class="mono" style="position:relative; z-index:1; text-align:center;">
      <div style="font-size:${size * 0.24}px; font-weight:600; color:var(--text); line-height:1;">${pct}%</div>
    </div>
  </div>`;
}
function folderIconSVG(color, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" style="flex-shrink:0;"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>`;
}
function renderSelectionBar() {
  const count = state.selectedItems.length;
  return `
  <div style="position:fixed; bottom:20px; left:50%; transform:translateX(-50%); z-index:40; background:var(--surface); border:1px solid var(--border-soft); border-radius:14px; box-shadow:0 8px 30px rgba(0,0,0,0.35); padding:10px 14px; display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center;">
    <span class="mono" style="font-size:12.5px; color:var(--muted); white-space:nowrap;">${count} ${count === 1 ? "عنصر محدد" : "عناصر محددة"}</span>
    <button onclick="openMoveSelected()" class="btn-primary" style="display:flex; align-items:center; gap:6px; padding:8px 14px; font-size:12.5px;">
      <i data-lucide="move" class="ico-14"></i> نقل
    </button>
    <button onclick="cutSelection()" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px; font-size:12.5px;">
      <i data-lucide="scissors" class="ico-14"></i> قص
    </button>
    <button onclick="clearSelection()" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:8px; font-size:12.5px;">
      إلغاء
    </button>
  </div>`;
}

/* ---------------- main render ---------------- */
function render() {
  const app = document.getElementById("app");
  if (!state.authChecked) {
    app.innerHTML = `<div style="height:100vh; display:flex; align-items:center; justify-content:center; color:var(--muted);">جارِ التحميل...</div>`;
    return;
  }
  if (!state.user) {
    app.innerHTML = renderAuthScreen();
    if (window.lucide) lucide.createIcons();
    return;
  }
  if (!state.loaded) {
    app.innerHTML = `<div style="height:100vh; display:flex; align-items:center; justify-content:center; color:var(--muted);">جارِ تحميل بياناتك...</div>`;
    return;
  }

  app.innerHTML = `
  <div style="max-width:1180px; margin:0 auto; padding:22px 20px 60px;">

    <!-- titlebar -->
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; flex-wrap:wrap; gap:12px;">
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="display:flex; gap:6px;">
          <span style="width:11px;height:11px;border-radius:50%;background:#EE6A5F;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#F5BD4F;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#61C554;"></span>
        </div>
        <div style="width:1px; height:20px; background:var(--border);"></div>
        <div style="font-weight:800; font-size:17px;">مكتبة الدراسة</div>
      </div>
      <div style="display:flex; gap:6px; background:var(--surface); border:1px solid var(--border-soft); border-radius:12px; padding:4px; overflow-x:auto; max-width:100%;">
        <div class="tab-btn nowrap" data-active="${state.view === "home"}" onclick="setView('home')"><i data-lucide="layout-dashboard" class="ico-15"></i> الرئيسية</div>
        <div class="tab-btn nowrap" data-active="${state.view === "explorer"}" onclick="setView('explorer')"><i data-lucide="folder-tree" class="ico-15"></i> الملفات والمواد</div>
        <div class="tab-btn nowrap" data-active="${state.view === "due-reviews"}" onclick="setView('due-reviews')"><i data-lucide="brain" class="ico-15"></i> المراجعات المستحقة</div>
        <div class="tab-btn nowrap" data-active="${state.view === "tests"}" onclick="setView('tests')"><i data-lucide="graduation-cap" class="ico-15"></i> الاختبارات</div>
        <div class="tab-btn nowrap" data-active="${state.view === "history"}" onclick="setView('history')"><i data-lucide="history" class="ico-15"></i> السجل</div>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        <div class="mono" style="font-size:12px; color:var(--muted); background:var(--surface); border:1px solid var(--border-soft); border-radius:10px; padding:8px 12px; white-space:nowrap;">${esc(todayFormatted())}</div>
        <button onclick="setView('settings')" title="الإعدادات" style="background:${state.view === "settings" ? "var(--accent-soft)" : "var(--surface-3)"}; border:none; border-radius:9px; width:34px; height:34px; display:flex; align-items:center; justify-content:center; color:${state.view === "settings" ? "var(--accent)" : "var(--muted)"}; cursor:pointer; flex-shrink:0;">
          <i data-lucide="settings" class="ico-15"></i>
        </button>
      </div>
    </div>

    ${
      state.view === "home"
        ? renderHome()
        : state.view === "explorer"
          ? renderExplorer()
          : state.view === "due-reviews"
            ? renderDueReviewsSection()
            : state.view === "tests"
              ? renderTestsView()
              : state.view === "settings"
                ? renderSettingsView()
                : renderHistory()
    }
  </div>

    ${state.modal ? renderModal() : ""}
    ${state.view === "explorer" && state.selectedItems.length > 0 ? renderSelectionBar() : ""}
  `;
  if (window.lucide) lucide.createIcons();
  if (state.modal) focusModalInput();
  if (state.modal && (state.modal.type === "file" || state.modal.type === "actual-time")) scrollDurationSelection();
  initNoteToggles();
  updateToTopBtn();
}

function focusModalInput() {
  const ids = {
    subject: "subj-name-input",
    folder: "folder-name-input",
    file: "f-title",
    note: "note-editor",
    platform: "platform-name-input",
    "platform-edit": "platform-name-input",
    "category-edit": "edit-cat-name",
  };
  const id = ids[state.modal.type];
  if (!id) return;
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.focus();
    if (el.select) el.select();
    else if (el.id === "note-editor") {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, 30);
}

/* ---------------- AUTH SCREEN ---------------- */
function renderAuthScreen() {
  const isSignup = state.authMode === "signup";
  return `
  <div style="min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px;">
    <div class="dash-card" style="width:100%; max-width:380px; padding:28px;">
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:22px;">
        <div style="width:38px; height:38px; border-radius:11px; background:var(--accent-soft); display:flex; align-items:center; justify-content:center;">
          <i data-lucide="book-open" style="width:19px;height:19px; color:var(--accent);"></i>
        </div>
        <div>
          <div style="font-weight:800; font-size:16px;">مكتبة الدراسة</div>
          <div class="t-muted-sm">${isSignup ? "إنشاء حساب جديد" : "تسجيل الدخول لحسابك"}</div>
        </div>
      </div>

      <label class="field-label">الإيميل</label>
      <input id="auth-email" type="email" class="field-input" placeholder="example@email.com" style="margin-bottom:14px;" onkeydown="authFieldsOnEnter(event)">

      <label class="field-label">الباسورد</label>
      <div style="position:relative; margin-bottom:8px;">
        <input id="auth-password" type="${state.authPwVisible ? "text" : "password"}" class="field-input" placeholder="6 حروف/أرقام على الأقل" style="padding-left:40px;" onkeydown="authFieldsOnEnter(event)">
        <button type="button" onclick="togglePasswordVisibility()" style="position:absolute; left:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--muted); cursor:pointer; display:flex; align-items:center; padding:4px;">
          <i id="auth-pw-toggle-icon" data-lucide="${state.authPwVisible ? "eye-off" : "eye"}" style="width:16px;height:16px;"></i>
        </button>
      </div>

      ${state.authError ? `<div style="color:#F2795B; font-size:12.5px; margin-bottom:10px;">${esc(state.authError)}</div>` : ""}

      <button class="btn-primary" style="width:100%; margin-top:10px; opacity:${state.authBusy ? 0.6 : 1};" ${state.authBusy ? "disabled" : ""} onclick="submitAuth()">
        ${state.authBusy ? "جارِ التحميل..." : isSignup ? "إنشاء الحساب" : "تسجيل الدخول"}
      </button>

      <div style="text-align:center; margin-top:16px; font-size:13px; color:var(--muted);">
        ${isSignup ? "عندك حساب بالفعل؟" : "لسه معملتش حساب؟"}
        <span style="color:var(--accent); cursor:pointer; font-weight:700;" onclick="switchAuthMode('${isSignup ? "login" : "signup"}')">${isSignup ? "تسجيل الدخول" : "إنشاء حساب"}</span>
      </div>
    </div>
  </div>`;
}

/* ---------------- HOME VIEW ---------------- */

function renderDueReviewsSection() {
  const due = getDueReviews();
  return `
    <div class="dash-card" style="padding:18px; margin-bottom:20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
        <div style="font-weight:800; font-size:16px; display:flex; align-items:center; gap:8px;">
          <i data-lucide="brain" style="width:17px;height:17px; color:var(--success);"></i> مراجعات مستحقة
        </div>
        ${due.length > 0 ? `<span class="mono t-faint-sm">${due.length} ${due.length === 1 ? "مراجعة" : "مراجعات"}</span>` : ""}
      </div>
      ${
        due.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:20px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13px;">مفيش مراجعات مستحقة دلوقتي — هتظهر هنا تلقائي بعد يوم، 3 أسابيع، وشهر من إنجاز كل ملف</div>
        </div>
      `
          : `
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${due
            .map(
              (d) => `
          <div class="file-row" style="display:flex; align-items:center; gap:12px; padding:11px 12px; border:1px solid var(--border-soft); border-radius:11px; cursor:pointer;" onclick="goToFileInExplorer('${d.subj.id}','${d.folder.id}','${d.file.id}')">
            <div style="width:22px; height:22px; border-radius:7px; background:var(--success-soft); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
              <i data-lucide="brain" style="width:13px;height:13px; color:var(--success);"></i>
            </div>
            <div class="grow">
              <div style="font-weight:600; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(d.file.title)}</div>
              <div style="display:flex; align-items:center; gap:8px; margin-top:4px; flex-wrap:wrap;">
                <span class="badge" style="background:var(--success-soft); color:var(--success);">${esc(REVIEW_STAGE_LABELS[d.stage] || "مراجعة")}</span>
                <span class="t-faint-sm">${esc(d.subj.name)} / ${esc(d.folder.name)}</span>
              </div>
            </div>
            <button onclick="event.stopPropagation(); markReviewDone('${d.subj.id}','${d.folder.id}','${d.file.id}')" class="btn-primary" style="padding:7px 14px; font-size:12.5px; flex-shrink:0;">راجعتها</button>
          </div>`,
            )
            .join("")}
        </div>
      `
      }
    </div>`;
}

function renderPlatformsSection() {
  return `
    <div class="dash-card" style="padding:18px; margin-bottom:20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
        <div style="font-weight:800; font-size:16px;">المنصات</div>
        <button onclick="openModal({type:'platform'})" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px;">
  <i data-lucide="plus" class="ico-14"></i> منصة جديدة
</button>
${
  state.platforms.length > 0
    ? `
<button onclick="openModal({type:'link-subjects'})" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px;">
  <i data-lucide="link" class="ico-14"></i> ربط المواد
</button>`
    : ""
}
      </div>
      ${
        state.platforms.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:24px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13px;">لسه مفيش منصات مضافة — أضف منصاتك (زي يوتيوب، نون، إدراك...) وابدأ تربط المواد بيها</div>
        </div>
      `
          : `
        <div style="display:flex; gap:14px; flex-wrap:wrap;">
          ${state.platforms
            .map(
              (p) => `
          <div style="display:flex; flex-direction:column; align-items:center; gap:6px; width:74px; position:relative; ${p.link ? "cursor:pointer;" : ""}" ${p.link ? `onclick="window.open('${esc(p.link)}', '_blank')"` : ""}>
            <button onclick="event.stopPropagation(); deletePlatform('${p.id}')" title="حذف" style="position:absolute; top:-6px; left:-2px; background:var(--surface-3); border:none; border-radius:50%; width:18px; height:18px; display:flex; align-items:center; justify-content:center; color:var(--faint); cursor:pointer; z-index:1;">
              <i data-lucide="x" style="width:10px;height:10px;"></i>
            </button>
            <div style="width:52px; height:52px; border-radius:14px; background:var(--surface-3); border:1px solid var(--border-soft); display:flex; align-items:center; justify-content:center; overflow:hidden;">
              ${p.logoUrl ? `<img src="${esc(p.logoUrl)}" alt="${esc(p.name)}" style="width:100%; height:100%; object-fit:contain; padding:6px;" onerror="this.style.display='none'">` : `<i data-lucide="layout-grid" style="width:22px;height:22px; color:var(--faint);"></i>`}
            </div>
            <button onclick="event.stopPropagation(); openModal({type:'platform-edit', platformId:'${p.id}'})" title="تعديل" style="position:absolute; top:-6px; right:-2px; background:var(--surface-3); border:none; border-radius:50%; width:18px; height:18px; display:flex; align-items:center; justify-content:center; color:var(--faint); cursor:pointer; z-index:1;">
              <i data-lucide="pencil" style="width:9px;height:9px;"></i>
            </button>
            <div style="font-size:11px; color:var(--muted); text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; width:100%;">${esc(p.name)}</div>
          </div>`,
            )
            .join("")}
        </div>
      `
      }
    </div>`;
}

function renderSettingsView() {
  return `
    <div style="display:flex; flex-direction:column; gap:20px; max-width:640px;">

      <div class="dash-card" style="padding:18px;">
        <div class="row-between" style="margin-bottom:10px;">
          <div class="modal-title" style="margin-bottom:0;">الوقت الفعلي</div>
          <div class="cat-pill" data-selected="${!!(state.settings && state.settings.trackActualTime)}" style="font-size:12px; padding:6px 12px;" onclick="toggleTrackActualTime()">
            <i data-lucide="timer" class="ico-12" style="vertical-align:-2px;"></i> ${state.settings && state.settings.trackActualTime ? "مفعّل" : "متوقف"}
          </div>
        </div>
        <div style="color:var(--muted); font-size:12.5px;">لما تكمّل ملف من تصنيف مفعّل عليه "ليه مدة"، هيظهرلك نفس اختيار الساعات والدقائق تسجّل فيه خدت قد إيه فعليًا، وتشوف بعدها المدة المتوقعة جنب الفعلية.</div>
      </div>

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">النسخة الاحتياطية</div>
        <div style="color:var(--muted); font-size:12.5px; margin-bottom:14px;">حمّل نسخة من كل بياناتك (المواد، الملفات، المهام، السجل، المنصات، التصنيفات)، أو ارفع نسخة قديمة لاستعادتها.</div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button onclick="exportBackup()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="download" class="ico-15"></i> تصدير نسخة احتياطية
          </button>
          <button onclick="triggerImportBackup()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="upload" class="ico-15"></i> استيراد نسخة احتياطية
          </button>
        </div>
        <input type="file" id="backup-file-input" accept=".json,application/json" style="display:none" onchange="handleImportBackup(this)">
      </div>

      ${renderPlatformsSection()}

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">بيانات الحساب</div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <div>
            <div style="font-size:12px; color:var(--muted); margin-bottom:3px;">الإيميل</div>
            <div class="mono" style="font-size:13.5px; font-weight:600;">${esc(state.user.email || "")}</div>
          </div>
          <button onclick="doLogout()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="log-out" class="ico-15"></i> تسجيل الخروج
          </button>
        </div>
      </div>

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">تغيير كلمة السر</div>
        <label class="field-label">كلمة السر الحالية</label>
        <input id="pw-current" type="password" class="field-input" style="margin-bottom:14px;">
        <label class="field-label">كلمة السر الجديدة</label>
        <input id="pw-new" type="password" class="field-input" placeholder="6 حروف/أرقام على الأقل" style="margin-bottom:14px;">
        <label class="field-label">تأكيد كلمة السر الجديدة</label>
        <input id="pw-confirm" type="password" class="field-input" style="margin-bottom:14px;">
        ${
          state.settingsPwMsg
            ? `<div style="font-size:12.5px; margin-bottom:12px; color:${state.settingsPwMsgType === "success" ? "var(--success)" : "#F2795B"};">${esc(state.settingsPwMsg)}</div>`
            : ""
        }
        <button onclick="submitPasswordChange()" class="btn-primary" style="opacity:${state.settingsPwBusy ? 0.6 : 1};" ${state.settingsPwBusy ? "disabled" : ""}>
          ${state.settingsPwBusy ? "جارِ الحفظ..." : "حفظ كلمة السر الجديدة"}
        </button>
      </div>

    </div>`;
}
function passwordChangeErrorMessage(e) {
  const code = (e && e.code) || "";
  if (code.includes("wrong-password") || code.includes("invalid-credential")) return "كلمة السر الحالية غلط";
  if (code.includes("weak-password")) return "كلمة السر الجديدة لازم تكون 6 حروف/أرقام على الأقل";
  if (code.includes("requires-recent-login")) return "لازم تسجل خروج وتدخل تاني قبل ما تقدر تغيّر كلمة السر";
  if (code.includes("network-request-failed")) return "مفيش اتصال بالإنترنت";
  return "حصل خطأ، حاول تاني";
}
async function submitPasswordChange() {
  const current = (document.getElementById("pw-current") || {}).value || "";
  const next = (document.getElementById("pw-new") || {}).value || "";
  const confirmPw = (document.getElementById("pw-confirm") || {}).value || "";
  if (!current || !next || !confirmPw) {
    state.settingsPwMsg = "من فضلك املأ كل الحقول";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  if (next.length < 6) {
    state.settingsPwMsg = "كلمة السر الجديدة لازم تكون 6 حروف/أرقام على الأقل";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  if (next !== confirmPw) {
    state.settingsPwMsg = "كلمة السر الجديدة والتأكيد مش متطابقين";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  state.settingsPwBusy = true;
  state.settingsPwMsg = "";
  render();
  try {
    const cred = firebase.auth.EmailAuthProvider.credential(state.user.email, current);
    await auth.currentUser.reauthenticateWithCredential(cred);
    await auth.currentUser.updatePassword(next);
    state.settingsPwMsg = "اتغيرت كلمة السر بنجاح";
    state.settingsPwMsgType = "success";
  } catch (e) {
    state.settingsPwMsg = passwordChangeErrorMessage(e);
    state.settingsPwMsgType = "error";
  }
  state.settingsPwBusy = false;
  render();
}

function renderHome() {
  const t = taskStats();
  const o = overallStats();
  const dueCount = getDueReviews().length;
  const showReviewNotice = dueCount > 0 && !isReviewNoticeDismissed();
  const doneCount = state.tasks.reduce((n, tk) => {
    const { file } = resolveTask(tk);
    return n + (file && file.done ? 1 : 0);
  }, 0);
  const filteredTasks = state.tasks.filter((tk) => {
    const { file } = resolveTask(tk);
    if (!file) return false;
    if (state.taskFilter === "pending") return !file.done;
    if (state.taskFilter === "done") return file.done;
    return true;
  });
  return `
    ${
      showReviewNotice
        ? `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; background:var(--success-soft); border:1px solid var(--success); border-radius:12px; padding:10px 14px; margin-bottom:16px; cursor:pointer;" onclick="setView('due-reviews')">
      <div style="display:flex; align-items:center; gap:8px; font-size:12.5px; color:var(--success); font-weight:600;">
        <i data-lucide="bell" class="ico-14"></i>
        عليك ${dueCount} ${dueCount === 1 ? "مراجعة مستحقة" : "مراجعات مستحقة"} النهاردة
      </div>
      <button onclick="event.stopPropagation(); dismissReviewNotice()" title="إخفاء لحد بكرة" style="background:none; border:none; color:var(--success); cursor:pointer; padding:4px; flex-shrink:0;">
        <i data-lucide="x" class="ico-14"></i>
      </button>
    </div>`
        : ""
    }

    <div class="dash-card" style="padding:20px; margin-bottom:20px;">
      <div class="row-between" style="margin-bottom:16px;">
        <div style="font-weight:800; font-size:15px;">التقدم الكلي في الدراسة</div>
        <button onclick="openModal({type:'categories'})" class="btn-ghost btn-sm row">
          <i data-lucide="settings-2" class="ico-13"></i> إدارة التصنيفات
        </button>
      </div>
      <div style="display:flex; align-items:center; gap:22px; flex-wrap:wrap; margin-bottom:${o.categories.length ? "18px" : "0"};">
        <div style="display:flex; align-items:center; gap:16px;">
          ${ringHTML(o.pct, "var(--success)", 88, 9)}
          <div>
            <div style="color:var(--muted); font-size:13px; margin-bottom:2px;">نسبة إنجاز كل الملفات</div>
            <div style="font-size:26px; font-weight:800;">${o.pct}%</div>
          </div>
        </div>
        <div style="width:1px; align-self:stretch; background:var(--border);"></div>
        <div style="display:flex; gap:22px; flex-wrap:wrap;">
          <div><div class="t-muted">مكتملة</div><div class="mono" style="font-size:22px; font-weight:600; color:var(--success);">${o.done}</div></div>
          <div><div class="t-muted">متبقية</div><div class="mono" style="font-size:22px; font-weight:600; color:var(--warning);">${o.remaining}</div></div>
          <div><div class="t-muted">إجمالي الملفات</div><div class="mono" style="font-size:22px; font-weight:600;">${o.total}</div></div>
        </div>
      </div>
      ${
        o.categories.length
          ? `
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; padding-top:16px; border-top:1px solid var(--border-soft);">
        ${o.categories
          .map((c) => {
            const color = getCategoryColor(c.name);
            return `
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
              <span style="font-size:12.5px; font-weight:600; display:flex; align-items:center; gap:6px;">
                <span style="width:9px;height:9px;border-radius:50%;background:${color}; flex-shrink:0;"></span>
                ${esc(c.name)}
              </span>
              <span class="mono t-muted-sm">${c.done} من ${c.total}</span>
            </div>
            <div class="mini-bar"><div style="width:${c.pct}%; background:${color};"></div></div>
          </div>`;
          })
          .join("")}
      </div>`
          : ""
      }
      ${
        o.excludedCategoryCount > 0
          ? `<div onclick="openModal({type:'categories'})" style="cursor:pointer; opacity:0.55; font-size:11px; color:var(--muted); margin-top:12px; display:flex; align-items:center; gap:5px;">
              <i data-lucide="eye-off" class="ico-11"></i> ${excludedCategoriesLabel(o.excludedCategoryCount)}
            </div>`
          : ""
      }
    </div>

    ${missingSectionHTML()}

    <div class="dash-card" style="padding:18px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; flex-wrap:wrap; gap:10px;">
        <div style="font-weight:800; font-size:16px;">مهامي المختارة</div>
        <button onclick="openModal({type:'import'})" class="btn-primary" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="plus" class="ico-15"></i> استيراد ملف كمهمة
        </button>
      </div>
      ${
        t.total > 0
          ? `<div style="display:flex; gap:20px; flex-wrap:wrap; margin-bottom:14px; font-size:13px;">
        <div><span class="t-muted">إجمالي</span> <span class="mono" style="font-weight:700;">${t.total}</span></div>
        <div><span class="t-muted">خلصتها</span> <span class="mono" style="font-weight:700; color:var(--success);">${t.done}</span></div>
        <div><span class="t-muted">متبقية</span> <span class="mono" style="font-weight:700; color:var(--warning);">${t.remaining}</span></div>
      </div>`
          : ""
      }

      ${
        state.tasks.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:50px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13.5px;">لسه ما اخترتش مهام — ضيف من "الناقص عليك" فوق، أو دوس "استيراد ملف كمهمة"</div>
        </div>
      `
          : `
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:10px;">
          <div style="display:flex; gap:6px;">
            <div class="cat-pill" data-selected="${state.taskFilter === "all"}" onclick="setTaskFilter('all')">الكل (${state.tasks.length})</div>
            <div class="cat-pill" data-selected="${state.taskFilter === "pending"}" onclick="setTaskFilter('pending')">متبقي (${state.tasks.length - doneCount})</div>
            <div class="cat-pill" data-selected="${state.taskFilter === "done"}" onclick="setTaskFilter('done')">مكتمل (${doneCount})</div>
          </div>
          ${
            doneCount > 0
              ? `<button onclick="clearCompletedTasks()" class="btn-ghost btn-sm row">
                  <i data-lucide="eraser" class="ico-13"></i> امسح المكتملة
                </button>`
              : ""
          }
        </div>
        ${
          filteredTasks.length === 0
            ? `
          <div style="text-align:center; color:var(--faint); padding:30px 20px; border:1.5px dashed var(--border); border-radius:12px;">
            <div style="font-size:13px;">مفيش مهام في الفلتر ده</div>
          </div>
        `
            : `
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${filteredTasks.map(taskRow).join("")}
          </div>
        `
        }
      `
      }
    </div>
  `;
}

function taskRow(t) {
  const { subj, folder, file } = resolveTask(t);
  if (!file) return "";
  const noteExists = hasNoteContent(file);
  return `
  <div class="file-row" style="display:flex; align-items:flex-start; gap:12px; padding:11px 12px; border:1px solid var(--border-soft); border-radius:11px; ${file.done ? "opacity:0.6;" : ""}">
    <div class="check-btn" data-done="${file.done}" onclick='toggleTaskDone(${JSON.stringify(t)})' style="margin-top:1px;">
      ${file.done ? '<i data-lucide="check" style="width:14px;height:14px;color:#06110B;"></i>' : ""}
    </div>
    <div class="grow">
      <div style="font-weight:600; font-size:14px; ${file.done ? "text-decoration:line-through; text-decoration-color:var(--faint);" : ""} overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(file.title)}</div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:5px; flex-wrap:wrap;">
        ${categoryBadgeHTML(file.category, subj)}
        ${durationChipHTML(file)}
        <span class="t-faint-sm">${esc(subj.name)} / ${esc(folder.name)}</span>
        ${file.link ? `<a href="${esc(file.link)}" target="_blank" rel="noopener" style="color:var(--accent); display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="play-circle" class="ico-12"></i> ادخل الدرس</a>` : ""}
        ${file.pdfLink ? `<a href="${esc(file.pdfLink)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="file-text" class="ico-12"></i> PDF</a>` : ""}
        <span onclick="openModal({type:'note', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${file.id}'})" style="color:${noteExists ? "var(--warning)" : "var(--faint)"}; cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="sticky-note" class="ico-12"></i> ${noteExists ? "تعديل الملاحظة" : "إضافة ملاحظة"}</span>
      </div>
      ${
        noteExists
          ? `
      <div id="note-display-${file.id}" class="rich-note-display collapsed">${file.noteHtml || `<p>${esc(file.note)}</p>`}</div>
      <div id="note-toggle-${file.id}" class="note-toggle-btn" onclick="toggleNoteExpand('${file.id}')">
        <span class="note-toggle-label">عرض المزيد</span><i data-lucide="chevron-down" class="ico-12"></i>
      </div>`
          : ""
      }
    </div>
    <button class="hover-actions" onclick="removeTask('${t.id}')" title="إزالة من المهام" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="x" class="ico-15"></i>
    </button>
  </div>`;
}

/* ---------------- EXPLORER VIEW (subjects -> nested folders -> files) ---------------- */
function renderExplorer() {
  const selectedSubj = getSubject(state.selectedSubjectId);

  return `
    <div class="explorer-row">
      <div class="dash-card explorer-sidebar" style="flex-shrink:0; overflow:hidden;">
        <div style="padding:12px 14px 8px; color:var(--muted); font-size:12px; font-weight:700; letter-spacing:.3px;">المواد</div>
        <div>
          ${state.subjects
            .map((s) => {
              const st = subjectStats(s);
              const active = s.id === state.selectedSubjectId;
              return `
            <div class="sidebar-item" data-active="${active}" style="display:flex; align-items:center; justify-content:space-between; padding:9px 14px; cursor:pointer;" onclick="selectSubject('${s.id}')">
              <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                ${subjectIconHTML(s)}
                <span style="font-size:13.5px; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.name)}</span>
              </div>
              <span class="mono" style="font-size:11px; color:var(--faint); flex-shrink:0;">${st.pct}%</span>
            </div>`;
            })
            .join("")}
        </div>
        <div style="padding:10px 14px 14px;">
          <button onclick="openModal({type:'subject'})" style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px; background:none; border:1.5px dashed var(--border); color:var(--muted); border-radius:10px; padding:9px; font-size:13px; font-weight:600; cursor:pointer;">
            <i data-lucide="plus" class="ico-15"></i> مادة جديدة
          </button>
        </div>
      </div>

      <div class="dash-card" style="flex:1; min-width:0; padding:18px;">
        ${
          !selectedSubj
            ? `
          <div style="text-align:center; color:var(--faint); padding:60px 20px;">
            <i data-lucide="folder-open" style="width:34px;height:34px; margin-bottom:10px;"></i>
            <div style="font-size:14px;">أضف مادة من القائمة الجانبية لتبدأ إضافة الفولدرات والملفات</div>
          </div>
        `
            : renderFolderLevel(selectedSubj)
        }
      </div>
    </div>
  `;
}

// Renders whatever level of the folder tree the user is currently browsing (subject root,
// or any nested folder), based on state.folderPath. Folders can contain subfolders (تفرعات)
// as well as files at the same time.
function renderFolderLevel(subj) {
  const path = state.folderPath;
  const trail = getPathTrail(subj, path);
  const folder = trail.length ? trail[trail.length - 1] : null;
  const foldersArr = folder ? folder.folders || [] : subj.folders || [];
  const directFiles = folder ? folder.files || [] : [];
  const doneCount = directFiles.filter((x) => x.done).length;
  const sStats = subjectStats(subj);

  const breadcrumbHTML = `
    <div style="display:flex; align-items:center; gap:6px; margin-bottom:14px; font-size:12.5px; flex-wrap:wrap;">
      <span class="crumb" onclick="goToDepth(-1)" style="${trail.length ? "" : "color:var(--text); font-weight:700;"}">${esc(subj.name)}</span>
      ${trail
        .map(
          (f, i) => `
        <i data-lucide="chevron-left" style="width:13px;height:13px; color:var(--faint);"></i>
        <span class="crumb" onclick="goToDepth(${i})" style="${i === trail.length - 1 ? "color:var(--text); font-weight:700;" : ""}">${esc(f.name)}</span>
      `,
        )
        .join("")}
    </div>
  `;

  const headerHTML = `
    <div class="row-between" style="margin-bottom:16px;">
      <div style="display:flex; align-items:center; gap:11px;">
        ${
          folder
            ? `
          <button onclick="goUp()" style="background:var(--surface-3); border:none; border-radius:9px; width:32px; height:32px; display:flex; align-items:center; justify-content:center; color:var(--muted); cursor:pointer; flex-shrink:0;">
            <i data-lucide="arrow-right" class="ico-16"></i>
          </button>
        `
            : subjectIconHTML(subj, 22)
        }
        <div>
          <div style="font-weight:800; font-size:17px;">${folder ? esc(folder.name) : esc(subj.name)}</div>
          <div class="mono t-muted-sm">${
            folder
              ? `${doneCount}/${directFiles.length} ملف مباشر في الفولدر ده`
              : `${sStats.done}/${sStats.total} ملف مكتمل · ${sStats.pct}%`
          }</div>
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${
          state.clipboard && state.clipboard.length
            ? `
        <div style="display:flex; align-items:center; gap:2px; background:var(--accent-soft); border-radius:10px; padding-left:4px;">
          <button onclick="pasteClipboard()" style="display:flex; align-items:center; gap:6px; background:none; border:none; color:var(--accent); cursor:pointer; padding:8px 10px; font-size:13px; font-weight:600;">
            <i data-lucide="clipboard-paste" class="ico-15"></i> لصق (${state.clipboard.length})
          </button>
          <button onclick="cancelClipboard()" title="إلغاء القص" style="background:none; border:none; color:var(--accent); cursor:pointer; padding:6px;">
            <i data-lucide="x" class="ico-13"></i>
          </button>
        </div>`
            : ""
        }
        <button onclick="toggleSelectionMode()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="${state.selectionMode ? "x" : "check-square"}" style="width:15px;height:15px;"></i> ${state.selectionMode ? "إلغاء التحديد" : "تحديد"}
        </button>
        <button onclick='openModal({type:"folder", subjectId:"${subj.id}", parentFolderId:${folder ? `"${folder.id}"` : null}})' class="btn-primary" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="folder-plus" class="ico-15"></i> فولدر جديد
        </button>
        ${
          folder
            ? `
          <button onclick='openModal({type:"file", subjectId:"${subj.id}", folderId:"${folder.id}"})' class="btn-primary" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="plus" class="ico-15"></i> ملف جديد
          </button>
        `
            : `
          <button onclick="deleteSubject('${subj.id}')" title="حذف المادة" style="background:none; border:1px solid var(--border); border-radius:10px; padding:0 12px; color:var(--faint); cursor:pointer;">
            <i data-lucide="trash-2" class="ico-15"></i>
          </button>
        `
        }
      </div>
    </div>
  `;

  const gridHTML =
    foldersArr.length === 0
      ? `
      <div style="text-align:center; color:var(--faint); padding:${folder ? "26px" : "48px"} 20px; border:1.5px dashed var(--border); border-radius:12px; ${folder ? "margin-bottom:16px;" : ""}">
        <div style="font-size:13.5px;">لا توجد فولدرات فرعية بعد${folder ? " — تقدر تضيف فولدر جواه" : ""}</div>
      </div>
    `
      : `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(160px,1fr)); gap:12px; ${folder ? "margin-bottom:20px;" : ""}">
        ${foldersArr
          .map((f) => {
            const files = collectFiles(f);
            const done = files.filter((x) => x.done).length;
            const subCount = (f.folders || []).length;
            return `
          <div class="folder-card" style="border:1px solid var(--border-soft); border-radius:13px; padding:16px; cursor:pointer; position:relative;" onclick="${state.selectionMode ? `toggleSelectItem('folder','${subj.id}','${f.id}')` : `openFolder('${f.id}')`}" ${state.selectionMode ? "" : `ondragover="onRowDragOver(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')" ondragleave="onRowDragLeave(event)" ondrop="onRowDrop(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')"`}>
            ${
              state.selectionMode
                ? `<div class="sel-check" data-checked="${isSelected("folder", subj.id, f.id)}" style="position:absolute; top:6px; right:6px; z-index:2;">
                  ${isSelected("folder", subj.id, f.id) ? '<i data-lucide="check" style="width:12px;height:12px;color:#06110B;"></i>' : ""}
                </div>`
                : `<div class="hover-actions" style="position:absolute; top:6px; left:6px; display:flex; gap:2px;">
              <button onclick="event.stopPropagation(); openModal({type:'folder', subjectId:'${subj.id}', parentFolderId:${folder ? `'${folder.id}'` : "null"}, folderId:'${f.id}'})" title="إعادة تسمية" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="pencil" class="ico-13"></i>
              </button>
              <button onclick="event.stopPropagation(); openModal({type:'move-folder', subjectId:'${subj.id}', folderId:'${f.id}'})" title="نقل الفولدر" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="move" class="ico-13"></i>
              </button>
              <button onclick="event.stopPropagation(); deleteFolder('${subj.id}','${f.id}')" title="حذف الفولدر" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="x" class="ico-13"></i>
              </button>
            </div>
            <div class="drag-handle" draggable="true" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()" ondragstart="onRowDragStart(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')" ondragend="onRowDragEnd(event)" style="position:absolute; bottom:8px; left:8px;">
              <i data-lucide="grip-vertical" class="ico-13"></i>
            </div>`
            }
            ${folderIconSVG(subj.color, 30)}
            <div style="font-weight:700; font-size:14px; margin-top:10px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.name)}</div>
            <div class="mono" style="font-size:11.5px; color:var(--faint); margin-top:3px;">${done}/${files.length} ملف${subCount ? " · " + subCount + " فولدر فرعي" : ""}</div>
          </div>`;
          })
          .join("")}
      </div>
    `;

  const filesHTML = !folder
    ? ""
    : directFiles.length === 0
      ? `
      <div style="text-align:center; color:var(--faint); padding:36px 20px; border:1.5px dashed var(--border); border-radius:12px;">
        <div style="font-size:13.5px;">لا توجد ملفات مباشرة في "${esc(folder.name)}" بعد</div>
      </div>
    `
      : `
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${directFiles.map((f) => renderFileRow(subj, folder, f)).join("")}
      </div>
    `;

  return breadcrumbHTML + headerHTML + gridHTML + filesHTML;
}

function renderFileRow(subj, folder, f) {
  const alreadyTask = state.tasks.some((t) => t.fileId === f.id && t.folderId === folder.id && t.subjectId === subj.id);
  const noteExists = hasNoteContent(f);
  const cat = state.categories.find((c) => c.name === f.category);
  const excludedFromOverall = !!(cat && cat.countsInOverall === false);
  const grade = categoryIsTest(cat) ? gradeForFile(f.id) : null;
  const gradePct = grade ? gradeItemPct(grade) : null;
  return `
  <div id="file-row-${f.id}" class="file-row" style="display:flex; align-items:flex-start; gap:12px; padding:11px 12px; border:1px solid var(--border-soft); border-radius:11px; ${f.done ? "opacity:0.6;" : ""}" ${state.selectionMode ? "" : `ondragover="onRowDragOver(event,'file','${subj.id}','${folder.id}','${f.id}')" ondragleave="onRowDragLeave(event)" ondrop="onRowDrop(event,'file','${subj.id}','${folder.id}','${f.id}')"`}>
    ${
      state.selectionMode
        ? `<div class="sel-check" data-checked="${isSelected("file", subj.id, folder.id, f.id)}" onclick="toggleSelectItem('file','${subj.id}','${folder.id}','${f.id}')" style="margin-top:1px;">
      ${isSelected("file", subj.id, folder.id, f.id) ? '<i data-lucide="check" style="width:12px;height:12px;color:#06110B;"></i>' : ""}
    </div>`
        : ""
    }
    <div class="check-btn" data-done="${f.done}" onclick="toggleFile('${subj.id}','${folder.id}','${f.id}')" style="margin-top:1px;">
      ${f.done ? '<i data-lucide="check" style="width:14px;height:14px;color:#06110B;"></i>' : ""}
    </div>
    <div class="grow">
      <div style="display:flex; align-items:center; gap:8px;">
        <div style="font-weight:600; font-size:14px; ${f.done ? "text-decoration:line-through; text-decoration-color:var(--faint);" : ""} overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.title)}</div>
        ${gradePct !== null ? `<span class="mono" style="font-size:11px; font-weight:700; padding:2px 7px; border-radius:20px; flex-shrink:0; background:${gradePct >= 50 ? "var(--success-soft)" : "rgba(242,121,91,0.14)"}; color:${gradePct >= 50 ? "var(--success)" : "#F2795B"};">${gradePct}%</span>` : ""}
      </div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:5px; flex-wrap:wrap;">
        ${categoryBadgeHTML(f.category, subj)}
        ${durationChipHTML(f)}
        ${excludedFromOverall ? `<span title="التصنيف ده مستبعد من حساب التقدم الكلي" style="font-size:10.5px; color:var(--faint); opacity:0.7; display:flex; align-items:center; gap:3px;"><i data-lucide="eye-off" style="width:10px;height:10px;"></i> غير محسوب في التقدم</span>` : ""}
        ${f.link ? `<a href="${esc(f.link)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="link-2" class="ico-12"></i> رابط الدرس</a>` : ""}
        ${f.pdfLink ? `<a href="${esc(f.pdfLink)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="file-text" class="ico-12"></i> PDF</a>` : ""}
        ${alreadyTask ? `<span style="font-size:11px; color:var(--success); display:flex; align-items:center; gap:3px;"><i data-lucide="check-circle" class="ico-11"></i> ضمن المهام</span>` : `<span onclick="importTask('${subj.id}','${folder.id}','${f.id}')" style="font-size:11px; color:var(--accent); cursor:pointer; font-weight:600; display:flex; align-items:center; gap:3px;"><i data-lucide="import" class="ico-11"></i> إضافة كمهمة</span>`}
        <span onclick="openModal({type:'note', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})" style="color:${noteExists ? "var(--warning)" : "var(--faint)"}; cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="sticky-note" class="ico-12"></i> ${noteExists ? "تعديل الملاحظة" : "إضافة ملاحظة"}</span>
        ${categoryIsTest(cat) ? `<span onclick="goToFileInTests('${subj.id}','${folder.id}','${f.id}')" style="color:var(--accent); cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="graduation-cap" class="ico-12"></i> فتح في الاختبارات</span>` : ""}
      </div>
      ${
        noteExists
          ? `
      <div id="note-display-${f.id}" class="rich-note-display collapsed">${f.noteHtml || `<p>${esc(f.note)}</p>`}</div>
      <div id="note-toggle-${f.id}" class="note-toggle-btn" onclick="toggleNoteExpand('${f.id}')">
        <span class="note-toggle-label">عرض المزيد</span><i data-lucide="chevron-down" class="ico-12"></i>
      </div>`
          : ""
      }
    </div>
    <div class="hover-actions" style="display:flex; gap:4px; flex-shrink:0;">
      <button onclick='openModal({type:"file", subjectId:"${subj.id}", folderId:"${folder.id}", fileId:"${f.id}"})' title="تعديل" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="pencil" class="ico-14"></i>
      </button>
      <button onclick="openModal({type:'move-file', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})" title="نقل الملف" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="move" class="ico-14"></i>
      </button>
      <button onclick="deleteFile('${subj.id}','${folder.id}','${f.id}')" title="حذف" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="trash-2" class="ico-14"></i>
      </button>
    </div>
    ${
      state.selectionMode
        ? ""
        : `<div class="drag-handle" draggable="true" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()" ondragstart="onRowDragStart(event,'file','${subj.id}','${folder.id}','${f.id}')" ondragend="onRowDragEnd(event)" style="margin-top:1px;">
      <i data-lucide="grip-vertical" class="ico-14"></i>
    </div>`
    }
  </div>`;
}

/* ---------------- HISTORY VIEW (what got done, grouped by day) ---------------- */
function dateStrToDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function dateObjToStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function historyStats() {
  const history = state.history || [];
  if (!history.length) return null;
  const dateSet = new Set(history.map((h) => h.date));
  const dates = [...dateSet].sort();
  const firstDate = dates[0];
  const today = todayStr();
  const daysSinceStart = Math.round((dateStrToDate(today) - dateStrToDate(firstDate)) / 86400000) + 1;
  const activeDays = dates.length;
  const emptyDays = Math.max(0, daysSinceStart - activeDays);
  const consistencyPct = daysSinceStart ? Math.round((activeDays / daysSinceStart) * 100) : 0;

  // longest run of back-to-back active days
  let bestStreak = 1,
    run = 1;
  for (let i = 1; i < dates.length; i++) {
    const gap = Math.round((dateStrToDate(dates[i]) - dateStrToDate(dates[i - 1])) / 86400000);
    run = gap === 1 ? run + 1 : 1;
    if (run > bestStreak) bestStreak = run;
  }
  // current run, counted backward from today (still counts if today just hasn't happened yet but yesterday did)
  let currentStreak = 0;
  let cursor = dateSet.has(today)
    ? dateStrToDate(today)
    : (() => {
        const y = dateStrToDate(today);
        y.setDate(y.getDate() - 1);
        return y;
      })();
  while (dateSet.has(dateObjToStr(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    firstDate,
    daysSinceStart,
    activeDays,
    emptyDays,
    consistencyPct,
    totalTasks: history.length,
    bestStreak,
    currentStreak,
  };
}
function renderHistoryStatsCard(stats) {
  return `
    <div class="dash-card" style="padding:20px;">
      <div style="font-weight:800; font-size:15px; margin-bottom:16px;">إحصائيات السجل</div>
      <div style="display:flex; align-items:center; gap:16px; margin-bottom:18px;">
        ${ringHTML(stats.consistencyPct, "var(--accent)", 80, 8)}
        <div>
          <div class="t-muted" style="margin-bottom:2px;">نسبة الالتزام</div>
          <div style="font-size:24px; font-weight:800;">${stats.consistencyPct}%</div>
          <div class="t-faint-sm" style="margin-top:2px;">من أول يوم عملت فيه مهمة لحد النهارده</div>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:14px; padding-top:16px; border-top:1px solid var(--border-soft);">
        <div>
          <div class="t-muted-sm">بدأت يوم</div>
          <div class="hist-jump-text" style="font-size:15px; font-weight:700; margin-top:2px;" onclick="jumpToHistoryDay('${stats.firstDate}')" title="روح لأول يوم في السجل">${esc(formatDateLabel(stats.firstDate))}</div>
        </div>
        <div>
          <div class="t-muted-sm">بقالك</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.daysSinceStart} <span style="font-size:12px; font-weight:500; color:var(--muted);">يوم</span></div>
        </div>
        <div>
          <div class="t-muted-sm">أيام فيها مهام</div>
          <div class="mono" style="font-size:19px; font-weight:600; color:var(--success);">${stats.activeDays}</div>
        </div>
        <div>
          <div class="t-muted-sm">أيام فاضية</div>
          <div class="mono" style="font-size:19px; font-weight:600; color:${stats.emptyDays ? "var(--warning)" : "var(--faint)"};">${stats.emptyDays}</div>
        </div>
        <div>
          <div class="t-muted-sm">إجمالي المهام المنجزة</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.totalTasks}</div>
        </div>
        <div>
          <div class="t-muted-sm">أطول سلسلة متواصلة</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.bestStreak} <span style="font-size:12px; font-weight:500; color:var(--muted);">يوم</span></div>
        </div>
      </div>
      ${
        stats.currentStreak > 1
          ? `<div class="row-8" style="margin-top:16px; padding-top:16px; border-top:1px solid var(--border-soft); color:var(--warning); font-weight:700; font-size:13px;">
              <i data-lucide="flame" class="ico-16"></i> شغال بقالك ${stats.currentStreak} يوم على التوالي — كمّل كده
            </div>`
          : ""
      }
    </div>`;
}
function renderHistory() {
  const history = state.history || [];
  if (history.length === 0) {
    return `
    <div class="dash-card" style="padding:60px 20px; text-align:center; color:var(--faint);">
      <i data-lucide="history" style="width:34px;height:34px; margin-bottom:10px;"></i>
      <div style="font-size:14px;">لسه مفيش سجل — أول ما تحدد أي ملف أو مهمة "تم" هيتسجل هنا حسب يوم إنجازه</div>
    </div>`;
  }
  const groups = {};
  history.forEach((h) => {
    (groups[h.date] = groups[h.date] || []).push(h);
  });
  const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  const stats = historyStats();
  return `
    <div style="display:flex; flex-direction:column; gap:14px;">
      ${stats ? renderHistoryStatsCard(stats) : ""}
      <div class="dash-card" style="padding:14px 18px;">
        <div class="row-between">
          <div class="row-8"><i data-lucide="calendar" class="ico-15" style="color:var(--accent);"></i><span style="font-weight:700; font-size:13.5px;">روح ليوم معين</span></div>
          <input id="hist-jump-date" type="date" class="field-input" style="width:auto; padding:7px 10px;" min="${dates[dates.length - 1]}" max="${dates[0] > todayStr() ? dates[0] : todayStr()}" onchange="jumpToHistoryDate(this.value)">
        </div>
        <div id="hist-jump-msg" class="t-faint-sm" style="margin-top:6px; min-height:14px;"></div>
      </div>
      ${dates
        .map((date) => {
          const entries = groups[date].slice().sort((a, b) => (b.time || "").localeCompare(a.time || ""));
          const dayMin = historyDaySummary(date).minutes;
          return `
        <div id="hist-day-${date}" class="dash-card hist-day" style="padding:16px 18px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
            <div style="font-weight:800; font-size:14.5px;">${esc(formatDateLabel(date))}</div>
            <div class="row-8">
              ${dayMin ? `<span class="t-faint-sm row" style="gap:3px;" title="إجمالي وقت مهام اليوم"><i data-lucide="clock" class="ico-11"></i> ${formatDurationShort(dayMin)}</span>` : ""}
              <span class="mono t-faint-sm">${entries.length} ${entries.length === 1 ? "مهمة" : "مهام"}</span>
              <button class="btn-ghost btn-xs row" onclick="copyHistoryDay('${date}')" title="انسخ إنجازات اليوم كرسالة"><i data-lucide="copy" class="ico-12"></i> <span id="hist-copy-label-${date}">نسخ الإنجازات</span></button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${entries.map(renderHistoryRow).join("")}
          </div>
        </div>`;
        })
        .join("")}
      <button id="to-top-btn" class="to-top-btn" onclick="scrollToTopSmooth()" title="لفوق"><i data-lucide="arrow-up" class="ico-16"></i></button>
    </div>
  `;
}
function formatDateLabel(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  let label = dt.toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const today = todayStr();
  const yestD = new Date();
  yestD.setDate(yestD.getDate() - 1);
  const yest = `${yestD.getFullYear()}-${String(yestD.getMonth() + 1).padStart(2, "0")}-${String(yestD.getDate()).padStart(2, "0")}`;
  if (dateStr === today) return `اليوم — ${label}`;
  if (dateStr === yest) return `أمس — ${label}`;
  return label;
}
/* ---------------- history: navigation + per-day achievements message ---------------- */
function prefersReducedMotion() {
  return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function jumpToHistoryDay(date) {
  const el = document.getElementById(`hist-day-${date}`);
  if (!el) return false;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  el.classList.remove("hist-flash");
  void el.offsetWidth; // restart the highlight if it is already running
  el.classList.add("hist-flash");
  setTimeout(() => el.classList.remove("hist-flash"), 1700);
  return true;
}
// any date → that day's card, or (when the day has nothing logged) the closest day that does, saying so
function jumpToHistoryDate(value) {
  if (!value) return;
  const msg = document.getElementById("hist-jump-msg");
  const dates = [...new Set((state.history || []).map((h) => h.date))];
  if (!dates.length) return;
  let target = value;
  if (!dates.includes(value)) {
    const v = dateStrToDate(value).getTime();
    target = dates.slice().sort((a, b) => Math.abs(dateStrToDate(a) - v) - Math.abs(dateStrToDate(b) - v) || b.localeCompare(a))[0];
  }
  if (msg) msg.textContent = target === value ? "" : `مفيش إنجازات يوم ${formatDateLabel(value)} — ده أقرب يوم فيه سجل`;
  jumpToHistoryDay(target);
}
function scrollToTopSmooth() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
function updateToTopBtn() {
  const b = document.getElementById("to-top-btn");
  if (b) b.classList.toggle("show", window.scrollY > 500);
}
window.addEventListener("scroll", updateToTopBtn, { passive: true });

// one day, chronologically: each entry with the time it took (actual if recorded, else planned) and, for test files, the grade
function historyDaySummary(date) {
  const entries = (state.history || []).filter((h) => h.date === date).slice().sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  let minutes = 0, tests = 0, qTotal = 0, qCorrect = 0;
  const items = entries.map((h) => {
    const file = findFileById(h.fileId); // existing helper: returns the file itself (or null if it was deleted)
    const actual = file ? fileActualMin(file) : 0;
    const mins = file ? actual || fileDurationMin(file) : 0;
    const cat = state.categories.find((c) => c.name === (file ? file.category : h.category));
    const grade = categoryIsTest(cat) ? gradeForFile(h.fileId) : null;
    minutes += mins;
    if (grade && grade.totalQuestions) {
      tests++;
      qTotal += grade.totalQuestions;
      qCorrect += grade.correctCount;
    }
    return { h, mins, isActual: !!actual, grade: grade && grade.totalQuestions ? grade : null };
  });
  return { date, items, minutes, tests, qTotal, qCorrect };
}
function questionsText(n) {
  return arPlural(n, "سؤال", "سؤالين", "أسئلة", "سؤال");
}
function gradeText(g) {
  return `حليت ${questionsText(g.totalQuestions)} وجبت ${g.correctCount} (${gradeItemPct(g)}%)`;
}
function buildHistoryDayText(date) {
  const s = historyDaySummary(date);
  if (!s.items.length) return "";
  const label = dateStrToDate(date).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const head = [`أنجزت ${arPlural(s.items.length, "مهمة", "مهمتين", "مهام", "مهمة")}`];
  if (s.minutes) head.push(`⏱ ${formatDurationLong(s.minutes)}`);
  if (s.tests) head.push(`📝 ${gradeText({ totalQuestions: s.qTotal, correctCount: s.qCorrect })}`);
  const lines = [`✅ إنجازاتي — ${label}`, "", head.join("  •  "), ""];
  const bySubject = [];
  s.items.forEach((it) => {
    let g = bySubject.find((x) => x.name === it.h.subjectName);
    if (!g) bySubject.push((g = { name: it.h.subjectName, items: [] }));
    g.items.push(it);
  });
  bySubject.forEach((g) => {
    lines.push(`${g.name} (${g.items.length}):`);
    g.items.forEach((it) => {
      const extra = [];
      if (it.mins) extra.push(`⏱ ${formatDurationLong(it.mins)}${it.isActual ? " (فعلي)" : ""}`);
      if (it.grade) extra.push(`📝 ${gradeText(it.grade)}`);
      lines.push(`- ${it.h.title}${extra.length ? ` — ${extra.join("  •  ")}` : ""}`);
    });
    lines.push("");
  });
  if (s.minutes && s.items.some((it) => !it.mins)) lines.push("⏱ الوقت محسوب للمهام اللي ليها مدة بس");
  lines.push("كمّل كده 💪");
  return lines.join("\n");
}
async function copyHistoryDay(date) {
  const text = buildHistoryDayText(date);
  if (!text) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    try {
      const tmp = document.createElement("textarea");
      tmp.value = text;
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      ok = document.execCommand("copy");
      document.body.removeChild(tmp);
    } catch (e2) {
      ok = false;
    }
  }
  const label = document.getElementById(`hist-copy-label-${date}`);
  if (!label) return;
  label.textContent = ok ? "اتنسخ ✓" : "معرفتش أنسخ";
  setTimeout(() => {
    const l = document.getElementById(`hist-copy-label-${date}`);
    if (l) l.textContent = "نسخ الإنجازات";
  }, 2000);
}

function renderHistoryRow(h) {
  const catColor = getCategoryColor(h.category);
  return `
  <div class="file-row" style="display:flex; align-items:center; gap:12px; padding:10px 12px; border:1px solid var(--border-soft); border-radius:11px;">
    <div style="width:22px; height:22px; border-radius:7px; background:var(--success); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
      <i data-lucide="check" style="width:14px;height:14px; color:#06110B;"></i>
    </div>
    <div class="grow">
      <div style="font-weight:600; font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(h.title)}</div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:4px; flex-wrap:wrap;">
        <span class="badge" style="background:${catColor}22; color:${catColor};">${esc(h.category)}</span>
        <span class="t-faint-sm">${esc(h.subjectName)} / ${esc(h.folderName)}</span>
        ${h.time ? `<span class="mono" style="font-size:11px; color:var(--faint);">${esc(h.time)}</span>` : ""}
      </div>
    </div>
    <button class="hover-actions" onclick="openModal({type:'history-edit', id:'${h.id}'})" title="تعديل تاريخ ووقت المهمة" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="pencil" class="ico-15"></i>
    </button>
    <button class="hover-actions" onclick="removeHistoryEntry('${h.id}')" title="حذف من السجل" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="x" class="ico-15"></i>
    </button>
  </div>`;
}

/* ---------------- MODALS ---------------- */
function renderModal() {
  const m = state.modal;
  if (m.type === "subject") return renderSubjectModal();
  if (m.type === "folder") return renderFolderModal(m);
  if (m.type === "file") return renderFileModal(m);
  if (m.type === "import") return renderImportModal();
  if (m.type === "move-file" || m.type === "move-folder" || m.type === "move-multi") return renderMoveModal(m);
  if (m.type === "categories") return renderCategoriesModal();
  if (m.type === "category-edit") return renderCategoryEditModal(m);
  if (m.type === "mistake") return renderMistakeModal(m);
  if (m.type === "mistake-types") return renderMistakeTypesModal();
  if (m.type === "grade") return renderGradeModal(m);
  if (m.type === "note") return renderNoteModal(m);
  if (m.type === "platform") return renderPlatformModal(m);
  if (m.type === "platform-edit") return renderPlatformModal(m);
  if (m.type === "link-subjects") return renderLinkSubjectsModal();
  if (m.type === "history-edit") return renderHistoryEditModal(m);
  if (m.type === "actual-time") return renderActualTimeModal(m);
  return "";
}

function renderHistoryEditModal(m) {
  const h = (state.history || []).find((x) => x.id === m.id);
  if (!h) return "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:340px; padding:22px;">
      <div class="modal-title modal-title-tight">تعديل تاريخ ووقت الإنجاز</div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:16px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(h.title)}</div>
      <label class="field-label">التاريخ</label>
      <input id="hist-date-input" type="date" class="field-input" value="${esc(h.date || "")}" style="margin-bottom:16px;">
      <label class="field-label">الساعة</label>
      <input id="hist-time-input" type="time" class="field-input" value="${esc(h.time || "")}" style="margin-bottom:20px;">
      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="saveHistoryEdit('${h.id}')">حفظ</button>
      </div>
    </div>
  </div>`;
}
function findFileById(fileId) {
  for (const subj of state.subjects) {
    for (const { file } of subjectAllFilesWithFolder(subj)) {
      if (file.id === fileId) return file;
    }
  }
  return null;
}
function saveHistoryEdit(id) {
  const h = (state.history || []).find((x) => x.id === id);
  if (!h) return;
  const dateVal = document.getElementById("hist-date-input").value;
  const timeVal = document.getElementById("hist-time-input").value;
  if (!dateVal) {
    document.getElementById("hist-date-input").focus();
    return;
  }
  h.date = dateVal;
  h.time = timeVal || "";
  const file = findFileById(h.fileId);
  if (file && file.completedAt) {
    const dt = new Date(`${dateVal}T${timeVal || "00:00"}:00`);
    if (!isNaN(dt.getTime())) file.completedAt = dt.toISOString();
  }
  saveData();
  closeModal();
  render();
}

function renderPlatformModal(m) {
  const editing = m && m.type === "platform-edit";
  const p = editing ? getPlatform(m.platformId) : null;
  if (editing && !p) return "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">${editing ? "تعديل المنصة" : "منصة جديدة"}</div>
      <label class="field-label">اسم المنصة</label>
      <input id="platform-name-input" class="field-input" placeholder="مثال: يوتيوب، نون أكاديمي..." value="${editing ? esc(p.name) : ""}" style="margin-bottom:16px;">
      <label class="field-label">رابط اللوجو (اختياري)</label>
      <input id="platform-logo-input" class="field-input" placeholder="https://..." value="${editing ? esc(p.logoUrl || "") : ""}" style="margin-bottom:16px;">
      <label class="field-label">رابط المنصة (اختياري)</label>
      <input id="platform-link-input" class="field-input" placeholder="https://..." value="${editing ? esc(p.link || "") : ""}">
      <div style="color:var(--faint); font-size:11px; margin-top:6px; margin-bottom:20px;">لو حطيته، الدوس على المنصة في الرئيسية هيوديك عليه في تاب جديد</div>
      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="${editing ? `submitPlatformEdit('${p.id}')` : "submitPlatform()"}">${editing ? "حفظ" : "إضافة"}</button>
      </div>
    </div>
  </div>`;
}
function submitPlatform() {
  addPlatform(
    document.getElementById("platform-name-input").value,
    document.getElementById("platform-logo-input").value,
    document.getElementById("platform-link-input").value,
  );
}

function submitPlatformEdit(id) {
  editPlatform(
    id,
    document.getElementById("platform-name-input").value,
    document.getElementById("platform-logo-input").value,
    document.getElementById("platform-link-input").value,
  );
}

function assignSubjectPlatform(subjectId, platformId) {
  const subj = getSubject(subjectId);
  if (!subj) return;
  subj.platformId = platformId || null;
  saveData();
  render();
}
function renderLinkSubjectsModal() {
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:460px; padding:22px; max-height:82vh; display:flex; flex-direction:column;">
      <div class="modal-title" style="margin-bottom:14px;">ربط المواد بالمنصات</div>
      <div style="overflow-y:auto; flex:1; margin:-4px; padding:4px; display:flex; flex-direction:column; gap:16px;">
        ${
          state.subjects.length === 0
            ? `<div style="color:var(--faint); font-size:13px; text-align:center; padding:30px 0;">لا توجد مواد بعد.</div>`
            : state.subjects
                .map(
                  (s) => `
        <div>
          <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:13.5px; margin-bottom:8px;">
            ${subjectIconHTML(s, 16)} ${esc(s.name)}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <div class="cat-pill" data-selected="${!s.platformId}" onclick="assignSubjectPlatform('${s.id}', '')">بدون منصة</div>
            ${state.platforms.map((p) => `<div class="cat-pill" data-selected="${s.platformId === p.id}" onclick="assignSubjectPlatform('${s.id}', '${p.id}')">${esc(p.name)}</div>`).join("")}
          </div>
        </div>`,
                )
                .join("")
        }
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:14px;">
        <button class="btn-ghost" onclick="closeModal()">تم</button>
      </div>
    </div>
  </div>`;
}

function renderNoteModal(m) {
  const subj = getSubject(m.subjectId);
  const folder = getFolder(subj, m.folderId);
  const file = getFile(folder, m.fileId);
  if (!file) return "";
  const noteExists = hasNoteContent(file);
  let draftContent = null;
  try {
    draftContent = sessionStorage.getItem(noteDraftKey(m.subjectId, m.folderId, m.fileId));
  } catch (e) {}
  const initialContent =
    draftContent !== null ? draftContent : file.noteHtml || (file.note ? `<p>${esc(file.note)}</p>` : "");
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:540px; padding:22px; max-height:88vh; display:flex; flex-direction:column;">
      <div style="font-weight:800; font-size:16px; margin-bottom:4px; display:flex; align-items:center; gap:8px;">
        <i data-lucide="sticky-note" style="width:17px;height:17px; color:var(--warning);"></i> ملاحظة
      </div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(file.title)}</div>
      ${!noteExists ? `<div style="color:var(--faint); font-size:12.5px; margin-bottom:8px;">لا توجد ملاحظة على الملف ده لسه — عايز تضيف واحدة؟</div>` : ""}

      <div class="note-toolbar" id="note-toolbar">
        <button type="button" class="note-tool-btn" data-cmd="bold" onmousedown="event.preventDefault()" onclick="noteExec('bold')" title="عريض"><i data-lucide="bold" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="italic" onmousedown="event.preventDefault()" onclick="noteExec('italic')" title="مائل"><i data-lucide="italic" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="underline" onmousedown="event.preventDefault()" onclick="noteExec('underline')" title="تسطير"><i data-lucide="underline" class="ico-15"></i></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" data-cmd="insertUnorderedList" onmousedown="event.preventDefault()" onclick="noteExec('insertUnorderedList')" title="قائمة نقطية"><i data-lucide="list" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="insertOrderedList" onmousedown="event.preventDefault()" onclick="noteExec('insertOrderedList')" title="قائمة مرقمة"><i data-lucide="list-ordered" class="ico-15"></i></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" data-cmd="superscript" onmousedown="event.preventDefault()" onclick="noteExec('superscript')" title="أس (X²) — للأسس في الرياضيات"><span class="mono" style="font-size:12px;font-weight:700;">X²</span></button>
        <button type="button" class="note-tool-btn" data-cmd="subscript" onmousedown="event.preventDefault()" onclick="noteExec('subscript')" title="دليل سفلي (X₂) — لأرقام المعادلات الكيميائية"><span class="mono" style="font-size:12px;font-weight:700;">X₂</span></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="insertNoteFraction()" title="كسر بشرطة (a/b) — لقوانين الفيزياء"><span class="mono" style="font-size:11px;font-weight:700;">a/b</span></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="toggleNoteSymbols()" title="رموز رياضية وكيميائية"><i data-lucide="sigma" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault(); saveNoteSelection();" onclick="document.getElementById('note-image-input').click()" title="رفع صورة"><i data-lucide="image-plus" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="noteExec('removeFormat')" title="مسح التنسيق"><i data-lucide="eraser" class="ico-15"></i></button>
      </div>

      <div id="note-symbols-row" class="note-symbols-row" data-open="false">
        ${[
          "→",
          "⇌",
          "↔",
          "↑",
          "↓",
          "Δ",
          "×",
          "÷",
          "±",
          "√",
          "°",
          "≈",
          "≠",
          "≤",
          "≥",
          "∞",
          "·",
          "π",
          "θ",
          "λ",
          "μ",
          "α",
          "β",
          "γ",
          "σ",
          "φ",
          "Ω",
          "∴",
          "∵",
        ]
          .map(
            (s) =>
              `<button type="button" class="note-sym-btn" onmousedown="event.preventDefault()" onclick="insertNoteText('${s}')">${s}</button>`,
          )
          .join("")}
      </div>

      <div id="note-editor" class="note-editor" contenteditable="true" dir="auto" data-placeholder="اكتب ملاحظتك هنا... تقدر تلصق صورة أو تنسخ معادلة/كسر من مكان تاني وتعمله لصق (Ctrl+V)" onpaste="handleNotePaste(event)" oninput="scheduleNoteDraftSave('${m.subjectId}','${m.folderId}','${m.fileId}')">${initialContent}</div>
      <input type="file" id="note-image-input" accept="image/*" style="display:none" onchange="handleNoteImageUpload(this)">
      <div style="color:var(--faint); font-size:11px; margin-top:6px;">الصور بتتضغط تلقائيًا قبل الحفظ عشان توفر مساحة</div>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:16px;">
        <button class="btn-ghost" onclick="cancelNoteEdit('${m.subjectId}','${m.folderId}','${m.fileId}')">إلغاء</button>
        <button class="btn-primary" onclick="submitNote('${m.subjectId}','${m.folderId}','${m.fileId}')">حفظ</button>
      </div>
    </div>
  </div>`;
}

function renderSubjectModal() {
  pickedPlatformId = null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">مادة جديدة</div>
      <label class="field-label">اسم المادة</label>
      <input id="subj-name-input" class="field-input" placeholder="مثال: رياضيات" style="margin-bottom:16px;">
      <label class="field-label field-label-lg">اللون</label>
      <div id="swatch-row" style="display:flex; gap:8px; margin-bottom:20px; flex-wrap:wrap;">
        ${SUBJECT_PALETTE.map((c, i) => `<div class="swatch" data-selected="${i === 0}" data-color="${c}" style="background:${c};" onclick="pickSwatch('${c}')"></div>`).join("")}
      </div>
      <label class="field-label field-label-lg">المنصة (اختياري)</label>
      <div id="platform-pick-row" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px;">
        <div class="cat-pill" data-selected="true" data-platform="" onclick="pickSubjectPlatform('')">بدون منصة</div>
        ${state.platforms.map((p) => `<div class="cat-pill" data-selected="false" data-platform="${p.id}" onclick="pickSubjectPlatform('${p.id}')">${esc(p.name)}</div>`).join("")}
      </div>
      ${state.platforms.length === 0 ? `<div style="color:var(--faint); font-size:11px; margin-top:-14px; margin-bottom:16px;">لسه مفيش منصات — تقدر تضيفها من الرئيسية</div>` : ""}
      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitSubject()">إضافة</button>
      </div>
    </div>
  </div>`;
}
function pickSwatch(c) {
  pickedColor = c;
  document
    .querySelectorAll("#swatch-row .swatch")
    .forEach((el) => el.setAttribute("data-selected", el.getAttribute("data-color") === c ? "true" : "false"));
}
function pickSubjectPlatform(id) {
  pickedPlatformId = id || null;
  document
    .querySelectorAll("#platform-pick-row .cat-pill")
    .forEach((el) =>
      el.setAttribute("data-selected", el.getAttribute("data-platform") === (id || "") ? "true" : "false"),
    );
}
function submitSubject() {
  addSubject(document.getElementById("subj-name-input").value, pickedColor, pickedPlatformId);
}

function renderFolderModal(m) {
  const subj = getSubject(m.subjectId);
  const parentFolder = m.parentFolderId ? getFolder(subj, m.parentFolderId) : null;
  const contextLabel = parentFolder ? `${esc(subj.name)} / ${esc(parentFolder.name)}` : esc(subj.name);
  const existing = m.folderId ? getFolder(subj, m.folderId) : null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">${existing ? "تعديل اسم الفولدر" : "فولدر جديد"} <span style="color:var(--muted); font-weight:500; font-size:13px;">— ${contextLabel}</span></div>
      <label class="field-label">اسم الفولدر</label>
      <input id="folder-name-input" class="field-input" placeholder="مثال: المحاضرات، الواجبات..." value="${existing ? esc(existing.name) : ""}" style="margin-bottom:20px;">
      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitFolder('${subj.id}', ${m.parentFolderId ? `'${m.parentFolderId}'` : "null"}, ${existing ? `'${existing.id}'` : "null"})">${existing ? "حفظ" : "إضافة"}</button>
      </div>
    </div>
  </div>`;
}
function submitFolder(subjectId, parentFolderId, folderId) {
  const name = document.getElementById("folder-name-input").value;
  if (folderId) renameFolder(subjectId, folderId, name);
  else addFolder(subjectId, parentFolderId, name);
}

let pickedCategory = null;
function renderFileModal(m) {
  const subj = getSubject(m.subjectId);
  const folder = getFolder(subj, m.folderId);
  const existing = m.fileId ? getFile(folder, m.fileId) : null;
  const categories = state.categories.map((c) => c.name);
  pickedCategory = existing ? existing.category : categories[0] || null;
  categoryManuallyPicked = false;
  autoPickBase = null;
  const startMin = existing && existing.durationMin > 0 ? existing.durationMin : 0;
  pickedDurH = Math.floor(startMin / 60);
  pickedDurM = startMin % 60;
  const showDur = categoryHasDuration(state.categories.find((x) => x.name === pickedCategory));
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:420px; padding:22px; max-height:88vh; overflow-y:auto;">
      <div class="modal-title">${existing ? "تعديل الملف" : "ملف جديد"} <span style="color:var(--muted); font-weight:500; font-size:13px;">— ${esc(subj.name)} / ${esc(folder.name)}</span></div>

      <label class="field-label">اسم الملف</label>
      <input id="f-title" class="field-input" oninput="autoPickCategory(this.value)" placeholder="مثال: الدرس الثالث - الطاقة الحركية" value="${existing ? esc(existing.title) : ""}" style="margin-bottom:16px;">

      <label class="field-label field-label-lg">التصنيف</label>
      <div id="cat-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        ${
          categories.length
            ? categories
                .map(
                  (c) =>
                    `<div class="cat-pill" data-selected="${pickedCategory === c}" data-cat="${c}" style="flex:1;" onclick="pickCategoryManual('${c}')">${c}${categoryHasDuration(state.categories.find((x) => x.name === c)) ? ' <i data-lucide="clock" class="ico-11" style="vertical-align:-2px;"></i>' : ""}</div>`,
                )
                .join("")
            : `<div style="font-size:12.5px; color:var(--faint); border:1.5px dashed var(--border); border-radius:10px; padding:10px; width:100%; text-align:center;">لسه معملتش أي تصنيف — أضف واحد من كارت "التقدم الكلي" في الرئيسية</div>`
        }
      </div>

      <div id="dur-block" style="display:${showDur ? "block" : "none"}; margin-bottom:16px;">
        <label class="field-label">مدة المهمة (اختياري)</label>
        ${durationPickerHTML()}
      </div>

      <label class="field-label">رابط المنصة / الدرس (اختياري)</label>
      <input id="f-link" class="field-input" placeholder="https://..." value="${existing ? esc(existing.link || "") : ""}" style="margin-bottom:16px;">

      <label class="field-label">رابط ملف PDF (اختياري)</label>
      <input id="f-pdf" class="field-input" placeholder="https://..." value="${existing ? esc(existing.pdfLink || "") : ""}" style="margin-bottom:16px;">

      <label class="field-label">ملاحظة (اختياري)</label>
      <textarea id="f-note" class="field-input" placeholder="أي ملاحظة بسيطة على الملف...">${existing ? esc(existing.note || "") : ""}</textarea>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:20px;">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitFile('${subj.id}','${folder.id}', ${existing ? `'${existing.id}'` : "null"})">${existing ? "حفظ" : "إضافة"}</button>
      </div>
    </div>
  </div>`;
}
function pickCategory(c) {
  pickedCategory = c;
  document
    .querySelectorAll("#cat-row .cat-pill")
    .forEach((el) => el.setAttribute("data-selected", el.getAttribute("data-cat") === c ? "true" : "false"));
  const block = document.getElementById("dur-block");
  if (block) {
    block.style.display = categoryHasDuration(state.categories.find((x) => x.name === c)) ? "block" : "none";
    if (block.style.display === "block") scrollDurationSelection();
  }
}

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

/* ---------------- mistakes / error journal ---------------- */
let pickedMistakeTypes = [];
let pickedMistakeSubject = null;
function toggleMistakeType(id) {
  const idx = pickedMistakeTypes.indexOf(id);
  if (idx === -1) pickedMistakeTypes.push(id);
  else pickedMistakeTypes.splice(idx, 1);
  document.querySelectorAll("#mistake-type-row .cat-pill").forEach((el) => {
    const v = el.getAttribute("data-type");
    el.setAttribute("data-selected", pickedMistakeTypes.includes(v) ? "true" : "false");
  });
}
function pickMistakeSubject(id) {
  pickedMistakeSubject = id;
  document.querySelectorAll("#mistake-subject-row .cat-pill").forEach((el) => {
    const v = el.getAttribute("data-subj") || null;
    el.setAttribute("data-selected", v === id ? "true" : "false");
  });
}
function renderMistakeModal(m) {
  const subj = m.subjectId ? getSubject(m.subjectId) : null;
  const folder = subj && m.folderId ? getFolder(subj, m.folderId) : null;
  const file = folder && m.fileId ? getFile(folder, m.fileId) : null;
  const contextLabel = [subj && subj.name, folder && folder.name, file && file.title].filter(Boolean).join(" / ");
  const showSubjectPicker = !m.subjectId;
  const existing = m.mistakeId ? state.mistakes.find((x) => x.id === m.mistakeId) : null;
  pickedMistakeTypes = existing ? mistakeTypeIdsOf(existing).slice() : [];
  pickedMistakeSubject = m.subjectId || null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:420px; padding:22px;">
      <div class="modal-title modal-title-tight">${existing ? "تعديل الغلطة" : "تسجيل غلطة"}</div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:16px; min-height:14px;">${esc(contextLabel)}</div>

      ${
        showSubjectPicker
          ? `
      <label class="field-label field-label-lg">المادة (اختياري)</label>
      <div id="mistake-subject-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        <div class="cat-pill" data-selected="true" data-subj="" onclick="pickMistakeSubject(null)">بدون مادة</div>
        ${state.subjects.map((s) => `<div class="cat-pill" data-selected="false" data-subj="${s.id}" onclick="pickMistakeSubject('${s.id}')">${esc(s.name)}</div>`).join("")}
      </div>`
          : ""
      }

      <label class="field-label field-label-lg">نوع الغلط <span style="color:var(--faint); font-weight:500;">(اختار أكتر من واحد لو حابب)</span></label>
      <div id="mistake-type-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        ${
          state.mistakeTypes.length
            ? state.mistakeTypes
                .map(
                  (t) =>
                    `<div class="cat-pill" data-selected="${pickedMistakeTypes.includes(t.id)}" data-type="${t.id}" onclick="toggleMistakeType('${t.id}')">${esc(t.name)}</div>`,
                )
                .join("")
            : `<div style="font-size:12.5px; color:var(--faint); border:1.5px dashed var(--border); border-radius:10px; padding:10px; width:100%; text-align:center;">لسه معملتش أي نوع غلط — أضف واحد من صفحة "الأخطاء"</div>`
        }
      </div>

      <label class="field-label">السؤال / ملاحظة (اختياري)</label>
      <textarea id="mistake-text" class="field-input" rows="3" placeholder="اكتب نص السؤال أو أي تفاصيل عن الغلطة..." style="margin-bottom:20px; resize:vertical;">${existing ? esc(existing.text || "") : ""}</textarea>

      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitMistake('${m.folderId || ""}','${m.fileId || ""}','${m.mistakeId || ""}')">حفظ</button>
      </div>
    </div>
  </div>`;
}
function submitMistake(folderId, fileId, mistakeId) {
  if (!pickedMistakeTypes.length) {
    alert("اختار نوع غلط واحد على الأقل (لو مفيش أنواع، ضيف واحد من صفحة الأخطاء)");
    return;
  }
  const textEl = document.getElementById("mistake-text");
  const text = textEl ? textEl.value.trim() : "";
  if (mistakeId) {
    const existing = state.mistakes.find((x) => x.id === mistakeId);
    if (existing) {
      existing.typeIds = pickedMistakeTypes.slice();
      existing.text = text;
    }
  } else {
    state.mistakes.push({
      id: uid(),
      typeIds: pickedMistakeTypes.slice(),
      text,
      subjectId: pickedMistakeSubject || null,
      folderId: folderId || null,
      fileId: fileId || null,
      createdAt: new Date().toISOString(),
    });
  }
  saveData();
  closeModal();
  render();
}
function editMistake(id) {
  const m = state.mistakes.find((x) => x.id === id);
  if (!m) return;
  openModal({
    type: "mistake",
    subjectId: m.subjectId || null,
    folderId: m.folderId || null,
    fileId: m.fileId || null,
    mistakeId: id,
  });
}
function deleteMistake(id) {
  if (!confirm("حذف الغلطة دي من السجل؟")) return;
  state.mistakes = state.mistakes.filter((mm) => mm.id !== id);
  saveData();
  render();
}
function renderMistakeTypesModal() {
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:400px; padding:22px;">
      <div class="modal-title">إدارة أنواع الأخطاء</div>
      ${
        state.mistakeTypes.length
          ? `<div style="display:flex; flex-direction:column; gap:8px; margin-bottom:18px;">
        ${state.mistakeTypes
          .map(
            (t) => `
          <div style="display:flex; align-items:center; gap:10px; padding:8px 10px; border:1px solid var(--border-soft); border-radius:10px;">
            <span style="width:14px;height:14px;border-radius:50%;background:${t.color}; flex-shrink:0;"></span>
            <span style="flex:1; font-size:13.5px; font-weight:600;">${esc(t.name)}</span>
            <button onclick="deleteMistakeType('${t.id}')" title="حذف" class="icon-btn">
              <i data-lucide="trash-2" class="ico-14"></i>
            </button>
          </div>`,
          )
          .join("")}
      </div>`
          : `<div class="empty-state compact" style="margin-bottom:18px;">لسه معملتش أي نوع غلط</div>`
      }
      <label class="field-label">نوع جديد</label>
      <div style="display:flex; gap:8px; margin-bottom:20px;">
        <input id="new-mtype-name" class="field-input" placeholder="مثال: تسرع، سوء فهم السؤال..." style="flex:1;">
        <input id="new-mtype-color" type="color" value="#5AA9E6" class="color-input">
      </div>
      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">تم</button>
        <button class="btn-primary" onclick="addMistakeType()">إضافة</button>
      </div>
    </div>
  </div>`;
}
function addMistakeType() {
  const nameInput = document.getElementById("new-mtype-name");
  const colorInput = document.getElementById("new-mtype-color");
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    return;
  }
  if (state.mistakeTypes.some((t) => t.name === name)) {
    nameInput.focus();
    return;
  }
  state.mistakeTypes.push({ id: uid(), name, color: colorInput.value });
  nameInput.value = "";
  saveData();
  render();
}
function deleteMistakeType(id) {
  const t = state.mistakeTypes.find((x) => x.id === id);
  if (!t) return;
  if (!confirm(`حذف نوع "${t.name}"؟ الغلطات المسجلة بيه هتفضل موجودة بس من غير تصنيف واضح.`)) return;
  state.mistakeTypes = state.mistakeTypes.filter((x) => x.id !== id);
  saveData();
  render();
}
function resolveMistakeLocation(m) {
  if (!m.subjectId) return null;
  const subj = getSubject(m.subjectId);
  if (!subj) return null;
  let folder = null,
    file = null;
  if (m.folderId) folder = getFolder(subj, m.folderId);
  if (folder && m.fileId) file = getFile(folder, m.fileId);
  return { subj, folder, file };
}
function mistakeTypeIdsOf(m) {
  if (Array.isArray(m.typeIds) && m.typeIds.length) return m.typeIds;
  if (m.typeId) return [m.typeId];
  return [];
}
function renderMistakeRow(m) {
  const ids = mistakeTypeIdsOf(m);
  const badges = ids
    .map((id) => {
      const color = getMistakeTypeColor(id);
      return `<span class="badge" style="background:${color}22; color:${color}; white-space:nowrap;">${esc(getMistakeTypeName(id))}</span>`;
    })
    .join("");
  const loc = resolveMistakeLocation(m);
  let dateStr = "";
  try {
    dateStr = new Date(m.createdAt).toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
  } catch (e) {}
  return `
    <div style="display:flex; align-items:flex-start; gap:10px; padding:10px 12px; border:1px solid var(--border-soft); border-radius:10px;">
      <div style="display:flex; flex-wrap:wrap; gap:4px; flex-shrink:0; max-width:120px;">${badges || '<span class="badge" style="background:var(--surface-3); color:var(--faint);">بدون نوع</span>'}</div>
      <div class="grow">
        ${m.text ? `<div style="font-size:13px; margin-bottom:4px;">${esc(m.text)}</div>` : ""}
        ${
          loc && (loc.folder || loc.file)
            ? `<div class="mono" style="font-size:11px; color:var(--faint);">${loc.folder ? esc(loc.folder.name) : ""}${loc.file ? " / " + esc(loc.file.title) : ""}</div>`
            : ""
        }
        <div class="mono" style="font-size:10.5px; color:var(--faint); margin-top:2px;">${dateStr}</div>
      </div>
      <div style="display:flex; gap:2px; flex-shrink:0;">
        <button onclick="editMistake('${m.id}')" title="تعديل" class="icon-btn">
          <i data-lucide="pencil" class="ico-13"></i>
        </button>
        <button onclick="deleteMistake('${m.id}')" title="حذف" class="icon-btn">
          <i data-lucide="trash-2" class="ico-13"></i>
        </button>
      </div>
    </div>`;
}

/* ---------------- grades / exam scores ----------------
   Lives as a card on the Home dashboard (no dedicated tab, per product decision) —
   collapsed shows the weighted overall average + a per-type breakdown; "عرض التفاصيل"
   expands an in-card drill-down: subject list -> that subject's individual entries. */
function renderGradeModal(m) {
  const subj = m.subjectId ? getSubject(m.subjectId) : null;
  const folder = subj && m.folderId ? getFolder(subj, m.folderId) : null;
  const file = folder && m.fileId ? getFile(folder, m.fileId) : null;
  if (!file) return "";
  const existing = gradeForFile(m.fileId);
  const contextLabel = [subj && subj.name, folder && folder.name, file.title].filter(Boolean).join(" / ");
  const catColor = getCategoryColor(file.category);
  gradeBreakdownRowSeq = 0;
  let initialBreakdownRowsHTML = "";
  if (existing) {
    gradeBreakdownParts(existing).forEach((p) => {
      gradeBreakdownRowSeq += 1;
      initialBreakdownRowsHTML += gradeBreakdownRowHTML(gradeBreakdownRowSeq, {
        label: p.label,
        total: p.total,
        wrong: p.total - p.correct,
      });
    });
  }
  const existingWrong = existing ? existing.totalQuestions - existing.correctCount : "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:460px; padding:22px; max-height:88vh; overflow-y:auto;">
      <div class="modal-title modal-title-tight">${existing ? "تعديل الدرجة" : "تسجيل درجة"}</div>
      <div class="modal-subtitle">${esc(contextLabel)}</div>

      <div class="row-8" style="margin-bottom:18px;">
        <span class="t-muted-sm">النوع:</span>
        ${
          file.category
            ? `<span class="badge" style="background:${catColor}22; color:${catColor};">${esc(file.category)}</span>`
            : `<span class="t-faint-sm">الملف من غير تصنيف</span>`
        }
        <span class="field-hint">— بيتاخد من تصنيف الملف</span>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:8px;">
        <div>
          <label class="field-label">إجمالي الأسئلة</label>
          <input id="grade-total" type="number" min="0" class="field-input" placeholder="مثال: 20" value="${existing ? existing.totalQuestions : ""}">
        </div>
        <div>
          <label class="field-label">عدد الغلط</label>
          <input id="grade-wrong" type="number" min="0" class="field-input" placeholder="مثال: 4" value="${existingWrong}">
        </div>
      </div>
      <div style="font-size:11px; color:var(--faint); margin-bottom:18px;">هنحسب عدد الصح تلقائي من الفرق بينهم.</div>

      <label class="field-label field-label-lg">تفاصيل إضافية <span style="color:var(--faint); font-weight:500;">(اختياري — زي الصعوبة أو نوع الأسئلة)</span></label>
      <div id="grade-breakdown-rows" style="display:flex; flex-direction:column; gap:8px; margin-bottom:8px;">${initialBreakdownRowsHTML}</div>
      <button type="button" class="btn-ghost" onclick="addGradeBreakdownRow()" style="font-size:12.5px; padding:7px 14px; margin-bottom:8px;">+ إضافة تفصيل</button>
      <div style="font-size:11px; color:var(--faint); margin-bottom:20px;">اكتب اسم أي تقسيمة عايزها (سهل، متوسط، اختيار من متعدد...) وعدد أسئلتها وعدد الغلط فيها بس — هنحسب الصح تلقائي.</div>

      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitGrade('${m.subjectId || ""}','${m.folderId || ""}','${m.fileId || ""}')">حفظ</button>
      </div>
    </div>
  </div>`;
}
let gradeBreakdownRowSeq = 0;
function gradeBreakdownRowHTML(idx, prefill) {
  prefill = prefill || {};
  return `
  <div class="grade-bd-row" data-bd-idx="${idx}">
    <input id="grade-bd-label-${idx}" class="field-input" placeholder="مثال: سهل" value="${esc(prefill.label || "")}" style="flex:1.3; min-width:0;">
    <input id="grade-bd-total-${idx}" type="number" min="0" class="field-input" placeholder="عدد الأسئلة" value="${prefill.total != null ? prefill.total : ""}" class="grow">
    <input id="grade-bd-wrong-${idx}" type="number" min="0" class="field-input" placeholder="عدد الغلط" value="${prefill.wrong != null ? prefill.wrong : ""}" class="grow">
    <button type="button" onclick="removeGradeBreakdownRow(${idx})" title="حذف" style="background:none;border:none;color:var(--faint);cursor:pointer;padding:4px; flex-shrink:0; font-size:17px; line-height:1;">×</button>
  </div>`;
}
function addGradeBreakdownRow() {
  gradeBreakdownRowSeq += 1;
  const container = document.getElementById("grade-breakdown-rows");
  if (!container) return;
  container.insertAdjacentHTML("beforeend", gradeBreakdownRowHTML(gradeBreakdownRowSeq));
}
function removeGradeBreakdownRow(idx) {
  const row = document.querySelector(`.grade-bd-row[data-bd-idx="${idx}"]`);
  if (row) row.remove();
}
function submitGrade(subjectId, folderId, fileId) {
  if (!fileId) return;
  const subj = getSubject(subjectId);
  const folder = subj ? getFolder(subj, folderId) : null;
  const file = folder ? getFile(folder, fileId) : null;
  if (!file) return;
  const title = file.title;
  const existing = gradeForFile(fileId);
  const totalQuestions = parseInt((document.getElementById("grade-total") || {}).value, 10) || 0;
  const wrongCount = parseInt((document.getElementById("grade-wrong") || {}).value, 10) || 0;
  if (!totalQuestions) {
    alert("اكتب إجمالي عدد الأسئلة");
    return;
  }
  if (wrongCount > totalQuestions) {
    alert("عدد الغلط مينفعش يكون أكبر من إجمالي الأسئلة");
    return;
  }
  const correctCount = totalQuestions - wrongCount;
  const breakdown = [];
  document.querySelectorAll("#grade-breakdown-rows .grade-bd-row").forEach((row) => {
    const idx = row.getAttribute("data-bd-idx");
    const labelEl = document.getElementById(`grade-bd-label-${idx}`);
    const label = labelEl && labelEl.value.trim() ? labelEl.value.trim() : "بدون اسم";
    const total = parseInt((document.getElementById(`grade-bd-total-${idx}`) || {}).value, 10) || 0;
    const wrong = parseInt((document.getElementById(`grade-bd-wrong-${idx}`) || {}).value, 10) || 0;
    if (total > 0) breakdown.push({ label, total, correct: Math.max(0, total - Math.min(wrong, total)) });
  });
  if (existing) {
    existing.title = title;
    existing.totalQuestions = totalQuestions;
    existing.correctCount = correctCount;
    existing.breakdown = breakdown;
    existing.subjectId = subjectId || null;
    existing.folderId = folderId || null;
    existing.updatedAt = new Date().toISOString();
  } else {
    state.grades.push({
      id: uid(),
      title,
      totalQuestions,
      correctCount,
      breakdown,
      subjectId: subjectId || null,
      folderId: folderId || null,
      fileId,
      createdAt: new Date().toISOString(),
    });
  }
  saveData();
  closeModal();
  render();
}
function deleteGrade(id) {
  if (!confirm("حذف الدرجة دي من السجل؟")) return;
  state.grades = state.grades.filter((g) => g.id !== id);
  saveData();
  render();
}
function gradeItemPct(g) {
  return g.totalQuestions ? Math.round((g.correctCount / g.totalQuestions) * 100) : 0;
}
function gradeForFile(fileId) {
  return state.grades.find((g) => g.fileId === fileId) || null;
}
function mistakesForFile(fileId) {
  return state.mistakes.filter((m) => m.fileId === fileId);
}
function gradeBreakdownParts(g) {
  if (Array.isArray(g.breakdown)) return g.breakdown.filter((b) => b && b.total > 0);
  if (g.difficulty) {
    const diffLabel = { easy: "سهل", medium: "متوسط", hard: "صعب" };
    return Object.keys(g.difficulty)
      .filter((k) => g.difficulty[k] && g.difficulty[k].total > 0)
      .map((k) => ({ label: diffLabel[k] || k, total: g.difficulty[k].total, correct: g.difficulty[k].correct }));
  }
  return [];
}

/* ---------------- قسم الاختبارات (tests section) ----------------
   Mirrors the real file/folder tree per subject, filtered to files whose category isTest — no
   separate data model, no artificial "chapter" grouping. One grade per file (edited in place),
   any number of mistakes per file. */
function folderTestItems(subj, folder) {
  return collectFilesWithFolder(folder)
    .filter(({ file }) => isTestFile(file))
    .map(({ folder: ff, file }) => ({ subjectId: subj.id, folderId: ff.id, fileId: file.id, folder: ff, file }));
}
function subjectTestItems(subj) {
  return subjectAllFilesWithFolder(subj)
    .filter(({ file }) => isTestFile(file))
    .map(({ folder, file }) => ({ subjectId: subj.id, folderId: folder.id, fileId: file.id, folder, file }));
}
function allTestItems() {
  let items = [];
  state.subjects.forEach((subj) => {
    items = items.concat(subjectTestItems(subj));
  });
  return items;
}
function testFilesStats(items) {
  let totalQ = 0,
    totalC = 0,
    gradedCount = 0,
    mistakesTotal = 0;
  const mistakeTypeCounts = {};
  // grades are broken down by the FILE's category (واجب / كويز / ...) — there is no separate
  // "grade type" concept any more; the file's own category is the type.
  const catAgg = {};
  items.forEach((it) => {
    const g = gradeForFile(it.fileId);
    if (g) {
      gradedCount++;
      totalQ += g.totalQuestions || 0;
      totalC += g.correctCount || 0;
      const key = it.file.category || "بدون تصنيف";
      if (!catAgg[key]) catAgg[key] = { totalQ: 0, totalC: 0, count: 0 };
      catAgg[key].totalQ += g.totalQuestions || 0;
      catAgg[key].totalC += g.correctCount || 0;
      catAgg[key].count += 1;
    }
    const ms = mistakesForFile(it.fileId);
    mistakesTotal += ms.length;
    ms.forEach((m) => mistakeTypeIdsOf(m).forEach((id) => (mistakeTypeCounts[id] = (mistakeTypeCounts[id] || 0) + 1)));
  });
  const categories = Object.keys(catAgg)
    .map((name) => ({
      name,
      color: getCategoryColor(name),
      count: catAgg[name].count,
      pct: catAgg[name].totalQ ? Math.round((catAgg[name].totalC / catAgg[name].totalQ) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
  const mistakeTypes = state.mistakeTypes
    .map((t) => ({ id: t.id, name: t.name, color: t.color, count: mistakeTypeCounts[t.id] || 0 }))
    .filter((t) => t.count > 0);
  return {
    totalFiles: items.length,
    gradedCount,
    totalQ,
    totalC,
    totalW: totalQ - totalC,
    pct: totalQ ? Math.round((totalC / totalQ) * 100) : 0,
    mistakesTotal,
    mistakeTypes,
    categories,
  };
}
function openTestsSubject(id) {
  state.testsSubjectId = id;
  state.testsOpenFileKey = null;
  render();
}
function isTestFolderCollapsed(folderId) {
  return !!state.testsCollapsedFolders[folderId];
}
function toggleTestFolderCollapsed(folderId) {
  state.testsCollapsedFolders[folderId] = !state.testsCollapsedFolders[folderId];
  render();
}
function toggleTestsFile(fileId) {
  state.testsOpenFileKey = state.testsOpenFileKey === fileId ? null : fileId;
  render();
}
function goToFileInTests(subjectId, folderId, fileId) {
  const subj = getSubject(subjectId);
  if (!subj) return;
  state.view = "tests";
  state.testsSubjectId = subjectId;
  // make sure every ancestor folder leading to this file is expanded so the row is actually visible
  const path = findFolderPathIds(subj.folders, folderId, []) || [];
  path.forEach((fid) => {
    state.testsCollapsedFolders[fid] = false;
  });
  state.testsOpenFileKey = fileId;
  render();
  setTimeout(() => {
    const el = document.getElementById("test-file-row-" + fileId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("flash-highlight");
      setTimeout(() => el.classList.remove("flash-highlight"), 1600);
    }
  }, 60);
}
function renderTestsView() {
  if (!state.testsSubjectId) return renderTestsOverview();
  const subj = getSubject(state.testsSubjectId);
  if (!subj) {
    state.testsSubjectId = null;
    return renderTestsOverview();
  }
  return renderTestsSubjectPage(subj);
}
function renderTestsOverview() {
  const stats = testFilesStats(allTestItems());
  return (
    renderTestsStatsCard(stats, { title: "الاختبارات", showManageButtons: true }) +
    renderTestsMistakeDistribution(stats) +
    renderTestsSubjectsGrid()
  );
}
function renderTestsSubjectsGrid() {
  if (!state.subjects.length) return "";
  return `
    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); gap:14px;">
      ${state.subjects
        .map((subj) => {
          const s = testFilesStats(subjectTestItems(subj));
          return `
        <div class="folder-card" style="border:1px solid var(--border-soft); border-radius:13px; padding:16px; cursor:pointer;" onclick="openTestsSubject('${subj.id}')">
          ${subjectIconHTML(subj, 28)}
          <div style="font-weight:700; font-size:14px; margin-top:10px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(subj.name)}</div>
          <div class="mono" style="font-size:11.5px; color:var(--faint); margin-top:3px;">
            ${s.totalFiles ? `${s.pct}% · ${s.gradedCount}/${s.totalFiles} اختبار${s.mistakesTotal ? " · " + s.mistakesTotal + " غلطة" : ""}` : "لا يوجد اختبارات"}
          </div>
        </div>`;
        })
        .join("")}
    </div>`;
}
function renderTestsStatsCard(stats, opts) {
  opts = opts || {};
  const remaining = stats.totalFiles - stats.gradedCount;
  return `
    <div class="dash-card" style="padding:20px; margin-bottom:20px;">
      <div class="row-between" style="margin-bottom:16px;">
        <div style="font-weight:800; font-size:15px;">${esc(opts.title || "الاختبارات")}</div>
        ${
          opts.showManageButtons
            ? `<button onclick="openModal({type:'mistake-types'})" class="btn-ghost btn-sm row">
                 <i data-lucide="settings-2" class="ico-13"></i> أنواع الأخطاء
               </button>`
            : ""
        }
      </div>
      ${
        stats.totalFiles === 0
          ? `<div class="empty-state">لسه مفيش ملفات معلّمة كـ"تصنيف اختبار" — فعّلها من "إدارة التصنيفات" في الرئيسية وهتظهر هنا تلقائي</div>`
          : `
      <div style="display:flex; align-items:center; gap:16px; margin-bottom:18px;">
        ${ringHTML(stats.pct, "var(--accent)", 80, 8)}
        <div>
          <div style="color:var(--muted); font-size:13px; margin-bottom:2px;">المعدل العام</div>
          <div style="font-size:24px; font-weight:800;">${stats.pct}%</div>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:14px; padding-top:16px; border-top:1px solid var(--border-soft); margin-bottom:${stats.categories.length ? "18px" : "0"};">
        <div><div class="t-muted-sm">إجمالي الملفات</div><div class="mono" style="font-size:19px; font-weight:600;">${stats.totalFiles}</div></div>
        <div><div class="t-muted-sm">إجمالي الأسئلة</div><div class="mono" style="font-size:19px; font-weight:600;">${stats.totalQ}</div></div>
        <div><div class="t-muted-sm">درجات مسجلة</div><div class="mono" style="font-size:19px; font-weight:600; color:var(--success);">${stats.gradedCount}</div></div>
        <div><div class="t-muted-sm">لسه من غير درجة</div><div class="mono" style="font-size:19px; font-weight:600; color:${remaining ? "var(--warning)" : "var(--faint)"};">${remaining}</div></div>
        <div><div class="t-muted-sm">إجمالي الغلط</div><div class="mono" style="font-size:19px; font-weight:600; color:#F2795B;">${stats.totalW}</div></div>
        <div><div class="t-muted-sm">إجمالي الأخطاء المسجلة</div><div class="mono" style="font-size:19px; font-weight:600; color:var(--warning);">${stats.mistakesTotal}</div></div>
      </div>
      ${
        stats.categories.length
          ? `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px; padding-top:16px; border-top:1px solid var(--border-soft);">
        ${stats.categories
          .map(
            (c) => `
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
              <span style="font-size:12.5px; font-weight:600; display:flex; align-items:center; gap:6px;">
                <span style="width:9px;height:9px;border-radius:50%;background:${c.color}; flex-shrink:0;"></span>
                ${esc(c.name)}
              </span>
              <span class="mono t-muted-sm">${c.count} · ${c.pct}%</span>
            </div>
            <div class="mini-bar"><div style="width:${c.pct}%; background:${c.color};"></div></div>
          </div>`,
          )
          .join("")}
      </div>`
          : ""
      }
      `
      }
    </div>`;
}
function renderTestsMistakeDistribution(stats) {
  if (!stats.mistakeTypes.length) return "";
  return `
    <div class="dash-card" style="padding:16px 20px; margin-bottom:20px;">
      <div style="font-weight:800; font-size:13px; color:var(--muted); margin-bottom:12px;">توزيع الأخطاء</div>
      <div style="display:flex; flex-wrap:wrap; gap:8px;">
        ${stats.mistakeTypes
          .map(
            (t) =>
              `<span class="badge" style="background:${t.color}22; color:${t.color}; display:inline-flex; align-items:center; gap:6px;">
                <span style="width:7px;height:7px;border-radius:50%;background:${t.color};"></span> ${esc(t.name)} · ${t.count}
              </span>`,
          )
          .join("")}
      </div>
    </div>`;
}
function renderTestsSubjectPage(subj) {
  const crumb = `
    <div style="display:flex; align-items:center; gap:6px; font-size:12.5px; color:var(--muted); margin-bottom:14px; flex-wrap:wrap;">
      <span style="cursor:pointer; color:var(--accent); font-weight:600;" onclick="openTestsSubject(null)">كل المواد</span>
      <i data-lucide="chevron-left" class="ico-12"></i>
      <span style="font-weight:700;">${esc(subj.name)}</span>
    </div>`;
  const stats = testFilesStats(subjectTestItems(subj));
  const header = renderTestsStatsCard(stats, {
    title: subj.name + " — نظرة عامة",
    showManageButtons: true,
  });
  return crumb + header + renderTestsMistakeDistribution(stats) + renderTestsSubjectTree(subj);
}
/* full nested tree (all levels stacked, like the file explorer) — each folder is independently
   collapsible so a subject with a deep/wide structure stays manageable without losing overview */
function buildTestFolderNode(subj, folder) {
  const ownFiles = (folder.files || []).filter(isTestFile);
  const children = (folder.folders || []).map((f) => buildTestFolderNode(subj, f)).filter(Boolean);
  if (!ownFiles.length && !children.length) return null;
  return { folder, ownFiles, children, stats: testFilesStats(folderTestItems(subj, folder)) };
}
function buildTestFolderTree(subj) {
  return (subj.folders || []).map((f) => buildTestFolderNode(subj, f)).filter(Boolean);
}
function renderTestsSubjectTree(subj) {
  const tree = buildTestFolderTree(subj);
  if (!tree.length)
    return `<div style="text-align:center; color:var(--faint); padding:36px 20px; border:1.5px dashed var(--border); border-radius:12px;">
      <div style="font-size:13.5px;">لا توجد ملفات اختبار في المادة دي</div>
    </div>`;
  return tree.map((node) => renderTestFolderNode(subj, node, 0)).join("");
}
function renderTestFolderNode(subj, node, depth) {
  const collapsed = isTestFolderCollapsed(node.folder.id);
  const s = node.stats;
  return `
    <div style="margin-bottom:10px; ${depth ? `margin-inline-start:${depth * 20}px;` : ""}">
      <div class="folder-card" style="border:1px solid var(--border-soft); border-radius:11px; padding:11px 14px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; cursor:pointer;" onclick="toggleTestFolderCollapsed('${node.folder.id}')">
        <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:13.5px; min-width:0;">
          <i data-lucide="${collapsed ? "chevron-left" : "chevron-down"}" style="width:14px;height:14px;color:var(--faint); flex-shrink:0;"></i>
          ${folderIconSVG(subj.color, 16)}
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(node.folder.name)}</span>
        </div>
        <div class="mono" style="font-size:11.5px; color:var(--muted); display:flex; align-items:center; gap:12px; flex-shrink:0;">
          ${s.gradedCount ? `<span style="font-weight:700; color:${s.pct >= 50 ? "var(--success)" : "#F2795B"};">${s.pct}%</span>` : `<span style="color:var(--faint);">من غير درجات</span>`}
          <span>${s.gradedCount}/${s.totalFiles} اختبار</span>
          ${s.mistakesTotal ? `<span style="color:var(--warning);">${s.mistakesTotal} غلطة</span>` : ""}
        </div>
      </div>
      ${
        collapsed
          ? ""
          : `<div style="padding-inline-start:14px; border-inline-start:2px solid var(--border-soft); margin-top:8px; display:flex; flex-direction:column; gap:8px;">
              ${node.ownFiles.map((f) => renderTestsFileRow(subj, node.folder, f)).join("")}
              ${node.children.map((c) => renderTestFolderNode(subj, c, depth + 1)).join("")}
            </div>`
      }
    </div>`;
}
function renderTestsFileRow(subj, folder, f) {
  const isOpen = state.testsOpenFileKey === f.id;
  const grade = gradeForFile(f.id);
  const mistakes = mistakesForFile(f.id);
  const pct = grade ? gradeItemPct(grade) : null;
  return `
  <div id="test-file-row-${f.id}" class="file-row" style="border:1px solid var(--border-soft); border-radius:11px; overflow:hidden;">
    <div style="display:flex; align-items:center; gap:12px; padding:11px 12px; cursor:pointer;" onclick="toggleTestsFile('${f.id}')">
      <div style="flex:1; min-width:0; display:flex; align-items:center; gap:8px;">
        <div style="font-weight:600; font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.title)}</div>
        ${categoryBadgeHTML(f.category, subj)}
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
        ${grade ? `<span class="mono" style="font-size:12px; font-weight:700; padding:3px 9px; border-radius:20px; background:${pct >= 50 ? "var(--success-soft)" : "rgba(242,121,91,0.14)"}; color:${pct >= 50 ? "var(--success)" : "#F2795B"};">${grade.correctCount}/${grade.totalQuestions} · ${pct}%</span>` : `<span class="t-faint-sm">بدون درجة</span>`}
        ${mistakes.length ? `<span style="display:flex; align-items:center; gap:3px; color:var(--warning); font-size:12px; font-weight:600;"><i data-lucide="alert-triangle" class="ico-12"></i>${mistakes.length}</span>` : ""}
        <i data-lucide="${isOpen ? "chevron-up" : "chevron-down"}" style="width:15px;height:15px; color:var(--faint);"></i>
      </div>
    </div>
    ${isOpen ? renderTestsFileDetail(subj, folder, f, grade, mistakes) : ""}
  </div>`;
}
function renderTestsFileDetail(subj, folder, f, grade, mistakes) {
  const diffParts = grade ? gradeBreakdownParts(grade) : [];
  return `
  <div style="padding:2px 12px 14px; border-top:1px solid var(--border-soft);">
    ${
      diffParts.length
        ? `<div style="display:flex; gap:12px; flex-wrap:wrap; margin:10px 0 0;">
            ${diffParts.map((d) => `<span class="mono" style="font-size:11px; color:var(--faint);">${esc(d.label)}: ${d.correct}/${d.total}</span>`).join("")}
          </div>`
        : ""
    }
    <div style="margin-top:12px; margin-bottom:8px; font-size:12px; font-weight:700; color:var(--muted);">الأخطاء (${mistakes.length})</div>
    ${
      mistakes.length
        ? `<div style="display:flex; flex-direction:column; gap:8px;">${mistakes
            .slice()
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(renderMistakeRow)
            .join("")}</div>`
        : `<div style="font-size:12px; color:var(--faint); margin-bottom:4px;">لا توجد أخطاء مسجلة على هذا الملف</div>`
    }
    <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
      <button class="btn-ghost" style="font-size:12px; padding:7px 12px; display:flex; align-items:center; gap:5px;" onclick="openModal({type:'grade', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})">
        <i data-lucide="clipboard-check" class="ico-12"></i> ${grade ? "تعديل الدرجة" : "تسجيل الدرجة"}
      </button>
      ${
        grade
          ? `<button class="btn-ghost" style="font-size:12px; padding:7px 12px; display:flex; align-items:center; gap:5px; color:#F2795B;" onclick="deleteGrade('${grade.id}')">
              <i data-lucide="trash-2" class="ico-12"></i> حذف الدرجة
            </button>`
          : ""
      }
      <button class="btn-ghost" style="font-size:12px; padding:7px 12px; display:flex; align-items:center; gap:5px;" onclick="openModal({type:'mistake', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})">
        <i data-lucide="plus" class="ico-12"></i> إضافة خطأ
      </button>
    </div>
  </div>`;
}
function submitFile(subjectId, folderId, fileId) {
  const title = document.getElementById("f-title").value;
  if (!title.trim()) {
    document.getElementById("f-title").focus();
    return;
  }
  const link = document.getElementById("f-link").value.trim();
  const pdfLink = document.getElementById("f-pdf").value.trim();
  const note = document.getElementById("f-note").value.trim();
  const hasDur = categoryHasDuration(state.categories.find((x) => x.name === pickedCategory));
  const durationMin = hasDur ? pickedDurH * 60 + pickedDurM : 0;
  saveFile(subjectId, folderId, fileId, { title: title.trim(), category: pickedCategory, link, pdfLink, note, durationMin });
}

function renderImportModal() {
  const hasAnyFiles = state.subjects.some((s) => subjectAllFiles(s).length > 0);
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:460px; padding:22px; max-height:82vh; display:flex; flex-direction:column;">
      <div class="modal-title" style="margin-bottom:14px;">استيراد ملف كمهمة</div>
      <div style="overflow-y:auto; flex:1; margin:-4px; padding:4px;">
        ${
          !hasAnyFiles
            ? `<div style="color:var(--faint); font-size:13px; text-align:center; padding:30px 0;">لا توجد مواد أو ملفات بعد. أضف من "الملفات والمواد" أولًا.</div>`
            : state.subjects
                .map((subj) => {
                  if (subjectAllFiles(subj).length === 0) return "";
                  return `
          <div style="margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:7px; font-weight:700; font-size:13.5px; margin-bottom:6px; color:${subj.color};">
              ${subjectIconHTML(subj, 15)} ${esc(subj.name)}
            </div>
            ${renderImportFolders(subj, subj.folders, 0)}
          </div>`;
                })
                .join("")
        }
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:14px;">
        <button class="btn-ghost" onclick="closeModal()">تم</button>
      </div>
    </div>
  </div>`;
}
function renderImportFolders(subj, folders, depth) {
  if (!folders || folders.length === 0) return "";
  return folders
    .map((folder) => {
      const hasContent = folder.files.length > 0 || (folder.folders && folder.folders.length > 0);
      if (!hasContent) return "";
      return `
      <div style="margin-bottom:8px; padding-right:${14 + depth * 14}px;">
        <div style="font-size:12px; color:var(--muted); font-weight:600; margin-bottom:3px;">${esc(folder.name)}</div>
        ${
          folder.files.length === 0
            ? ""
            : folder.files
                .map((f) => {
                  const already = state.tasks.some(
                    (t) => t.fileId === f.id && t.folderId === folder.id && t.subjectId === subj.id,
                  );
                  return `
          <div class="import-row">
            <span style="font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.title)}</span>
            ${
              already
                ? `<span style="font-size:11px; color:var(--success); display:flex; align-items:center; gap:3px; flex-shrink:0;"><i data-lucide="check" class="ico-12"></i> مستوردة</span>`
                : `<button onclick="importTask('${subj.id}','${folder.id}','${f.id}')" style="background:var(--accent-soft); color:var(--accent); border:none; border-radius:8px; padding:4px 10px; font-size:11.5px; font-weight:700; cursor:pointer; flex-shrink:0;">+ استيراد</button>`
            }
          </div>`;
                })
                .join("")
        }
        ${renderImportFolders(subj, folder.folders, depth + 1)}
      </div>`;
    })
    .join("");
}

/* ---------------- move modal (works for both files and folders — shows every subject
         then its folder tree; clicking a valid destination moves the item there immediately) ---------------- */
function renderMoveModal(m) {
  const isMulti = m.type === "move-multi";
  const isFolder = m.type === "move-folder";
  let itemLabel = "";
  let excludeFolderIds = [];
  let currentContainerId = null;
  let hasFiles = false;

  if (isMulti) {
    const items = m.items || [];
    if (!items.length) return "";
    hasFiles = items.some((it) => it.type === "file");
    items
      .filter((it) => it.type === "folder")
      .forEach((it) => {
        const s = getSubject(it.subjectId);
        const f = s ? getFolder(s, it.folderId) : null;
        if (f) excludeFolderIds = excludeFolderIds.concat(collectDescendantFolderIds(f));
      });
    itemLabel = `${items.length} عنصر محدد`;
  } else {
    const subj = getSubject(m.subjectId);
    if (!subj) return "";
    const sourceFolder = getFolder(subj, m.folderId);
    if (!sourceFolder) return "";
    itemLabel = isFolder ? sourceFolder.name : (getFile(sourceFolder, m.fileId) || {}).title || "";
    if (!isFolder && !getFile(sourceFolder, m.fileId)) return "";
    hasFiles = !isFolder;
    excludeFolderIds = isFolder ? collectDescendantFolderIds(sourceFolder) : [];
    const container = isFolder ? findFolderContainer(subj, m.folderId) : null;
    currentContainerId = isFolder ? (container === subj ? null : container.id) : m.folderId;
  }

  function moveCall(targetSubjectId, targetFolderId) {
    const tf = targetFolderId ? `'${targetFolderId}'` : "null";
    if (isMulti) return `moveSelectedTo('${targetSubjectId}',${tf})`;
    return isFolder
      ? `moveFolder('${m.subjectId}','${m.folderId}','${targetSubjectId}',${tf})`
      : `moveFile('${m.subjectId}','${m.folderId}','${m.fileId}','${targetSubjectId}',${tf})`;
  }

  function renderTree(subjParam, folders, depth) {
    return (folders || [])
      .map((f) => {
        if (excludeFolderIds.includes(f.id)) return "";
        const isCurrent = !isMulti && subjParam.id === m.subjectId && f.id === currentContainerId;
        return `
        <div class="import-row" style="padding-right:${10 + depth * 16}px; cursor:${isCurrent ? "default" : "pointer"}; opacity:${isCurrent ? 0.5 : 1};" ${isCurrent ? "" : `onclick="${moveCall(subjParam.id, f.id)}"`}>
          <span style="display:flex; align-items:center; gap:7px; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
            <i data-lucide="folder" style="width:14px;height:14px; color:var(--faint); flex-shrink:0;"></i> ${esc(f.name)}
          </span>
          ${isCurrent ? `<span style="font-size:10.5px; color:var(--faint); flex-shrink:0;">هنا حاليًا</span>` : ""}
        </div>
        ${renderTree(subjParam, f.folders, depth + 1)}`;
      })
      .join("");
  }

  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:440px; padding:22px; max-height:82vh; display:flex; flex-direction:column;">
      <div class="modal-title modal-title-tight">${isMulti ? "نقل العناصر المحددة" : isFolder ? "نقل الفولدر" : "نقل الملف"}</div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(itemLabel)}</div>
      <div style="overflow-y:auto; flex:1; margin:-4px; padding:4px;">
        ${state.subjects
          .map((s) => {
            const rootIsCurrent = !isMulti && isFolder && s.id === m.subjectId && currentContainerId === null;
            const rootClickable = isMulti ? !hasFiles : isFolder && !rootIsCurrent;
            return `
        <div style="margin-bottom:10px;">
          <div class="import-row" style="font-weight:700; font-size:13.5px; color:${s.color}; cursor:${rootClickable ? "pointer" : "default"}; opacity:${rootIsCurrent ? 0.5 : 1};" ${rootClickable ? `onclick="${moveCall(s.id, null)}"` : ""}>
            <span style="display:flex; align-items:center; gap:7px;">${subjectIconHTML(s, 15)} ${esc(s.name)}</span>
            ${isFolder || isMulti ? `<span style="font-size:10.5px; color:var(--faint); flex-shrink:0;">${rootIsCurrent ? "هنا حاليًا" : "جذر المادة"}</span>` : ""}
          </div>
          ${renderTree(s, s.folders, 1)}
        </div>`;
          })
          .join("")}
      </div>
      ${isMulti && hasFiles ? `<div style="font-size:11.5px; color:var(--faint); margin-top:10px;">الملفات المحددة مينفعش تتحط على جذر المادة مباشرة — اختار فولدر</div>` : ""}
      <div style="display:flex; justify-content:flex-end; margin-top:14px;">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.modal) closeModal();
  // Enter inside a single-line <input> in an open modal triggers that modal's
  // primary (save/add) button — matches normal dialog-box UX. Textareas and the
  // rich-text note editor (both non-<input>) are excluded on purpose so Enter still
  // inserts a new line there instead of submitting.
  if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "color") {
    const card = e.target.closest(".modal-card");
    if (card) {
      const btn = card.querySelector(".btn-primary");
      if (btn) {
        e.preventDefault();
        btn.click();
      }
    }
  }
});

render();
