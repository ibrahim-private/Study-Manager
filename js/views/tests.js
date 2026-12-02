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
