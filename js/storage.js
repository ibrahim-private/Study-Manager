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
