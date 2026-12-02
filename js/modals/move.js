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
