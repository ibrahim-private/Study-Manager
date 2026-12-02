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
