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
