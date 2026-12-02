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
