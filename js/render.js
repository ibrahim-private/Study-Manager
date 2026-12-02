/* ---------------- rendering helpers ---------------- */
function ringHTML(pct, color, size, thick) {
  return `<div class="ring" style="--pct:${pct}; --ring-color:${color}; --thick:${thick}px; width:${size}px; height:${size}px;">
    <div class="mono" style="position:relative; z-index:1; text-align:center;">
      <div style="font-size:${size * 0.24}px; font-weight:600; color:var(--text); line-height:1;">${pct}%</div>
    </div>
  </div>`;
}
function folderIconSVG(color, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" style="flex-shrink:0;"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>`;
}
function renderSelectionBar() {
  const count = state.selectedItems.length;
  return `
  <div class="selection-bar" style="position:fixed; bottom:20px; left:50%; transform:translateX(-50%); z-index:40; background:var(--surface); border:1px solid var(--border-soft); border-radius:14px; box-shadow:0 8px 30px rgba(0,0,0,0.35); padding:10px 14px; display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center;">
    <span class="mono" style="font-size:12.5px; color:var(--muted); white-space:nowrap;">${count} ${count === 1 ? "عنصر محدد" : "عناصر محددة"}</span>
    <button onclick="openMoveSelected()" class="btn-primary" style="display:flex; align-items:center; gap:6px; padding:8px 14px; font-size:12.5px;">
      <i data-lucide="move" class="ico-14"></i> نقل
    </button>
    <button onclick="cutSelection()" class="btn-ghost" style="display:flex; align-items:center; gap:6px; padding:8px 14px; font-size:12.5px;">
      <i data-lucide="scissors" class="ico-14"></i> قص
    </button>
    <button onclick="clearSelection()" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:8px; font-size:12.5px;">
      إلغاء
    </button>
  </div>`;
}

/* ---------------- mobile bottom navigation (shown via CSS on small screens only) ---------------- */
// DOM order = visual order right-to-left (the page is RTL): المكتبة، المراجعات، الرئيسية، الاختبارات، السجل
function renderBottomNav() {
  const items = [
    { view: "explorer", icon: "folder-tree", label: "المكتبة" },
    { view: "due-reviews", icon: "brain", label: "المراجعات" },
    { view: "home", icon: "home", label: "الرئيسية", home: true },
    { view: "tests", icon: "graduation-cap", label: "الاختبارات" },
    { view: "history", icon: "history", label: "السجل" },
  ];
  return `
  <nav class="bottom-nav" aria-label="التنقل الرئيسي">
    ${items
      .map(
        (it) => `<button type="button" class="bn-item${it.home ? " bn-home" : ""}" onclick="setView('${it.view}')"${state.view === it.view ? ' aria-current="page"' : ""}>
      ${it.home ? `<span class="bn-fab"><i data-lucide="${it.icon}"></i></span>` : `<i data-lucide="${it.icon}"></i>`}
      <span class="bn-label">${it.label}</span>
    </button>`,
      )
      .join("")}
  </nav>`;
}

/* ---------------- main render ---------------- */
function render() {
  const app = document.getElementById("app");
  if (!state.authChecked) {
    app.innerHTML = `<div style="height:100vh; display:flex; align-items:center; justify-content:center; color:var(--muted);">جارِ التحميل...</div>`;
    return;
  }
  if (!state.user) {
    app.innerHTML = renderAuthScreen();
    if (window.lucide) lucide.createIcons();
    return;
  }
  if (!state.loaded) {
    app.innerHTML = `<div style="height:100vh; display:flex; align-items:center; justify-content:center; color:var(--muted);">جارِ تحميل بياناتك...</div>`;
    return;
  }

  app.innerHTML = `
  <div class="app-shell" style="max-width:1180px; margin:0 auto; padding:22px 20px 60px;">

    <!-- titlebar -->
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; flex-wrap:wrap; gap:12px;">
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="display:flex; gap:6px;">
          <span style="width:11px;height:11px;border-radius:50%;background:#EE6A5F;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#F5BD4F;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#61C554;"></span>
        </div>
        <div style="width:1px; height:20px; background:var(--border);"></div>
        <div style="font-weight:800; font-size:17px;">مكتبة الدراسة</div>
      </div>
      <div class="desktop-tabs" style="display:flex; gap:6px; background:var(--surface); border:1px solid var(--border-soft); border-radius:12px; padding:4px; overflow-x:auto; max-width:100%;">
        <div class="tab-btn nowrap" data-active="${state.view === "home"}" onclick="setView('home')"><i data-lucide="layout-dashboard" class="ico-15"></i> الرئيسية</div>
        <div class="tab-btn nowrap" data-active="${state.view === "explorer"}" onclick="setView('explorer')"><i data-lucide="folder-tree" class="ico-15"></i> الملفات والمواد</div>
        <div class="tab-btn nowrap" data-active="${state.view === "due-reviews"}" onclick="setView('due-reviews')"><i data-lucide="brain" class="ico-15"></i> المراجعات المستحقة</div>
        <div class="tab-btn nowrap" data-active="${state.view === "tests"}" onclick="setView('tests')"><i data-lucide="graduation-cap" class="ico-15"></i> الاختبارات</div>
        <div class="tab-btn nowrap" data-active="${state.view === "history"}" onclick="setView('history')"><i data-lucide="history" class="ico-15"></i> السجل</div>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        <div class="mono" style="font-size:12px; color:var(--muted); background:var(--surface); border:1px solid var(--border-soft); border-radius:10px; padding:8px 12px; white-space:nowrap;">${esc(todayFormatted())}</div>
        <button onclick="setView('settings')" class="settings-btn${state.view === "home" ? "" : " settings-btn--home-only"}" title="الإعدادات" style="background:${state.view === "settings" ? "var(--accent-soft)" : "var(--surface-3)"}; border:none; border-radius:9px; width:34px; height:34px; display:flex; align-items:center; justify-content:center; color:${state.view === "settings" ? "var(--accent)" : "var(--muted)"}; cursor:pointer; flex-shrink:0;">
          <i data-lucide="settings" class="ico-15"></i>
        </button>
      </div>
    </div>

    ${
      state.view === "home"
        ? renderHome()
        : state.view === "explorer"
          ? renderExplorer()
          : state.view === "due-reviews"
            ? renderDueReviewsSection()
            : state.view === "tests"
              ? renderTestsView()
              : state.view === "settings"
                ? renderSettingsView()
                : renderHistory()
    }
  </div>

    ${state.modal ? renderModal() : ""}
    ${state.view === "explorer" && state.selectedItems.length > 0 ? renderSelectionBar() : ""}
    ${renderBottomNav()}
  `;
  if (window.lucide) lucide.createIcons();
  if (state.modal) focusModalInput();
  if (state.modal && (state.modal.type === "file" || state.modal.type === "actual-time")) scrollDurationSelection();
  initNoteToggles();
  updateToTopBtn();
}

function focusModalInput() {
  const ids = {
    subject: "subj-name-input",
    folder: "folder-name-input",
    file: "f-title",
    note: "note-editor",
    platform: "platform-name-input",
    "platform-edit": "platform-name-input",
    "category-edit": "edit-cat-name",
  };
  const id = ids[state.modal.type];
  if (!id) return;
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.focus();
    if (el.select) el.select();
    else if (el.id === "note-editor") {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, 30);
}
