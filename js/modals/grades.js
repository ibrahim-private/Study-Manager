/* ---------------- grades / exam scores ----------------
   Lives as a card on the Home dashboard (no dedicated tab, per product decision) —
   collapsed shows the weighted overall average + a per-type breakdown; "عرض التفاصيل"
   expands an in-card drill-down: subject list -> that subject's individual entries. */
function renderGradeModal(m) {
  const subj = m.subjectId ? getSubject(m.subjectId) : null;
  const folder = subj && m.folderId ? getFolder(subj, m.folderId) : null;
  const file = folder && m.fileId ? getFile(folder, m.fileId) : null;
  if (!file) return "";
  const existing = gradeForFile(m.fileId);
  const contextLabel = [subj && subj.name, folder && folder.name, file.title].filter(Boolean).join(" / ");
  const catColor = getCategoryColor(file.category);
  gradeBreakdownRowSeq = 0;
  let initialBreakdownRowsHTML = "";
  if (existing) {
    gradeBreakdownParts(existing).forEach((p) => {
      gradeBreakdownRowSeq += 1;
      initialBreakdownRowsHTML += gradeBreakdownRowHTML(gradeBreakdownRowSeq, {
        label: p.label,
        total: p.total,
        wrong: p.total - p.correct,
      });
    });
  }
  const existingWrong = existing ? existing.totalQuestions - existing.correctCount : "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:460px; padding:22px; max-height:88vh; overflow-y:auto;">
      <div class="modal-title modal-title-tight">${existing ? "تعديل الدرجة" : "تسجيل درجة"}</div>
      <div class="modal-subtitle">${esc(contextLabel)}</div>

      <div class="row-8" style="margin-bottom:18px;">
        <span class="t-muted-sm">النوع:</span>
        ${
          file.category
            ? `<span class="badge" style="background:${catColor}22; color:${catColor};">${esc(file.category)}</span>`
            : `<span class="t-faint-sm">الملف من غير تصنيف</span>`
        }
        <span class="field-hint">— بيتاخد من تصنيف الملف</span>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:8px;">
        <div>
          <label class="field-label">إجمالي الأسئلة</label>
          <input id="grade-total" type="number" min="0" class="field-input" placeholder="مثال: 20" value="${existing ? existing.totalQuestions : ""}">
        </div>
        <div>
          <label class="field-label">عدد الغلط</label>
          <input id="grade-wrong" type="number" min="0" class="field-input" placeholder="مثال: 4" value="${existingWrong}">
        </div>
      </div>
      <div style="font-size:11px; color:var(--faint); margin-bottom:18px;">هنحسب عدد الصح تلقائي من الفرق بينهم.</div>

      <label class="field-label field-label-lg">تفاصيل إضافية <span style="color:var(--faint); font-weight:500;">(اختياري — زي الصعوبة أو نوع الأسئلة)</span></label>
      <div id="grade-breakdown-rows" style="display:flex; flex-direction:column; gap:8px; margin-bottom:8px;">${initialBreakdownRowsHTML}</div>
      <button type="button" class="btn-ghost" onclick="addGradeBreakdownRow()" style="font-size:12.5px; padding:7px 14px; margin-bottom:8px;">+ إضافة تفصيل</button>
      <div style="font-size:11px; color:var(--faint); margin-bottom:20px;">اكتب اسم أي تقسيمة عايزها (سهل، متوسط، اختيار من متعدد...) وعدد أسئلتها وعدد الغلط فيها بس — هنحسب الصح تلقائي.</div>

      <div class="modal-actions">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitGrade('${m.subjectId || ""}','${m.folderId || ""}','${m.fileId || ""}')">حفظ</button>
      </div>
    </div>
  </div>`;
}
let gradeBreakdownRowSeq = 0;
function gradeBreakdownRowHTML(idx, prefill) {
  prefill = prefill || {};
  return `
  <div class="grade-bd-row" data-bd-idx="${idx}">
    <input id="grade-bd-label-${idx}" class="field-input" placeholder="مثال: سهل" value="${esc(prefill.label || "")}" style="flex:1.3; min-width:0;">
    <input id="grade-bd-total-${idx}" type="number" min="0" class="field-input" placeholder="عدد الأسئلة" value="${prefill.total != null ? prefill.total : ""}" class="grow">
    <input id="grade-bd-wrong-${idx}" type="number" min="0" class="field-input" placeholder="عدد الغلط" value="${prefill.wrong != null ? prefill.wrong : ""}" class="grow">
    <button type="button" onclick="removeGradeBreakdownRow(${idx})" title="حذف" style="background:none;border:none;color:var(--faint);cursor:pointer;padding:4px; flex-shrink:0; font-size:17px; line-height:1;">×</button>
  </div>`;
}
function addGradeBreakdownRow() {
  gradeBreakdownRowSeq += 1;
  const container = document.getElementById("grade-breakdown-rows");
  if (!container) return;
  container.insertAdjacentHTML("beforeend", gradeBreakdownRowHTML(gradeBreakdownRowSeq));
}
function removeGradeBreakdownRow(idx) {
  const row = document.querySelector(`.grade-bd-row[data-bd-idx="${idx}"]`);
  if (row) row.remove();
}
function submitGrade(subjectId, folderId, fileId) {
  if (!fileId) return;
  const subj = getSubject(subjectId);
  const folder = subj ? getFolder(subj, folderId) : null;
  const file = folder ? getFile(folder, fileId) : null;
  if (!file) return;
  const title = file.title;
  const existing = gradeForFile(fileId);
  const totalQuestions = parseInt((document.getElementById("grade-total") || {}).value, 10) || 0;
  const wrongCount = parseInt((document.getElementById("grade-wrong") || {}).value, 10) || 0;
  if (!totalQuestions) {
    alert("اكتب إجمالي عدد الأسئلة");
    return;
  }
  if (wrongCount > totalQuestions) {
    alert("عدد الغلط مينفعش يكون أكبر من إجمالي الأسئلة");
    return;
  }
  const correctCount = totalQuestions - wrongCount;
  const breakdown = [];
  document.querySelectorAll("#grade-breakdown-rows .grade-bd-row").forEach((row) => {
    const idx = row.getAttribute("data-bd-idx");
    const labelEl = document.getElementById(`grade-bd-label-${idx}`);
    const label = labelEl && labelEl.value.trim() ? labelEl.value.trim() : "بدون اسم";
    const total = parseInt((document.getElementById(`grade-bd-total-${idx}`) || {}).value, 10) || 0;
    const wrong = parseInt((document.getElementById(`grade-bd-wrong-${idx}`) || {}).value, 10) || 0;
    if (total > 0) breakdown.push({ label, total, correct: Math.max(0, total - Math.min(wrong, total)) });
  });
  if (existing) {
    existing.title = title;
    existing.totalQuestions = totalQuestions;
    existing.correctCount = correctCount;
    existing.breakdown = breakdown;
    existing.subjectId = subjectId || null;
    existing.folderId = folderId || null;
    existing.updatedAt = new Date().toISOString();
  } else {
    state.grades.push({
      id: uid(),
      title,
      totalQuestions,
      correctCount,
      breakdown,
      subjectId: subjectId || null,
      folderId: folderId || null,
      fileId,
      createdAt: new Date().toISOString(),
    });
  }
  saveData();
  closeModal();
  render();
}
function deleteGrade(id) {
  if (!confirm("حذف الدرجة دي من السجل؟")) return;
  state.grades = state.grades.filter((g) => g.id !== id);
  saveData();
  render();
}
function gradeItemPct(g) {
  return g.totalQuestions ? Math.round((g.correctCount / g.totalQuestions) * 100) : 0;
}
function gradeForFile(fileId) {
  return state.grades.find((g) => g.fileId === fileId) || null;
}
function mistakesForFile(fileId) {
  return state.mistakes.filter((m) => m.fileId === fileId);
}
function gradeBreakdownParts(g) {
  if (Array.isArray(g.breakdown)) return g.breakdown.filter((b) => b && b.total > 0);
  if (g.difficulty) {
    const diffLabel = { easy: "سهل", medium: "متوسط", hard: "صعب" };
    return Object.keys(g.difficulty)
      .filter((k) => g.difficulty[k] && g.difficulty[k].total > 0)
      .map((k) => ({ label: diffLabel[k] || k, total: g.difficulty[k].total, correct: g.difficulty[k].correct }));
  }
  return [];
}
