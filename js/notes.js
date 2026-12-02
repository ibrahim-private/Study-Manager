/* ---------------- rich notes (formatted text + images, per file) ---------------- */
function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  return (div.textContent || div.innerText || "").trim();
}
function hasNoteContent(f) {
  if (f.noteHtml) return !!stripHtml(f.noteHtml);
  return !!(f.note && f.note.trim());
}
function sanitizeNoteHTML(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  div.querySelectorAll("script, style, iframe, object, embed").forEach((el) => el.remove());
  div.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const val = (attr.value || "").trim().toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      if ((name === "href" || name === "src") && val.startsWith("javascript:")) el.removeAttribute(attr.name);
    });
  });
  return div.innerHTML;
}
function saveNoteRich(subjectId, folderId, fileId, html) {
  const subj = getSubject(subjectId);
  const folder = getFolder(subj, folderId);
  const f = getFile(folder, fileId);
  if (!f) return;
  const clean = sanitizeNoteHTML(html);
  f.noteHtml = clean;
  f.note = stripHtml(clean);
  saveData();
}
function compressImageFile(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width,
          h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
let noteSavedRange = null;
function saveNoteSelection() {
  const sel = window.getSelection();
  const editor = document.getElementById("note-editor");
  if (sel && sel.rangeCount > 0 && editor && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
    noteSavedRange = sel.getRangeAt(0).cloneRange();
  }
}
function restoreNoteSelection() {
  const editor = document.getElementById("note-editor");
  if (!editor) return;
  editor.focus();
  const sel = window.getSelection();
  sel.removeAllRanges();
  if (noteSavedRange) {
    sel.addRange(noteSavedRange);
  } else {
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    sel.addRange(range);
  }
}
function insertImageIntoNote(dataUrl) {
  restoreNoteSelection();
  const sel = window.getSelection();
  if (sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const img = document.createElement("img");
  img.src = dataUrl;
  range.insertNode(img);
  range.setStartAfter(img);
  range.setEndAfter(img);
  sel.removeAllRanges();
  sel.addRange(range);
  noteSavedRange = range.cloneRange();
}

function noteExec(cmd) {
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand(cmd, false, null);
  updateNoteToolbarState();
}
function insertNoteText(text) {
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand("insertText", false, text);
}
function insertNoteFraction() {
  const num = prompt("البسط (الرقم اللي فوق شرطة الكسر):", "");
  if (num === null) return;
  const den = prompt("المقام (الرقم اللي تحت شرطة الكسر):", "");
  if (den === null) return;
  const n = esc(num.trim() || "a");
  const d = esc(den.trim() || "b");
  const html = `<span class="note-frac">&nbsp;<span class="note-frac-num">${n}</span><span class="note-frac-den">${d}</span>&nbsp;</span>&nbsp;`;
  const editor = document.getElementById("note-editor");
  if (editor) editor.focus();
  document.execCommand("insertHTML", false, html);
}
function toggleNoteSymbols() {
  const row = document.getElementById("note-symbols-row");
  if (!row) return;
  const open = row.getAttribute("data-open") === "true";
  row.setAttribute("data-open", open ? "false" : "true");
}
function updateNoteToolbarState() {
  const editor = document.getElementById("note-editor");
  const toolbar = document.getElementById("note-toolbar");
  if (!editor || !toolbar) return;
  const sel = window.getSelection();
  if (!sel.rangeCount || !editor.contains(sel.getRangeAt(0).commonAncestorContainer)) return;
  toolbar.querySelectorAll("[data-cmd]").forEach((btn) => {
    const cmd = btn.getAttribute("data-cmd");
    let active = false;
    try {
      active = document.queryCommandState(cmd);
    } catch (e) {}
    btn.setAttribute("data-active", active ? "true" : "false");
  });
}

function toggleNoteExpand(id) {
  const el = document.getElementById("note-display-" + id);
  const btn = document.getElementById("note-toggle-" + id);
  if (!el || !btn) return;
  const label = btn.querySelector(".note-toggle-label");
  const icon = btn.querySelector("i");
  const isCollapsed = el.classList.contains("collapsed");
  if (isCollapsed) {
    el.classList.remove("collapsed");
    label.textContent = "عرض أقل";
    icon.setAttribute("data-lucide", "chevron-up");
  } else {
    el.classList.add("collapsed");
    label.textContent = "عرض المزيد";
    icon.setAttribute("data-lucide", "chevron-down");
  }
  if (window.lucide) lucide.createIcons();
}
function initNoteToggles() {
  document.querySelectorAll(".rich-note-display.collapsed").forEach((el) => {
    const id = el.id.replace("note-display-", "");
    const btn = document.getElementById("note-toggle-" + id);
    if (!btn) return;
    btn.style.display = el.scrollHeight > el.clientHeight + 4 ? "inline-flex" : "none";
  });
}

document.addEventListener("selectionchange", updateNoteToolbarState);

async function handleNoteImageUpload(input) {
  const file = input.files && input.files[0];
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    input.value = "";
    return;
  }
  try {
    const dataUrl = await compressImageFile(file);
    insertImageIntoNote(dataUrl);
  } catch (e) {
    console.error(e);
    alert("تعذر رفع الصورة");
  }
  input.value = "";
}
function handleNotePaste(e) {
  const items = (e.clipboardData && e.clipboardData.items) || [];
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      e.preventDefault();
      const file = item.getAsFile();
      saveNoteSelection();
      compressImageFile(file)
        .then(insertImageIntoNote)
        .catch((err) => console.error(err));
      return;
    }
  }
  const html = e.clipboardData && e.clipboardData.getData("text/html");
  if (html && html.trim()) {
    e.preventDefault();
    const cleaned = cleanPastedHTML(html);
    const editor = document.getElementById("note-editor");
    if (editor) editor.focus();
    document.execCommand("insertHTML", false, cleaned || "");
    return;
  }
  // no rich HTML available (e.g. plain unicode text) — let the browser's
  // default plain-text paste happen, this already preserves things like
  // copied ⇌ ² ₂ Δ characters since they're just normal text.
}
// keeps a formula/fraction's structure (bold, sub/sup, tables, images,
// links, our own note-frac fraction spans) when pasted from elsewhere,
// while stripping fonts/colors/junk markup so notes stay consistent.
function cleanPastedHTML(html) {
  const allowedTags = new Set([
    "B",
    "STRONG",
    "I",
    "EM",
    "U",
    "SUB",
    "SUP",
    "BR",
    "P",
    "DIV",
    "UL",
    "OL",
    "LI",
    "SPAN",
    "IMG",
    "A",
    "TABLE",
    "TBODY",
    "TR",
    "TD",
  ]);
  const div = document.createElement("div");
  div.innerHTML = html;
  div.querySelectorAll("script, style, iframe, object, embed, meta, link, head, title").forEach((el) => el.remove());
  const cleanNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 1) {
        if (!allowedTags.has(child.tagName)) {
          while (child.firstChild) child.parentNode.insertBefore(child.firstChild, child);
          child.parentNode.removeChild(child);
          return;
        }
        const isFracPart =
          child.classList.contains("note-frac") ||
          child.classList.contains("note-frac-num") ||
          child.classList.contains("note-frac-den");
        [...child.attributes].forEach((attr) => {
          const name = attr.name.toLowerCase();
          if (name === "class" && isFracPart) return;
          if (child.tagName === "IMG" && name === "src" && !attr.value.trim().toLowerCase().startsWith("javascript:"))
            return;
          if (child.tagName === "A" && name === "href" && !attr.value.trim().toLowerCase().startsWith("javascript:"))
            return;
          child.removeAttribute(attr.name);
        });
        cleanNode(child);
      } else if (child.nodeType !== 3) {
        child.remove();
      }
    });
  };
  cleanNode(div);
  return div.innerHTML;
}
/* ---------------- note drafts (sessionStorage) — survive an accidental modal close,
         cleared on explicit Cancel or a real Save ---------------- */
let noteDraftTimer = null;
function noteDraftKey(subjectId, folderId, fileId) {
  const uidPart = state.user ? state.user.uid : "anon";
  return `study-note-draft-${uidPart}-${subjectId}-${folderId}-${fileId}`;
}
function scheduleNoteDraftSave(subjectId, folderId, fileId) {
  clearTimeout(noteDraftTimer);
  noteDraftTimer = setTimeout(() => {
    const el = document.getElementById("note-editor");
    if (!el) return;
    try {
      sessionStorage.setItem(noteDraftKey(subjectId, folderId, fileId), el.innerHTML);
    } catch (e) {}
  }, 500);
}
function clearNoteDraft(subjectId, folderId, fileId) {
  try {
    sessionStorage.removeItem(noteDraftKey(subjectId, folderId, fileId));
  } catch (e) {}
}
function cancelNoteEdit(subjectId, folderId, fileId) {
  clearNoteDraft(subjectId, folderId, fileId);
  closeModal();
}
function submitNote(subjectId, folderId, fileId) {
  const editor = document.getElementById("note-editor");
  const html = editor ? editor.innerHTML : "";
  saveNoteRich(subjectId, folderId, fileId, html);
  clearNoteDraft(subjectId, folderId, fileId);
  closeModal();
}
