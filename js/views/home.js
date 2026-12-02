/* ---------------- HOME VIEW ---------------- */

function renderDueReviewsSection() {
  const all = getDueReviews();
  const q = reviewQuery.trim().toLowerCase();
  const due = all.filter(
    (d) =>
      (!reviewSubject || d.subj.id === reviewSubject) &&
      (reviewStage === "" || String(d.stage) === reviewStage) &&
      (!q || (d.file.title || "").toLowerCase().includes(q)),
  );
  const subjectsInDue = [];
  all.forEach((d) => {
    if (!subjectsInDue.some((s) => s.id === d.subj.id)) subjectsInDue.push(d.subj);
  });
  const stagesInDue = [...new Set(all.map((d) => d.stage))].sort();
  const groups = [];
  due.forEach((d) => {
    let g = groups.find((x) => x.subj.id === d.subj.id);
    if (!g) groups.push((g = { subj: d.subj, items: [] }));
    g.items.push(d);
  });
  const chip = (label, selected, onclick) => `<button type="button" class="cat-pill chip" data-selected="${selected}" onclick="${onclick}">${label}</button>`;
  return `
    <div class="dash-card" style="padding:18px; margin-bottom:20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
        <div style="font-weight:800; font-size:16px; display:flex; align-items:center; gap:8px;">
          <i data-lucide="brain" style="width:17px;height:17px; color:var(--success);"></i> مراجعات مستحقة
        </div>
        ${all.length > 0 ? `<span class="mono t-faint-sm">${due.length === all.length ? all.length : `${due.length} من ${all.length}`} ${all.length === 1 ? "مراجعة" : "مراجعات"}</span>` : ""}
      </div>
      ${
        all.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:20px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13px;">مفيش مراجعات مستحقة دلوقتي — هتظهر هنا تلقائي بعد يوم، 3 أسابيع، وشهر من إنجاز كل ملف</div>
        </div>
      `
          : `
        <input id="rev-search" type="search" class="field-input rev-search" placeholder="ابحث في المراجعات..." value="${esc(reviewQuery)}" oninput="setReviewQuery(this.value)">
        ${
          subjectsInDue.length > 1
            ? `<div class="chip-row" aria-label="المادة">${chip("كل المواد", !reviewSubject, "setReviewSubject('')")}${subjectsInDue.map((s) => chip(esc(s.name), reviewSubject === s.id, `setReviewSubject('${s.id}')`)).join("")}</div>`
            : ""
        }
        ${
          stagesInDue.length > 1
            ? `<div class="chip-row" aria-label="الجولة">${chip("كل الجولات", reviewStage === "", "setReviewStage('')")}${stagesInDue.map((st) => chip(esc(REVIEW_STAGE_LABELS[st] || "مراجعة"), reviewStage === String(st), `setReviewStage('${st}')`)).join("")}</div>`
            : ""
        }
        ${
          due.length === 0
            ? `<div class="empty-state compact">مفيش مراجعات مطابقة للفلتر ده</div>`
            : groups
                .map((g) => {
                  const collapsed = !!reviewCollapsed[g.subj.id];
                  return `
        <div class="rev-group">
          <button type="button" class="rev-group-head" aria-expanded="${!collapsed}" onclick="toggleReviewGroup('${g.subj.id}')">
            <span class="cat-prog-dot" style="background:${esc(g.subj.color)};"></span>
            <span class="rev-group-name">${esc(g.subj.name)}</span>
            <span class="mono t-muted-sm">${g.items.length}</span>
            <i data-lucide="${collapsed ? "chevron-down" : "chevron-up"}" class="cat-chevron"></i>
          </button>
          ${
            collapsed
              ? ""
              : `<div class="rev-items">${g.items
                  .map(
                    (d) => `
            <div class="file-row rev-row" onclick="goToFileInExplorer('${d.subj.id}','${d.folder.id}','${d.file.id}')">
              <div class="grow">
                <div class="rev-title">${esc(d.file.title)}</div>
                <div class="rev-meta">
                  <span class="badge" style="background:var(--success-soft); color:var(--success);">${esc(REVIEW_STAGE_LABELS[d.stage] || "مراجعة")}</span>
                  <span class="t-faint-sm">${esc(d.folder.name)}</span>
                </div>
              </div>
              <button type="button" class="rev-done" title="راجعتها" aria-label="راجعتها: ${esc(d.file.title)}" onclick="event.stopPropagation(); markReviewDone('${d.subj.id}','${d.folder.id}','${d.file.id}')"><i data-lucide="check"></i></button>
            </div>`,
                  )
                  .join("")}</div>`
          }
        </div>`;
                })
                .join("")
        }
      `
      }
    </div>`;
}

function renderPlatformsSection() {
  return `
    <div class="dash-card" style="padding:18px; margin-bottom:20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
        <div style="font-weight:800; font-size:16px;">المنصات</div>
        <button onclick="openModal({type:'platform'})" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px;">
  <i data-lucide="plus" class="ico-14"></i> منصة جديدة
</button>
${
  state.platforms.length > 0
    ? `
<button onclick="openModal({type:'link-subjects'})" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px;">
  <i data-lucide="link" class="ico-14"></i> ربط المواد
</button>`
    : ""
}
      </div>
      ${
        state.platforms.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:24px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13px;">لسه مفيش منصات مضافة — أضف منصاتك (زي يوتيوب، نون، إدراك...) وابدأ تربط المواد بيها</div>
        </div>
      `
          : `
        <div style="display:flex; gap:14px; flex-wrap:wrap;">
          ${state.platforms
            .map(
              (p) => `
          <div style="display:flex; flex-direction:column; align-items:center; gap:6px; width:74px; position:relative; ${p.link ? "cursor:pointer;" : ""}" ${p.link ? `onclick="window.open('${esc(p.link)}', '_blank')"` : ""}>
            <button onclick="event.stopPropagation(); deletePlatform('${p.id}')" title="حذف" style="position:absolute; top:-6px; left:-2px; background:var(--surface-3); border:none; border-radius:50%; width:18px; height:18px; display:flex; align-items:center; justify-content:center; color:var(--faint); cursor:pointer; z-index:1;">
              <i data-lucide="x" style="width:10px;height:10px;"></i>
            </button>
            <div style="width:52px; height:52px; border-radius:14px; background:var(--surface-3); border:1px solid var(--border-soft); display:flex; align-items:center; justify-content:center; overflow:hidden;">
              ${p.logoUrl ? `<img src="${esc(p.logoUrl)}" alt="${esc(p.name)}" style="width:100%; height:100%; object-fit:contain; padding:6px;" onerror="this.style.display='none'">` : `<i data-lucide="layout-grid" style="width:22px;height:22px; color:var(--faint);"></i>`}
            </div>
            <button onclick="event.stopPropagation(); openModal({type:'platform-edit', platformId:'${p.id}'})" title="تعديل" style="position:absolute; top:-6px; right:-2px; background:var(--surface-3); border:none; border-radius:50%; width:18px; height:18px; display:flex; align-items:center; justify-content:center; color:var(--faint); cursor:pointer; z-index:1;">
              <i data-lucide="pencil" style="width:9px;height:9px;"></i>
            </button>
            <div style="font-size:11px; color:var(--muted); text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; width:100%;">${esc(p.name)}</div>
          </div>`,
            )
            .join("")}
        </div>
      `
      }
    </div>`;
}

function renderSettingsView() {
  return `
    <div style="display:flex; flex-direction:column; gap:20px; max-width:640px;">

      <div class="dash-card" style="padding:18px;">
        <div class="row-between" style="margin-bottom:10px;">
          <div class="modal-title" style="margin-bottom:0;">الوقت الفعلي</div>
          <div class="cat-pill" data-selected="${!!(state.settings && state.settings.trackActualTime)}" style="font-size:12px; padding:6px 12px;" onclick="toggleTrackActualTime()">
            <i data-lucide="timer" class="ico-12" style="vertical-align:-2px;"></i> ${state.settings && state.settings.trackActualTime ? "مفعّل" : "متوقف"}
          </div>
        </div>
        <div style="color:var(--muted); font-size:12.5px;">لما تكمّل ملف من تصنيف مفعّل عليه "ليه مدة"، هيظهرلك نفس اختيار الساعات والدقائق تسجّل فيه خدت قد إيه فعليًا، وتشوف بعدها المدة المتوقعة جنب الفعلية.</div>
      </div>

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">النسخة الاحتياطية</div>
        <div style="color:var(--muted); font-size:12.5px; margin-bottom:14px;">حمّل نسخة من كل بياناتك (المواد، الملفات، المهام، السجل، المنصات، التصنيفات)، أو ارفع نسخة قديمة لاستعادتها.</div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button onclick="exportBackup()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="download" class="ico-15"></i> تصدير نسخة احتياطية
          </button>
          <button onclick="triggerImportBackup()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="upload" class="ico-15"></i> استيراد نسخة احتياطية
          </button>
        </div>
        <input type="file" id="backup-file-input" accept=".json,application/json" style="display:none" onchange="handleImportBackup(this)">
      </div>

      ${renderPlatformsSection()}

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">بيانات الحساب</div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <div>
            <div style="font-size:12px; color:var(--muted); margin-bottom:3px;">الإيميل</div>
            <div class="mono" style="font-size:13.5px; font-weight:600;">${esc(state.user.email || "")}</div>
          </div>
          <button onclick="doLogout()" class="btn-ghost" style="display:flex; align-items:center; gap:6px;">
            <i data-lucide="log-out" class="ico-15"></i> تسجيل الخروج
          </button>
        </div>
      </div>

      <div class="dash-card" style="padding:18px;">
        <div class="modal-title" style="margin-bottom:14px;">تغيير كلمة السر</div>
        <label class="field-label">كلمة السر الحالية</label>
        <div style="margin-bottom:14px;">${passwordFieldHTML("pw-current", "current-password")}</div>
        <label class="field-label">كلمة السر الجديدة</label>
        <div style="margin-bottom:14px;">${passwordFieldHTML("pw-new", "new-password", "6 حروف/أرقام على الأقل")}</div>
        <label class="field-label">تأكيد كلمة السر الجديدة</label>
        <div style="margin-bottom:14px;">${passwordFieldHTML("pw-confirm", "new-password")}</div>
        ${
          state.settingsPwMsg
            ? `<div style="font-size:12.5px; margin-bottom:12px; color:${state.settingsPwMsgType === "success" ? "var(--success)" : "#F2795B"};">${esc(state.settingsPwMsg)}</div>`
            : ""
        }
        <button onclick="submitPasswordChange()" class="btn-primary" style="opacity:${state.settingsPwBusy ? 0.6 : 1};" ${state.settingsPwBusy ? "disabled" : ""}>
          ${state.settingsPwBusy ? "جارِ الحفظ..." : "حفظ كلمة السر الجديدة"}
        </button>
      </div>

    </div>`;
}
function passwordChangeErrorMessage(e) {
  const code = (e && e.code) || "";
  if (code.includes("wrong-password") || code.includes("invalid-credential")) return "كلمة السر الحالية غلط";
  if (code.includes("weak-password")) return "كلمة السر الجديدة لازم تكون 6 حروف/أرقام على الأقل";
  if (code.includes("requires-recent-login")) return "لازم تسجل خروج وتدخل تاني قبل ما تقدر تغيّر كلمة السر";
  if (code.includes("network-request-failed")) return "مفيش اتصال بالإنترنت";
  return "حصل خطأ، حاول تاني";
}
async function submitPasswordChange() {
  const current = (document.getElementById("pw-current") || {}).value || "";
  const next = (document.getElementById("pw-new") || {}).value || "";
  const confirmPw = (document.getElementById("pw-confirm") || {}).value || "";
  if (!current || !next || !confirmPw) {
    state.settingsPwMsg = "من فضلك املأ كل الحقول";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  if (next.length < 6) {
    state.settingsPwMsg = "كلمة السر الجديدة لازم تكون 6 حروف/أرقام على الأقل";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  if (next !== confirmPw) {
    state.settingsPwMsg = "كلمة السر الجديدة والتأكيد مش متطابقين";
    state.settingsPwMsgType = "error";
    render();
    return;
  }
  state.settingsPwBusy = true;
  state.settingsPwMsg = "";
  render();
  try {
    const cred = firebase.auth.EmailAuthProvider.credential(state.user.email, current);
    await auth.currentUser.reauthenticateWithCredential(cred);
    await auth.currentUser.updatePassword(next);
    state.settingsPwMsg = "اتغيرت كلمة السر بنجاح";
    state.settingsPwMsgType = "success";
  } catch (e) {
    state.settingsPwMsg = passwordChangeErrorMessage(e);
    state.settingsPwMsgType = "error";
  }
  state.settingsPwBusy = false;
  render();
}

function renderHome() {
  const t = taskStats();
  const o = overallStats();
  const dueCount = getDueReviews().length;
  const showReviewNotice = dueCount > 0 && !isReviewNoticeDismissed();
  const doneCount = state.tasks.reduce((n, tk) => {
    const { file } = resolveTask(tk);
    return n + (file && file.done ? 1 : 0);
  }, 0);
  const filteredTasks = state.tasks.filter((tk) => {
    const { file } = resolveTask(tk);
    if (!file) return false;
    if (state.taskFilter === "pending") return !file.done;
    if (state.taskFilter === "done") return file.done;
    return true;
  });
  return `
    ${
      showReviewNotice
        ? `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; background:var(--success-soft); border:1px solid var(--success); border-radius:12px; padding:10px 14px; margin-bottom:16px; cursor:pointer;" onclick="setView('due-reviews')">
      <div style="display:flex; align-items:center; gap:8px; font-size:12.5px; color:var(--success); font-weight:600;">
        <i data-lucide="bell" class="ico-14"></i>
        عليك ${dueCount} ${dueCount === 1 ? "مراجعة مستحقة" : "مراجعات مستحقة"} النهاردة
      </div>
      <button onclick="event.stopPropagation(); dismissReviewNotice()" title="إخفاء لحد بكرة" style="background:none; border:none; color:var(--success); cursor:pointer; padding:4px; flex-shrink:0;">
        <i data-lucide="x" class="ico-14"></i>
      </button>
    </div>`
        : ""
    }

    <div class="dash-card" style="padding:18px; margin-bottom:16px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; flex-wrap:wrap; gap:10px;">
        <div style="font-weight:800; font-size:16px;">مهامي المختارة</div>
        <button onclick="openModal({type:'import'})" class="btn-primary" style="display:flex; align-items:center; gap:6px;">
          <i data-lucide="plus" class="ico-15"></i> استيراد ملف كمهمة
        </button>
      </div>
      ${
        t.total > 0
          ? `<div style="display:flex; gap:20px; flex-wrap:wrap; margin-bottom:14px; font-size:13px;">
        <div><span class="t-muted">إجمالي</span> <span class="mono" style="font-weight:700;">${t.total}</span></div>
        <div><span class="t-muted">خلصتها</span> <span class="mono" style="font-weight:700; color:var(--success);">${t.done}</span></div>
        <div><span class="t-muted">متبقية</span> <span class="mono" style="font-weight:700; color:var(--warning);">${t.remaining}</span></div>
      </div>`
          : ""
      }

      ${
        state.tasks.length === 0
          ? `
        <div style="text-align:center; color:var(--faint); padding:50px 20px; border:1.5px dashed var(--border); border-radius:12px;">
          <div style="font-size:13.5px;">لسه ما اخترتش مهام — ضيف من "الناقص عليك" فوق، أو دوس "استيراد ملف كمهمة"</div>
        </div>
      `
          : `
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:10px;">
          <div style="display:flex; gap:6px;">
            <div class="cat-pill" data-selected="${state.taskFilter === "all"}" onclick="setTaskFilter('all')">الكل (${state.tasks.length})</div>
            <div class="cat-pill" data-selected="${state.taskFilter === "pending"}" onclick="setTaskFilter('pending')">متبقي (${state.tasks.length - doneCount})</div>
            <div class="cat-pill" data-selected="${state.taskFilter === "done"}" onclick="setTaskFilter('done')">مكتمل (${doneCount})</div>
          </div>
          ${
            doneCount > 0
              ? `<button onclick="clearCompletedTasks()" class="btn-ghost btn-sm row">
                  <i data-lucide="eraser" class="ico-13"></i> امسح المكتملة
                </button>`
              : ""
          }
        </div>
        ${
          filteredTasks.length === 0
            ? `
          <div style="text-align:center; color:var(--faint); padding:30px 20px; border:1.5px dashed var(--border); border-radius:12px;">
            <div style="font-size:13px;">مفيش مهام في الفلتر ده</div>
          </div>
        `
            : `
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${filteredTasks.map(taskRow).join("")}
          </div>
        `
        }
      `
      }
    </div>

    <div class="dash-card" style="padding:18px; margin-bottom:16px;">
      <div class="row-between" style="margin-bottom:14px;">
        <div style="font-weight:800; font-size:16px;">التقدم الكلي في الدراسة</div>
        <button onclick="openModal({type:'categories'})" class="btn-ghost btn-sm row">
          <i data-lucide="settings-2" class="ico-13"></i> إدارة التصنيفات
        </button>
      </div>
      <div class="home-progress">
        ${ringHTML(o.pct, "var(--success)", 80, 9)}
        <div class="home-stats">
          <div><div class="t-muted">مكتملة</div><div class="mono stat-num" style="color:var(--success);">${o.done}</div></div>
          <div><div class="t-muted">متبقية</div><div class="mono stat-num" style="color:var(--warning);">${o.remaining}</div></div>
          <div><div class="t-muted">الإجمالي</div><div class="mono stat-num">${o.total}</div></div>
        </div>
      </div>
      ${
        o.categories.length
          ? `
      <div class="cat-prog-list">
        ${o.categories
          .map((c) => {
            const color = getCategoryColor(c.name);
            return `
        <div class="cat-prog-row">
          <div class="cat-prog-head">
            <span class="cat-prog-name"><span class="cat-prog-dot" style="background:${color};"></span>${esc(c.name)}</span>
            <span class="mono t-muted-sm">${c.done}/${c.total} · ${c.pct}%</span>
          </div>
          <div class="mini-bar"><div style="width:${c.pct}%; background:${color};"></div></div>
        </div>`;
          })
          .join("")}
      </div>`
          : ""
      }
      ${
        o.excludedCategoryCount > 0
          ? `<div onclick="openModal({type:'categories'})" style="cursor:pointer; font-size:12px; color:var(--muted); margin-top:12px; display:flex; align-items:center; gap:5px; min-height:32px;">
              <i data-lucide="eye-off" class="ico-12"></i> ${excludedCategoriesLabel(o.excludedCategoryCount)}
            </div>`
          : ""
      }
    </div>

    ${missingSectionHTML()}
  `;
}

function taskRow(t) {
  const { subj, folder, file } = resolveTask(t);
  if (!file) return "";
  const noteExists = hasNoteContent(file);
  return `
  <div class="file-row" style="display:flex; align-items:flex-start; gap:12px; padding:11px 12px; border:1px solid var(--border-soft); border-radius:11px; ${file.done ? "opacity:0.6;" : ""}">
    <div class="check-btn" data-done="${file.done}" onclick='toggleTaskDone(${JSON.stringify(t)})' style="margin-top:1px;">
      ${file.done ? '<i data-lucide="check" style="width:14px;height:14px;color:#06110B;"></i>' : ""}
    </div>
    <div class="grow">
      <div style="font-weight:600; font-size:14px; ${file.done ? "text-decoration:line-through; text-decoration-color:var(--faint);" : ""} overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(file.title)}</div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:5px; flex-wrap:wrap;">
        ${categoryBadgeHTML(file.category, subj)}
        ${durationChipHTML(file)}
        <span class="t-faint-sm">${esc(subj.name)} / ${esc(folder.name)}</span>
        ${file.link ? `<a href="${esc(file.link)}" target="_blank" rel="noopener" style="color:var(--accent); display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="play-circle" class="ico-12"></i> ادخل الدرس</a>` : ""}
        ${file.pdfLink ? `<a href="${esc(file.pdfLink)}" target="_blank" rel="noopener" style="color:var(--muted); display:flex; align-items:center; gap:3px; font-size:12px;"><i data-lucide="file-text" class="ico-12"></i> PDF</a>` : ""}
        <span onclick="openModal({type:'note', subjectId:'${subj.id}', folderId:'${folder.id}', fileId:'${file.id}'})" style="color:${noteExists ? "var(--warning)" : "var(--faint)"}; cursor:pointer; display:flex; align-items:center; gap:3px; font-size:12px; font-weight:600;"><i data-lucide="sticky-note" class="ico-12"></i> ${noteExists ? "تعديل الملاحظة" : "إضافة ملاحظة"}</span>
      </div>
      ${
        noteExists
          ? `
      <div id="note-display-${file.id}" class="rich-note-display collapsed">${file.noteHtml || `<p>${esc(file.note)}</p>`}</div>
      <div id="note-toggle-${file.id}" class="note-toggle-btn" onclick="toggleNoteExpand('${file.id}')">
        <span class="note-toggle-label">عرض المزيد</span><i data-lucide="chevron-down" class="ico-12"></i>
      </div>`
          : ""
      }
    </div>
    <button class="hover-actions" onclick="removeTask('${t.id}')" title="إزالة من المهام" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="x" class="ico-15"></i>
    </button>
  </div>`;
}
