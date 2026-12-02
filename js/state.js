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
    return d.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  } catch (e) {
    return d.toLocaleDateString();
  }
}
