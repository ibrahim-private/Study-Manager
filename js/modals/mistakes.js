/* ---------------- mistakes / error journal ---------------- */
let pickedMistakeTypes = [];
let pickedMistakeSubject = null;
function toggleMistakeType(id) {
  const idx = pickedMistakeTypes.indexOf(id);
  if (idx === -1) pickedMistakeTypes.push(id);
  else pickedMistakeTypes.splice(idx, 1);
  document.querySelectorAll("#mistake-type-row .cat-pill").forEach((el) => {
    const v = el.getAttribute("data-type");
    el.setAttribute("data-selected", pickedMistakeTypes.includes(v) ? "true" : "false");
  });
}
function pickMistakeSubject(id) {
  pickedMistakeSubject = id;
  document.querySelectorAll("#mistake-subject-row .cat-pill").forEach((el) => {
    const v = el.getAttribute("data-subj") || null;
    el.setAttribute("data-selected", v === id ? "true" : "false");
  });
}
function renderMistakeModal(m) {
  const subj = m.subjectId ? getSubject(m.subjectId) : null;
  const folder = subj && m.folderId ? getFolder(subj, m.folderId) : null;
  const file = folder && m.fileId ? getFile(folder, m.fileId) : null;
  const contextLabel = [subj && subj.name, folder && folder.name, file && file.title].filter(Boolean).join(" / ");
  const showSubjectPicker = !m.subjectId;
  const existing = m.mistakeId ? state.mistakes.find((x) => x.id === m.mistakeId) : null;
  pickedMistakeTypes = existing ? mistakeTypeIdsOf(existing).slice() : [];
  pickedMistakeSubject = m.subjectId || null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:420px; padding:22px;">
      <div class="modal-title modal-title-tight">${existing ? "تعديل الغلطة" : "تسجيل غلطة"}</div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:16px; min-height:14px;">${esc(contextLabel)}</div>

      ${
        showSubjectPicker
          ? `
      <label class="field-label field-label-lg">المادة (اختياري)</label>
      <div id="mistake-subject-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        <div class="cat-pill" data-selected="true" data-subj="" onclick="pickMistakeSubject(null)">بدون مادة</div>
        ${state.subjects.map((s) => `<div class="cat-pill" data-selected="false" data-subj="${s.id}" onclick="pickMistakeSubject('${s.id}')">${esc(s.name)}</div>`).join("")}
      </div>`
          : ""
      }

      <label class="field-label field-label-lg">نوع الغلط <span style="color:var(--faint); font-weight:500;">(اختار أكتر من واحد لو حابب)</span></label>
      <div id="mistake-type-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        ${
          state.mistakeTypes.length
            ? state.mistakeTypes
                .map(
                  (t) =>
                    `<div class="cat-pill" data-selected="${pickedMistakeTypes.includes(t.id)}" data-type="${t.id}" onclick="toggleMistakeType('${t.id}')">${esc(t.name)}</div>`,
                )
                .join("")
            : `<div style="font-size:12.5px; color:var(--faint); border:1.5px dashed var(--border); border-radius:10px; padding:10px; width:100%; text-align:center;">لسه معملتش أي نوع غلط — أضف واحد من صفحة "الأخطاء"</div>`
        }
      </div>

      <label class="field-label">السؤال / ملاحظة (اختياري)</label>
      <textarea id="mistake-text" class="field-input" rows="3" placeholder="اكتب نص السؤال أو أي تفاصيل عن الغلطة..." style="margin-bottom:20px; resize:vertical;">${existing ? esc(existing.text || "") : ""}</textarea>

      <div class="modal-actions">
        <button class="btn-primary" onclick="submitMistake('${m.folderId || ""}','${m.fileId || ""}','${m.mistakeId || ""}')">حفظ</button>
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}
function submitMistake(folderId, fileId, mistakeId) {
  if (!pickedMistakeTypes.length) {
    alert("اختار نوع غلط واحد على الأقل (لو مفيش أنواع، ضيف واحد من صفحة الأخطاء)");
    return;
  }
  const textEl = document.getElementById("mistake-text");
  const text = textEl ? textEl.value.trim() : "";
  if (mistakeId) {
    const existing = state.mistakes.find((x) => x.id === mistakeId);
    if (existing) {
      existing.typeIds = pickedMistakeTypes.slice();
      existing.text = text;
    }
  } else {
    state.mistakes.push({
      id: uid(),
      typeIds: pickedMistakeTypes.slice(),
      text,
      subjectId: pickedMistakeSubject || null,
      folderId: folderId || null,
      fileId: fileId || null,
      createdAt: new Date().toISOString(),
    });
  }
  saveData();
  closeModal();
  render();
}
function editMistake(id) {
  const m = state.mistakes.find((x) => x.id === id);
  if (!m) return;
  openModal({
    type: "mistake",
    subjectId: m.subjectId || null,
    folderId: m.folderId || null,
    fileId: m.fileId || null,
    mistakeId: id,
  });
}
function deleteMistake(id) {
  if (!confirm("حذف الغلطة دي من السجل؟")) return;
  state.mistakes = state.mistakes.filter((mm) => mm.id !== id);
  saveData();
  render();
}
function renderMistakeTypesModal() {
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:400px; padding:22px;">
      <div class="modal-title">إدارة أنواع الأخطاء</div>
      ${
        state.mistakeTypes.length
          ? `<div style="display:flex; flex-direction:column; gap:8px; margin-bottom:18px;">
        ${state.mistakeTypes
          .map(
            (t) => `
          <div style="display:flex; align-items:center; gap:10px; padding:8px 10px; border:1px solid var(--border-soft); border-radius:10px;">
            <span style="width:14px;height:14px;border-radius:50%;background:${t.color}; flex-shrink:0;"></span>
            <span style="flex:1; font-size:13.5px; font-weight:600;">${esc(t.name)}</span>
            <button onclick="deleteMistakeType('${t.id}')" title="حذف" class="icon-btn">
              <i data-lucide="trash-2" class="ico-14"></i>
            </button>
          </div>`,
          )
          .join("")}
      </div>`
          : `<div class="empty-state compact" style="margin-bottom:18px;">لسه معملتش أي نوع غلط</div>`
      }
      <label class="field-label">نوع جديد</label>
      <div style="display:flex; gap:8px; margin-bottom:20px;">
        <input id="new-mtype-name" class="field-input" placeholder="مثال: تسرع، سوء فهم السؤال..." style="flex:1;">
        <input id="new-mtype-color" type="color" value="#5AA9E6" class="color-input">
      </div>
      <div class="modal-actions">
        <button class="btn-primary" onclick="addMistakeType()">إضافة</button>
        <button class="btn-ghost" onclick="closeModal()">تم</button>
      </div>
    </div>
  </div>`;
}
function addMistakeType() {
  const nameInput = document.getElementById("new-mtype-name");
  const colorInput = document.getElementById("new-mtype-color");
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    return;
  }
  if (state.mistakeTypes.some((t) => t.name === name)) {
    nameInput.focus();
    return;
  }
  state.mistakeTypes.push({ id: uid(), name, color: colorInput.value });
  nameInput.value = "";
  saveData();
  render();
}
function deleteMistakeType(id) {
  const t = state.mistakeTypes.find((x) => x.id === id);
  if (!t) return;
  if (!confirm(`حذف نوع "${t.name}"؟ الغلطات المسجلة بيه هتفضل موجودة بس من غير تصنيف واضح.`)) return;
  state.mistakeTypes = state.mistakeTypes.filter((x) => x.id !== id);
  saveData();
  render();
}
function resolveMistakeLocation(m) {
  if (!m.subjectId) return null;
  const subj = getSubject(m.subjectId);
  if (!subj) return null;
  let folder = null,
    file = null;
  if (m.folderId) folder = getFolder(subj, m.folderId);
  if (folder && m.fileId) file = getFile(folder, m.fileId);
  return { subj, folder, file };
}
function mistakeTypeIdsOf(m) {
  if (Array.isArray(m.typeIds) && m.typeIds.length) return m.typeIds;
  if (m.typeId) return [m.typeId];
  return [];
}
function renderMistakeRow(m) {
  const ids = mistakeTypeIdsOf(m);
  const badges = ids
    .map((id) => {
      const color = getMistakeTypeColor(id);
      return `<span class="badge" style="background:${color}22; color:${color}; white-space:nowrap;">${esc(getMistakeTypeName(id))}</span>`;
    })
    .join("");
  const loc = resolveMistakeLocation(m);
  let dateStr = "";
  try {
    dateStr = new Date(m.createdAt).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
  } catch (e) {}
  return `
    <div style="display:flex; align-items:flex-start; gap:10px; padding:10px 12px; border:1px solid var(--border-soft); border-radius:10px;">
      <div style="display:flex; flex-wrap:wrap; gap:4px; flex-shrink:0; max-width:120px;">${badges || '<span class="badge" style="background:var(--surface-3); color:var(--faint);">بدون نوع</span>'}</div>
      <div class="grow">
        ${m.text ? `<div style="font-size:13px; margin-bottom:4px;">${esc(m.text)}</div>` : ""}
        ${
          loc && (loc.folder || loc.file)
            ? `<div class="mono" style="font-size:11px; color:var(--faint);">${loc.folder ? esc(loc.folder.name) : ""}${loc.file ? " / " + esc(loc.file.title) : ""}</div>`
            : ""
        }
        <div class="mono" style="font-size:10.5px; color:var(--faint); margin-top:2px;">${dateStr}</div>
      </div>
      <div style="display:flex; gap:2px; flex-shrink:0;">
        <button onclick="editMistake('${m.id}')" title="تعديل" class="icon-btn">
          <i data-lucide="pencil" class="ico-13"></i>
        </button>
        <button onclick="deleteMistake('${m.id}')" title="حذف" class="icon-btn">
          <i data-lucide="trash-2" class="ico-13"></i>
        </button>
      </div>
    </div>`;
}
