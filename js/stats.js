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
    <div onclick="toggleMissingSubject('${g.subject.id}')" style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; min-height:48px; cursor:pointer;">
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
        : (missingSectionOpen ? groups : groups.slice(0, 2)).map(missingSubjectGroupHTML).join("") +
          (groups.length > 2
            ? `<button type="button" class="btn-ghost tap-wide" onclick="toggleMissingSection()">${missingSectionOpen ? "طي القائمة" : `عرض كل المواد (${groups.length})`}</button>`
            : "")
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
