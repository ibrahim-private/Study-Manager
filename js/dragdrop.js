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
