/* ---------------- EXPLORER VIEW (subjects -> nested folders -> files) ---------------- */
function renderExplorer() {
  const selectedSubj = getSubject(state.selectedSubjectId);

  return `
    <div class="explorer-row">
      <div class="dash-card explorer-sidebar" style="flex-shrink:0; overflow:hidden;">
        <div style="padding:12px 14px 8px; color:var(--muted); font-size:12px; font-weight:700; letter-spacing:.3px;">المواد</div>
        <div>
          ${state.subjects
            .map((s) => {
              const st = subjectStats(s);
              const active = s.id === state.selectedSubjectId;
              return `
            <div class="sidebar-item" data-active="${active}" style="display:flex; align-items:center; justify-content:space-between; padding:9px 14px; cursor:pointer;" onclick="selectSubject('${s.id}')">
              <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                ${subjectIconHTML(s)}
                <span style="font-size:13.5px; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.name)}</span>
              </div>
              <span class="mono" style="font-size:11px; color:var(--faint); flex-shrink:0;">${st.pct}%</span>
            </div>`;
            })
            .join("")}
        </div>
        <div style="padding:10px 14px 14px;">
          <button onclick="openModal({type:'subject'})" style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px; background:none; border:1.5px dashed var(--border); color:var(--muted); border-radius:10px; padding:9px; font-size:13px; font-weight:600; cursor:pointer;">
            <i data-lucide="plus" class="ico-15"></i> مادة جديدة
          </button>
        </div>
      </div>

      <div class="dash-card" style="flex:1; min-width:0; padding:18px;">
        ${
          !selectedSubj
            ? `
          <div style="text-align:center; color:var(--faint); padding:60px 20px;">
            <i data-lucide="folder-open" style="width:34px;height:34px; margin-bottom:10px;"></i>
            <div style="font-size:14px;">أضف مادة من القائمة الجانبية لتبدأ إضافة الفولدرات والملفات</div>
          </div>
        `
            : renderFolderLevel(selectedSubj)
        }
      </div>
    </div>
  `;
}

// Renders whatever level of the folder tree the user is currently browsing (subject root,
// or any nested folder), based on state.folderPath. Folders can contain subfolders (تفرعات)
// as well as files at the same time.
function renderFolderLevel(subj) {
  const path = state.folderPath;
  const trail = getPathTrail(subj, path);
  const folder = trail.length ? trail[trail.length - 1] : null;
  const foldersArr = folder ? folder.folders || [] : subj.folders || [];
  const directFiles = folder ? folder.files || [] : [];
  const doneCount = directFiles.filter((x) => x.done).length;
  const sStats = subjectStats(subj);

  const breadcrumbHTML = `
    <div style="display:flex; align-items:center; gap:6px; margin-bottom:14px; font-size:12.5px; flex-wrap:wrap;">
      <span class="crumb" onclick="goToDepth(-1)" style="${trail.length ? "" : "color:var(--text); font-weight:700;"}">${esc(subj.name)}</span>
      ${trail
        .map(
          (f, i) => `
        <i data-lucide="chevron-left" style="width:13px;height:13px; color:var(--faint);"></i>
        <span class="crumb" onclick="goToDepth(${i})" style="${i === trail.length - 1 ? "color:var(--text); font-weight:700;" : ""}">${esc(f.name)}</span>
      `,
        )
        .join("")}
    </div>
  `;

  const headerHTML = `
    <div class="row-between" style="margin-bottom:16px;">
      <div style="display:flex; align-items:center; gap:11px;">
        ${
          folder
            ? `
          <button onclick="goUp()" style="background:var(--surface-3); border:none; border-radius:9px; width:32px; height:32px; display:flex; align-items:center; justify-content:center; color:var(--muted); cursor:pointer; flex-shrink:0;">
            <i data-lucide="arrow-right" class="ico-16"></i>
          </button>
        `
            : subjectIconHTML(subj, 22)
        }
        <div>
          <div style="font-weight:800; font-size:17px;">${folder ? esc(folder.name) : esc(subj.name)}</div>
          <div class="mono t-muted-sm">${
            folder
              ? `${doneCount}/${directFiles.length} ملف مباشر في الفولدر ده`
              : `${sStats.done}/${sStats.total} ملف مكتمل · ${sStats.pct}%`
          }</div>
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${
          state.clipboard && state.clipboard.length
            ? `
        <div style="display:flex; align-items:center; gap:2px; background:var(--accent-soft); border-radius:10px; padding-left:4px;">
          <button onclick="pasteClipboard()" style="display:flex; align-items:center; gap:6px; background:none; border:none; color:var(--accent); cursor:pointer; padding:8px 10px; font-size:13px; font-weight:600;">
            <i data-lucide="clipboard-paste" class="ico-15"></i> لصق (${state.clipboard.length})
          </button>
          <button onclick="cancelClipboard()" title="إلغاء القص" style="background:none; border:none; color:var(--accent); cursor:pointer; padding:6px;">
            <i data-lucide="x" class="ico-13"></i>
          </button>
        </div>`
            : ""
        }
        <button onclick="toggleSelectionMode()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="${state.selectionMode ? "x" : "check-square"}" style="width:15px;height:15px;"></i> ${state.selectionMode ? "إلغاء التحديد" : "تحديد"}
        </button>
        <button onclick='openModal({type:"folder", subjectId:"${subj.id}", parentFolderId:${folder ? `"${folder.id}"` : null}})' class="btn-primary" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="folder-plus" class="ico-15"></i> فولدر جديد
        </button>
        ${
          folder
            ? `
          <button onclick='openModal({type:"file", subjectId:"${subj.id}", folderId:"${folder.id}"})' class="btn-primary" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="plus" class="ico-15"></i> ملف جديد
          </button>
        `
            : `
          <button onclick="deleteSubject('${subj.id}')" title="حذف المادة" style="background:none; border:1px solid var(--border); border-radius:10px; padding:0 12px; color:var(--faint); cursor:pointer;">
            <i data-lucide="trash-2" class="ico-15"></i>
          </button>
        `
        }
      </div>
    </div>
  `;

  const gridHTML =
    foldersArr.length === 0
      ? `
      <div style="text-align:center; color:var(--faint); padding:${folder ? "26px" : "48px"} 20px; border:1.5px dashed var(--border); border-radius:12px; ${folder ? "margin-bottom:16px;" : ""}">
        <div style="font-size:13.5px;">لا توجد فولدرات فرعية بعد${folder ? " — تقدر تضيف فولدر جواه" : ""}</div>
      </div>
    `
      : `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(160px,1fr)); gap:12px; ${folder ? "margin-bottom:20px;" : ""}">
        ${foldersArr
          .map((f) => {
            const files = collectFiles(f);
            const done = files.filter((x) => x.done).length;
            const subCount = (f.folders || []).length;
            return `
          <div class="folder-card" style="border:1px solid var(--border-soft); border-radius:13px; padding:16px; cursor:pointer; position:relative;" onclick="${state.selectionMode ? `toggleSelectItem('folder','${subj.id}','${f.id}')` : `openFolder('${f.id}')`}" ${state.selectionMode ? "" : `ondragover="onRowDragOver(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')" ondragleave="onRowDragLeave(event)" ondrop="onRowDrop(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')"`}>
            ${
              state.selectionMode
                ? `<div class="sel-check" data-checked="${isSelected("folder", subj.id, f.id)}" style="position:absolute; top:6px; right:6px; z-index:2;">
                  ${isSelected("folder", subj.id, f.id) ? '<i data-lucide="check" style="width:12px;height:12px;color:#06110B;"></i>' : ""}
                </div>`
                : `<div class="hover-actions" style="position:absolute; top:6px; left:6px; display:flex; gap:2px;">
              <button onclick="event.stopPropagation(); openModal({type:'folder', subjectId:'${subj.id}', parentFolderId:${folder ? `'${folder.id}'` : "null"}, folderId:'${f.id}'})" title="إعادة تسمية" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="pencil" class="ico-13"></i>
              </button>
              <button onclick="event.stopPropagation(); openModal({type:'move-folder', subjectId:'${subj.id}', folderId:'${f.id}'})" title="نقل الفولدر" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="move" class="ico-13"></i>
              </button>
              <button onclick="event.stopPropagation(); deleteFolder('${subj.id}','${f.id}')" title="حذف الفولدر" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:4px;">
                <i data-lucide="x" class="ico-13"></i>
              </button>
            </div>
            <div class="drag-handle" draggable="true" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()" ondragstart="onRowDragStart(event,'folder','${subj.id}',${folder ? `'${folder.id}'` : "null"},'${f.id}')" ondragend="onRowDragEnd(event)" style="position:absolute; bottom:8px; left:8px;">
              <i data-lucide="grip-vertical" class="ico-13"></i>
            </div>`
            }
            ${folderIconSVG(subj.color, 30)}
            <div style="font-weight:700; font-size:14px; margin-top:10px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.name)}</div>
            <div class="mono" style="font-size:11.5px; color:var(--faint); margin-top:3px;">${done}/${files.length} ملف${subCount ? " · " + subCount + " فولدر فرعي" : ""}</div>
          </div>`;
          })
          .join("")}
      </div>
    `;

  const filesHTML = !folder
    ? ""
    : directFiles.length === 0
      ? `
      <div style="text-align:center; color:var(--faint); padding:36px 20px; border:1.5px dashed var(--border); border-radius:12px;">
        <div style="font-size:13.5px;">لا توجد ملفات مباشرة في "${esc(folder.name)}" بعد</div>
      </div>
    `
      : `
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${directFiles.map((f) => renderFileRow(subj, folder, f)).join("")}
      </div>
    `;

  return breadcrumbHTML + headerHTML + gridHTML + filesHTML;
}

function renderFileRow(subj, folder, f) {
  const alreadyTask = state.tasks.some((t) => t.fileId === f.id && t.folderId === folder.id && t.subjectId === subj.id);
  const noteExists = hasNoteContent(f);
  const cat = state.categories.find((c) => c.name === f.category);
  const excludedFromOverall = !!(cat && cat.countsInOverall === false);
  const grade = categoryIsTest(cat) ? gradeForFile(f.id) : null;
  const gradePct = grade ? gradeItemPct(grade) : null;
  return `
  <div id="file-row-${f.id}" class="file-row" style="display:flex; align-items:flex-start; gap:12px; padding:11px 12px; border:1px solid var(--border-soft); border-radius:11px; ${f.done ? "opacity:0.6;" : ""}" ${state.selectionMode ? "" : `ondragover="onRowDragOver(event,'file','${subj.id}','${folder.id}','${f.id}')" ondragleave="onRowDragLeave(event)" ondrop="onRowDrop(event,'file','${subj.id}','${folder.id}','${f.id}')"`}>
    ${
      state.selectionMode
        ? `<div class="sel-check" data-checked="${isSelected("file", subj.id, folder.id, f.id)}" onclick="toggleSelectItem('file','${subj.id}','${folder.id}','${f.id}')" style="margin-top:1px;">
      ${isSelected("file", subj.id, folder.id, f.id) ? '<i data-lucide="check" style="width:12px;height:12px;color:#06110B;"></i>' : ""}
    </div>`
        : ""
    }
    <div class="check-btn" data-done="${f.done}" onclick="toggleFile('${subj.id}','${folder.id}','${f.id}')" style="margin-top:1px;">
      ${f.done ? '<i data-lucide="check" style="width:14px;height:14px;color:#06110B;"></i>' : ""}
    </div>
    <div class="grow">
      <div style="display:flex; align-items:center; gap:8px;">
        <div style="font-weight:600; font-size:14px; ${f.done ? "text-decoration:line-through; text-decoration-color:var(--faint);" : ""} overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(f.title)}</div>
        ${gradePct !== null ? `<span class="mono" style="font-size:11px; font-weight:700; padding:2px 7px; border-radius:20px; flex-shrink:0; background:${gradePct >= 50 ? "var(--success-soft)" : "rgba(242,121,91,0.14)"}; color:${gradePct >= 50 ? "var(--success)" : "#F2795B"};">${gradePct}%</span>` : ""}
      </div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:5px; flex-wrap:wrap;">
        ${categoryBadgeHTML(f.category, subj)}
        ${durationChipHTML(f)}
        ${excludedFromOverall ? `<span title="التصنيف ده مستبعد من حساب التقدم الكلي" style="font-size:10.5px; color:var(--faint); opacity:0.7; display:flex; align-items:center; gap:3px;"><i data-lucide="eye-off" style="width:10px;height:10px;"></i> غير محسوب في التقدم</span>` : ""}
        ${f.link ? `<a href="${esc(f.link)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="link-2" class="ico-12"></i> رابط الدرس</a>` : ""}
        ${f.pdfLink ? `<a href="${esc(f.pdfLink)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="file-text" class="ico-12"></i> PDF</a>` : ""}
        ${alreadyTask ? `<span style="font-size:11px; color:var(--success); display:flex; align-items:center; gap:3px;"><i data-lucide="check-circle" class="ico-11"></i> ضمن المهام</span>` : `<span onclick="importTask('${subj.id}','${folder.id}','${f.id}')" style="font-size:11px; color:var(--accent); cursor:pointer; font-weight:600; display:flex; align-items:center; gap:3px;"><i data-lucide="import" class="ico-11"></i> إضافة كمهمة</span>`}
        <span onclick="openModal({type:'note', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})" style="color:${noteExists ? "var(--warning)" : "var(--faint)"}; cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="sticky-note" class="ico-12"></i> ${noteExists ? "تعديل الملاحظة" : "إضافة ملاحظة"}</span>
        ${categoryIsTest(cat) ? `<span onclick="goToFileInTests('${subj.id}','${folder.id}','${f.id}')" style="color:var(--accent); cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="graduation-cap" class="ico-12"></i> فتح في الاختبارات</span>` : ""}
      </div>
      ${
        noteExists
          ? `
      <div id="note-display-${f.id}" class="rich-note-display collapsed">${f.noteHtml || `<p>${esc(f.note)}</p>`}</div>
      <div id="note-toggle-${f.id}" class="note-toggle-btn" onclick="toggleNoteExpand('${f.id}')">
        <span class="note-toggle-label">عرض المزيد</span><i data-lucide="chevron-down" class="ico-12"></i>
      </div>`
          : ""
      }
    </div>
    <div class="hover-actions" style="display:flex; gap:4px; flex-shrink:0;">
      <button onclick='openModal({type:"file", subjectId:"${subj.id}", folderId:"${folder.id}", fileId:"${f.id}"})' title="تعديل" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="pencil" class="ico-14"></i>
      </button>
      <button onclick="openModal({type:'move-file', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${f.id}'})" title="نقل الملف" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="move" class="ico-14"></i>
      </button>
      <button onclick="deleteFile('${subj.id}','${folder.id}','${f.id}')" title="حذف" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px;">
        <i data-lucide="trash-2" class="ico-14"></i>
      </button>
    </div>
    ${
      state.selectionMode
        ? ""
        : `<div class="drag-handle" draggable="true" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()" ondragstart="onRowDragStart(event,'file','${subj.id}','${folder.id}','${f.id}')" ondragend="onRowDragEnd(event)" style="margin-top:1px;">
      <i data-lucide="grip-vertical" class="ico-14"></i>
    </div>`
    }
  </div>`;
}
