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
