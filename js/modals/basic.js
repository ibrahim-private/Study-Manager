/* ---------------- MODALS ---------------- */
function renderModal() {
  const m = state.modal;
  if (m.type === "subject") return renderSubjectModal();
  if (m.type === "folder") return renderFolderModal(m);
  if (m.type === "file") return renderFileModal(m);
  if (m.type === "import") return renderImportModal();
  if (m.type === "move-file" || m.type === "move-folder" || m.type === "move-multi") return renderMoveModal(m);
  if (m.type === "categories") return renderCategoriesModal();
  if (m.type === "category-edit") return renderCategoryEditModal(m);
  if (m.type === "mistake") return renderMistakeModal(m);
  if (m.type === "mistake-types") return renderMistakeTypesModal();
  if (m.type === "grade") return renderGradeModal(m);
  if (m.type === "note") return renderNoteModal(m);
  if (m.type === "platform") return renderPlatformModal(m);
  if (m.type === "platform-edit") return renderPlatformModal(m);
  if (m.type === "link-subjects") return renderLinkSubjectsModal();
  if (m.type === "history-edit") return renderHistoryEditModal(m);
  if (m.type === "actual-time") return renderActualTimeModal(m);
  return "";
}

function renderHistoryEditModal(m) {
  const h = (state.history || []).find((x) => x.id === m.id);
  if (!h) return "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:340px; padding:22px;">
      <div class="modal-title modal-title-tight">تعديل تاريخ ووقت الإنجاز</div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:16px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(h.title)}</div>
      <label class="field-label">التاريخ</label>
      <input id="hist-date-input" type="date" class="field-input" value="${esc(h.date || "")}" style="margin-bottom:16px;">
      <label class="field-label">الساعة</label>
      <input id="hist-time-input" type="time" class="field-input" value="${esc(h.time || "")}" style="margin-bottom:20px;">
      <div class="modal-actions">
        <button class="btn-primary" onclick="saveHistoryEdit('${h.id}')">حفظ</button>
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}
function findFileById(fileId) {
  for (const subj of state.subjects) {
    for (const { file } of subjectAllFilesWithFolder(subj)) {
      if (file.id === fileId) return file;
    }
  }
  return null;
}
function saveHistoryEdit(id) {
  const h = (state.history || []).find((x) => x.id === id);
  if (!h) return;
  const dateVal = document.getElementById("hist-date-input").value;
  const timeVal = document.getElementById("hist-time-input").value;
  if (!dateVal) {
    document.getElementById("hist-date-input").focus();
    return;
  }
  h.date = dateVal;
  h.time = timeVal || "";
  const file = findFileById(h.fileId);
  if (file && file.completedAt) {
    const dt = new Date(`${dateVal}T${timeVal || "00:00"}:00`);
    if (!isNaN(dt.getTime())) file.completedAt = dt.toISOString();
  }
  saveData();
  closeModal();
  render();
}

function renderPlatformModal(m) {
  const editing = m && m.type === "platform-edit";
  const p = editing ? getPlatform(m.platformId) : null;
  if (editing && !p) return "";
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">${editing ? "تعديل المنصة" : "منصة جديدة"}</div>
      <label class="field-label">اسم المنصة</label>
      <input id="platform-name-input" class="field-input" placeholder="مثال: يوتيوب، نون أكاديمي..." value="${editing ? esc(p.name) : ""}" style="margin-bottom:16px;">
      <label class="field-label">رابط اللوجو (اختياري)</label>
      <input id="platform-logo-input" class="field-input" placeholder="https://..." value="${editing ? esc(p.logoUrl || "") : ""}" style="margin-bottom:16px;">
      <label class="field-label">رابط المنصة (اختياري)</label>
      <input id="platform-link-input" class="field-input" placeholder="https://..." value="${editing ? esc(p.link || "") : ""}">
      <div style="color:var(--faint); font-size:11px; margin-top:6px; margin-bottom:20px;">لو حطيته، الدوس على المنصة في الرئيسية هيوديك عليه في تاب جديد</div>
      <div class="modal-actions">
        <button class="btn-primary" onclick="${editing ? `submitPlatformEdit('${p.id}')` : "submitPlatform()"}">${editing ? "حفظ" : "إضافة"}</button>
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}
function submitPlatform() {
  addPlatform(
    document.getElementById("platform-name-input").value,
    document.getElementById("platform-logo-input").value,
    document.getElementById("platform-link-input").value,
  );
}

function submitPlatformEdit(id) {
  editPlatform(
    id,
    document.getElementById("platform-name-input").value,
    document.getElementById("platform-logo-input").value,
    document.getElementById("platform-link-input").value,
  );
}

function assignSubjectPlatform(subjectId, platformId) {
  const subj = getSubject(subjectId);
  if (!subj) return;
  subj.platformId = platformId || null;
  saveData();
  render();
}
function renderLinkSubjectsModal() {
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:460px; padding:22px; max-height:82vh; display:flex; flex-direction:column;">
      <div class="modal-title" style="margin-bottom:14px;">ربط المواد بالمنصات</div>
      <div style="overflow-y:auto; flex:1; margin:-4px; padding:4px; display:flex; flex-direction:column; gap:16px;">
        ${
          state.subjects.length === 0
            ? `<div style="color:var(--faint); font-size:13px; text-align:center; padding:30px 0;">لا توجد مواد بعد.</div>`
            : state.subjects
                .map(
                  (s) => `
        <div>
          <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:13.5px; margin-bottom:8px;">
            ${subjectIconHTML(s, 16)} ${esc(s.name)}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <div class="cat-pill" data-selected="${!s.platformId}" onclick="assignSubjectPlatform('${s.id}', '')">بدون منصة</div>
            ${state.platforms.map((p) => `<div class="cat-pill" data-selected="${s.platformId === p.id}" onclick="assignSubjectPlatform('${s.id}', '${p.id}')">${esc(p.name)}</div>`).join("")}
          </div>
        </div>`,
                )
                .join("")
        }
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:14px;">
        <button class="btn-ghost" onclick="closeModal()">تم</button>
      </div>
    </div>
  </div>`;
}

function renderNoteModal(m) {
  const subj = getSubject(m.subjectId);
  const folder = getFolder(subj, m.folderId);
  const file = getFile(folder, m.fileId);
  if (!file) return "";
  const noteExists = hasNoteContent(file);
  let draftContent = null;
  try {
    draftContent = sessionStorage.getItem(noteDraftKey(m.subjectId, m.folderId, m.fileId));
  } catch (e) {}
  const initialContent =
    draftContent !== null ? draftContent : file.noteHtml || (file.note ? `<p>${esc(file.note)}</p>` : "");
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:540px; padding:22px; max-height:88vh; display:flex; flex-direction:column;">
      <div style="font-weight:800; font-size:16px; margin-bottom:4px; display:flex; align-items:center; gap:8px;">
        <i data-lucide="sticky-note" style="width:17px;height:17px; color:var(--warning);"></i> ملاحظة
      </div>
      <div style="color:var(--muted); font-size:12.5px; margin-bottom:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(file.title)}</div>
      ${!noteExists ? `<div style="color:var(--faint); font-size:12.5px; margin-bottom:8px;">لا توجد ملاحظة على الملف ده لسه — عايز تضيف واحدة؟</div>` : ""}

      <div class="note-toolbar" id="note-toolbar">
        <button type="button" class="note-tool-btn" data-cmd="bold" onmousedown="event.preventDefault()" onclick="noteExec('bold')" title="عريض"><i data-lucide="bold" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="italic" onmousedown="event.preventDefault()" onclick="noteExec('italic')" title="مائل"><i data-lucide="italic" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="underline" onmousedown="event.preventDefault()" onclick="noteExec('underline')" title="تسطير"><i data-lucide="underline" class="ico-15"></i></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" data-cmd="insertUnorderedList" onmousedown="event.preventDefault()" onclick="noteExec('insertUnorderedList')" title="قائمة نقطية"><i data-lucide="list" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" data-cmd="insertOrderedList" onmousedown="event.preventDefault()" onclick="noteExec('insertOrderedList')" title="قائمة مرقمة"><i data-lucide="list-ordered" class="ico-15"></i></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" data-cmd="superscript" onmousedown="event.preventDefault()" onclick="noteExec('superscript')" title="أس (X²) — للأسس في الرياضيات"><span class="mono" style="font-size:12px;font-weight:700;">X²</span></button>
        <button type="button" class="note-tool-btn" data-cmd="subscript" onmousedown="event.preventDefault()" onclick="noteExec('subscript')" title="دليل سفلي (X₂) — لأرقام المعادلات الكيميائية"><span class="mono" style="font-size:12px;font-weight:700;">X₂</span></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="insertNoteFraction()" title="كسر بشرطة (a/b) — لقوانين الفيزياء"><span class="mono" style="font-size:11px;font-weight:700;">a/b</span></button>
        <div style="width:1px; align-self:stretch; background:var(--border); margin:2px 2px;"></div>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="toggleNoteSymbols()" title="رموز رياضية وكيميائية"><i data-lucide="sigma" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault(); saveNoteSelection();" onclick="document.getElementById('note-image-input').click()" title="رفع صورة"><i data-lucide="image-plus" class="ico-15"></i></button>
        <button type="button" class="note-tool-btn" onmousedown="event.preventDefault()" onclick="noteExec('removeFormat')" title="مسح التنسيق"><i data-lucide="eraser" class="ico-15"></i></button>
      </div>

      <div id="note-symbols-row" class="note-symbols-row" data-open="false">
        ${[
          "→",
          "⇌",
          "↔",
          "↑",
          "↓",
          "Δ",
          "×",
          "÷",
          "±",
          "√",
          "°",
          "≈",
          "≠",
          "≤",
          "≥",
          "∞",
          "·",
          "π",
          "θ",
          "λ",
          "μ",
          "α",
          "β",
          "γ",
          "σ",
          "φ",
          "Ω",
          "∴",
          "∵",
        ]
          .map(
            (s) =>
              `<button type="button" class="note-sym-btn" onmousedown="event.preventDefault()" onclick="insertNoteText('${s}')">${s}</button>`,
          )
          .join("")}
      </div>

      <div id="note-editor" class="note-editor" contenteditable="true" dir="auto" data-placeholder="اكتب ملاحظتك هنا... تقدر تلصق صورة أو تنسخ معادلة/كسر من مكان تاني وتعمله لصق (Ctrl+V)" onpaste="handleNotePaste(event)" oninput="scheduleNoteDraftSave('${m.subjectId}','${m.folderId}','${m.fileId}')">${initialContent}</div>
      <input type="file" id="note-image-input" accept="image/*" style="display:none" onchange="handleNoteImageUpload(this)">
      <div style="color:var(--faint); font-size:11px; margin-top:6px;">الصور بتتضغط تلقائيًا قبل الحفظ عشان توفر مساحة</div>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:16px;">
        <button class="btn-ghost" onclick="cancelNoteEdit('${m.subjectId}','${m.folderId}','${m.fileId}')">إلغاء</button>
        <button class="btn-primary" onclick="submitNote('${m.subjectId}','${m.folderId}','${m.fileId}')">حفظ</button>
      </div>
    </div>
  </div>`;
}

function renderSubjectModal() {
  pickedPlatformId = null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">مادة جديدة</div>
      <label class="field-label">اسم المادة</label>
      <input id="subj-name-input" class="field-input" placeholder="مثال: رياضيات" style="margin-bottom:16px;">
      <label class="field-label field-label-lg">اللون</label>
      <div id="swatch-row" style="display:flex; gap:8px; margin-bottom:20px; flex-wrap:wrap;">
        ${SUBJECT_PALETTE.map((c, i) => `<div class="swatch" data-selected="${i === 0}" data-color="${c}" style="background:${c};" onclick="pickSwatch('${c}')"></div>`).join("")}
      </div>
      <label class="field-label field-label-lg">المنصة (اختياري)</label>
      <div id="platform-pick-row" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px;">
        <div class="cat-pill" data-selected="true" data-platform="" onclick="pickSubjectPlatform('')">بدون منصة</div>
        ${state.platforms.map((p) => `<div class="cat-pill" data-selected="false" data-platform="${p.id}" onclick="pickSubjectPlatform('${p.id}')">${esc(p.name)}</div>`).join("")}
      </div>
      ${state.platforms.length === 0 ? `<div style="color:var(--faint); font-size:11px; margin-top:-14px; margin-bottom:16px;">لسه مفيش منصات — تقدر تضيفها من الرئيسية</div>` : ""}
      <div class="modal-actions">
        <button class="btn-primary" onclick="submitSubject()">إضافة</button>
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}
function pickSwatch(c) {
  pickedColor = c;
  document
    .querySelectorAll("#swatch-row .swatch")
    .forEach((el) => el.setAttribute("data-selected", el.getAttribute("data-color") === c ? "true" : "false"));
}
function pickSubjectPlatform(id) {
  pickedPlatformId = id || null;
  document
    .querySelectorAll("#platform-pick-row .cat-pill")
    .forEach((el) =>
      el.setAttribute("data-selected", el.getAttribute("data-platform") === (id || "") ? "true" : "false"),
    );
}
function submitSubject() {
  addSubject(document.getElementById("subj-name-input").value, pickedColor, pickedPlatformId);
}

function renderFolderModal(m) {
  const subj = getSubject(m.subjectId);
  const parentFolder = m.parentFolderId ? getFolder(subj, m.parentFolderId) : null;
  const contextLabel = parentFolder ? `${esc(subj.name)} / ${esc(parentFolder.name)}` : esc(subj.name);
  const existing = m.folderId ? getFolder(subj, m.folderId) : null;
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:360px; padding:22px;">
      <div class="modal-title">${existing ? "تعديل اسم الفولدر" : "فولدر جديد"} <span style="color:var(--muted); font-weight:500; font-size:13px;">— ${contextLabel}</span></div>
      <label class="field-label">اسم الفولدر</label>
      <input id="folder-name-input" class="field-input" placeholder="مثال: المحاضرات، الواجبات..." value="${existing ? esc(existing.name) : ""}" style="margin-bottom:20px;">
      <div class="modal-actions">
        <button class="btn-primary" onclick="submitFolder('${subj.id}', ${m.parentFolderId ? `'${m.parentFolderId}'` : "null"}, ${existing ? `'${existing.id}'` : "null"})">${existing ? "حفظ" : "إضافة"}</button>
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
      </div>
    </div>
  </div>`;
}
function submitFolder(subjectId, parentFolderId, folderId) {
  const name = document.getElementById("folder-name-input").value;
  if (folderId) renameFolder(subjectId, folderId, name);
  else addFolder(subjectId, parentFolderId, name);
}

let pickedCategory = null;
function renderFileModal(m) {
  const subj = getSubject(m.subjectId);
  const folder = getFolder(subj, m.folderId);
  const existing = m.fileId ? getFile(folder, m.fileId) : null;
  const categories = state.categories.map((c) => c.name);
  pickedCategory = existing ? existing.category : categories[0] || null;
  categoryManuallyPicked = false;
  autoPickBase = null;
  const startMin = existing && existing.durationMin > 0 ? existing.durationMin : 0;
  pickedDurH = Math.floor(startMin / 60);
  pickedDurM = startMin % 60;
  const showDur = categoryHasDuration(state.categories.find((x) => x.name === pickedCategory));
  return `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal-card dash-card" style="width:420px; padding:22px; max-height:88vh; overflow-y:auto;">
      <div class="modal-title">${existing ? "تعديل الملف" : "ملف جديد"} <span style="color:var(--muted); font-weight:500; font-size:13px;">— ${esc(subj.name)} / ${esc(folder.name)}</span></div>

      <label class="field-label">اسم الملف</label>
      <input id="f-title" class="field-input" oninput="autoPickCategory(this.value)" placeholder="مثال: الدرس الثالث - الطاقة الحركية" value="${existing ? esc(existing.title) : ""}" style="margin-bottom:16px;">

      <label class="field-label field-label-lg">التصنيف</label>
      <div id="cat-row" style="display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
        ${
          categories.length
            ? categories
                .map(
                  (c) =>
                    `<div class="cat-pill" data-selected="${pickedCategory === c}" data-cat="${c}" style="flex:1;" onclick="pickCategoryManual('${c}')">${c}${categoryHasDuration(state.categories.find((x) => x.name === c)) ? ' <i data-lucide="clock" class="ico-11" style="vertical-align:-2px;"></i>' : ""}</div>`,
                )
                .join("")
            : `<div style="font-size:12.5px; color:var(--faint); border:1.5px dashed var(--border); border-radius:10px; padding:10px; width:100%; text-align:center;">لسه معملتش أي تصنيف — أضف واحد من كارت "التقدم الكلي" في الرئيسية</div>`
        }
      </div>

      <div id="dur-block" style="display:${showDur ? "block" : "none"}; margin-bottom:16px;">
        <label class="field-label">مدة المهمة (اختياري)</label>
        ${durationPickerHTML()}
      </div>

      <label class="field-label">رابط المنصة / الدرس (اختياري)</label>
      <input id="f-link" class="field-input" placeholder="https://..." value="${existing ? esc(existing.link || "") : ""}" style="margin-bottom:16px;">

      <label class="field-label">رابط ملف PDF (اختياري)</label>
      <input id="f-pdf" class="field-input" placeholder="https://..." value="${existing ? esc(existing.pdfLink || "") : ""}" style="margin-bottom:16px;">

      <label class="field-label">ملاحظة (اختياري)</label>
      <textarea id="f-note" class="field-input" placeholder="أي ملاحظة بسيطة على الملف...">${existing ? esc(existing.note || "") : ""}</textarea>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:20px;">
        <button class="btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn-primary" onclick="submitFile('${subj.id}','${folder.id}', ${existing ? `'${existing.id}'` : "null"})">${existing ? "حفظ" : "إضافة"}</button>
      </div>
    </div>
  </div>`;
}
function pickCategory(c) {
  pickedCategory = c;
  document
    .querySelectorAll("#cat-row .cat-pill")
    .forEach((el) => el.setAttribute("data-selected", el.getAttribute("data-cat") === c ? "true" : "false"));
  const block = document.getElementById("dur-block");
  if (block) {
    block.style.display = categoryHasDuration(state.categories.find((x) => x.name === c)) ? "block" : "none";
    if (block.style.display === "block") scrollDurationSelection();
  }
}
