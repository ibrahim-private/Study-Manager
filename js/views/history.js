/* ---------------- HISTORY VIEW (what got done, grouped by day) ---------------- */
function dateStrToDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function dateObjToStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function historyStats() {
  const history = state.history || [];
  if (!history.length) return null;
  const dateSet = new Set(history.map((h) => h.date));
  const dates = [...dateSet].sort();
  const firstDate = dates[0];
  const today = todayStr();
  const daysSinceStart = Math.round((dateStrToDate(today) - dateStrToDate(firstDate)) / 86400000) + 1;
  const activeDays = dates.length;
  const emptyDays = Math.max(0, daysSinceStart - activeDays);
  const consistencyPct = daysSinceStart ? Math.round((activeDays / daysSinceStart) * 100) : 0;

  // longest run of back-to-back active days
  let bestStreak = 1,
    run = 1;
  for (let i = 1; i < dates.length; i++) {
    const gap = Math.round((dateStrToDate(dates[i]) - dateStrToDate(dates[i - 1])) / 86400000);
    run = gap === 1 ? run + 1 : 1;
    if (run > bestStreak) bestStreak = run;
  }
  // current run, counted backward from today (still counts if today just hasn't happened yet but yesterday did)
  let currentStreak = 0;
  let cursor = dateSet.has(today)
    ? dateStrToDate(today)
    : (() => {
        const y = dateStrToDate(today);
        y.setDate(y.getDate() - 1);
        return y;
      })();
  while (dateSet.has(dateObjToStr(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    firstDate,
    daysSinceStart,
    activeDays,
    emptyDays,
    consistencyPct,
    totalTasks: history.length,
    bestStreak,
    currentStreak,
  };
}
function renderHistoryStatsCard(stats) {
  return `
    <div class="dash-card" style="padding:20px;">
      <div style="font-weight:800; font-size:15px; margin-bottom:16px;">إحصائيات السجل</div>
      <div style="display:flex; align-items:center; gap:16px; margin-bottom:18px;">
        ${ringHTML(stats.consistencyPct, "var(--accent)", 80, 8)}
        <div>
          <div class="t-muted" style="margin-bottom:2px;">نسبة الالتزام</div>
          <div style="font-size:24px; font-weight:800;">${stats.consistencyPct}%</div>
          <div class="t-faint-sm" style="margin-top:2px;">من أول يوم عملت فيه مهمة لحد النهارده</div>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:14px; padding-top:16px; border-top:1px solid var(--border-soft);">
        <div>
          <div class="t-muted-sm">بدأت يوم</div>
          <div class="hist-jump-text" style="font-size:15px; font-weight:700; margin-top:2px;" onclick="jumpToHistoryDay('${stats.firstDate}')" title="روح لأول يوم في السجل">${esc(formatDateLabel(stats.firstDate))}</div>
        </div>
        <div>
          <div class="t-muted-sm">بقالك</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.daysSinceStart} <span style="font-size:12px; font-weight:500; color:var(--muted);">يوم</span></div>
        </div>
        <div>
          <div class="t-muted-sm">أيام فيها مهام</div>
          <div class="mono" style="font-size:19px; font-weight:600; color:var(--success);">${stats.activeDays}</div>
        </div>
        <div>
          <div class="t-muted-sm">أيام فاضية</div>
          <div class="mono" style="font-size:19px; font-weight:600; color:${stats.emptyDays ? "var(--warning)" : "var(--faint)"};">${stats.emptyDays}</div>
        </div>
        <div>
          <div class="t-muted-sm">إجمالي المهام المنجزة</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.totalTasks}</div>
        </div>
        <div>
          <div class="t-muted-sm">أطول سلسلة متواصلة</div>
          <div class="mono" style="font-size:19px; font-weight:600;">${stats.bestStreak} <span style="font-size:12px; font-weight:500; color:var(--muted);">يوم</span></div>
        </div>
      </div>
      ${
        stats.currentStreak > 1
          ? `<div class="row-8" style="margin-top:16px; padding-top:16px; border-top:1px solid var(--border-soft); color:var(--warning); font-weight:700; font-size:13px;">
              <i data-lucide="flame" class="ico-16"></i> شغال بقالك ${stats.currentStreak} يوم على التوالي — كمّل كده
            </div>`
          : ""
      }
    </div>`;
}
function renderHistory() {
  const history = state.history || [];
  if (history.length === 0) {
    return `
    <div class="dash-card" style="padding:60px 20px; text-align:center; color:var(--faint);">
      <i data-lucide="history" style="width:34px;height:34px; margin-bottom:10px;"></i>
      <div style="font-size:14px;">لسه مفيش سجل — أول ما تحدد أي ملف أو مهمة "تم" هيتسجل هنا حسب يوم إنجازه</div>
    </div>`;
  }
  const groups = {};
  history.forEach((h) => {
    (groups[h.date] = groups[h.date] || []).push(h);
  });
  const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  const stats = historyStats();
  return `
    <div style="display:flex; flex-direction:column; gap:14px;">
      ${stats ? renderHistoryStatsCard(stats) : ""}
      <div class="dash-card" style="padding:14px 18px;">
        <div class="row-between">
          <div class="row-8"><i data-lucide="calendar" class="ico-15" style="color:var(--accent);"></i><span style="font-weight:700; font-size:13.5px;">روح ليوم معين</span></div>
          <input id="hist-jump-date" type="date" class="field-input" style="width:auto; padding:7px 10px;" min="${dates[dates.length - 1]}" max="${dates[0] > todayStr() ? dates[0] : todayStr()}" onchange="jumpToHistoryDate(this.value)">
        </div>
        <div id="hist-jump-msg" class="t-faint-sm" style="margin-top:6px; min-height:14px;"></div>
      </div>
      ${dates
        .map((date) => {
          const entries = groups[date].slice().sort((a, b) => (b.time || "").localeCompare(a.time || ""));
          const dayMin = historyDaySummary(date).minutes;
          return `
        <div id="hist-day-${date}" class="dash-card hist-day" style="padding:16px 18px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
            <div style="font-weight:800; font-size:14.5px;">${esc(formatDateLabel(date))}</div>
            <div class="row-8">
              ${dayMin ? `<span class="t-faint-sm row" style="gap:3px;" title="إجمالي وقت مهام اليوم"><i data-lucide="clock" class="ico-11"></i> ${formatDurationShort(dayMin)}</span>` : ""}
              <span class="mono t-faint-sm">${entries.length} ${entries.length === 1 ? "مهمة" : "مهام"}</span>
              <button class="btn-ghost btn-xs row" onclick="copyHistoryDay('${date}')" title="انسخ إنجازات اليوم كرسالة"><i data-lucide="copy" class="ico-12"></i> <span id="hist-copy-label-${date}">نسخ الإنجازات</span></button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${entries.map(renderHistoryRow).join("")}
          </div>
        </div>`;
        })
        .join("")}
      <button id="to-top-btn" class="to-top-btn" onclick="scrollToTopSmooth()" title="لفوق"><i data-lucide="arrow-up" class="ico-16"></i></button>
    </div>
  `;
}
function formatDateLabel(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  let label = dt.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const today = todayStr();
  const yestD = new Date();
  yestD.setDate(yestD.getDate() - 1);
  const yest = `${yestD.getFullYear()}-${String(yestD.getMonth() + 1).padStart(2, "0")}-${String(yestD.getDate()).padStart(2, "0")}`;
  if (dateStr === today) return `اليوم — ${label}`;
  if (dateStr === yest) return `أمس — ${label}`;
  return label;
}
/* ---------------- history: navigation + per-day achievements message ---------------- */
function prefersReducedMotion() {
  return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function jumpToHistoryDay(date) {
  const el = document.getElementById(`hist-day-${date}`);
  if (!el) return false;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  el.classList.remove("hist-flash");
  void el.offsetWidth; // restart the highlight if it is already running
  el.classList.add("hist-flash");
  setTimeout(() => el.classList.remove("hist-flash"), 1700);
  return true;
}
// any date → that day's card, or (when the day has nothing logged) the closest day that does, saying so
function jumpToHistoryDate(value) {
  if (!value) return;
  const msg = document.getElementById("hist-jump-msg");
  const dates = [...new Set((state.history || []).map((h) => h.date))];
  if (!dates.length) return;
  let target = value;
  if (!dates.includes(value)) {
    const v = dateStrToDate(value).getTime();
    target = dates.slice().sort((a, b) => Math.abs(dateStrToDate(a) - v) - Math.abs(dateStrToDate(b) - v) || b.localeCompare(a))[0];
  }
  if (msg) msg.textContent = target === value ? "" : `مفيش إنجازات يوم ${formatDateLabel(value)} — ده أقرب يوم فيه سجل`;
  jumpToHistoryDay(target);
}
function scrollToTopSmooth() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
function updateToTopBtn() {
  const b = document.getElementById("to-top-btn");
  if (b) b.classList.toggle("show", window.scrollY > 500);
}
window.addEventListener("scroll", updateToTopBtn, { passive: true });

// one day, chronologically: each entry with the time it took (actual if recorded, else planned) and, for test files, the grade
function historyDaySummary(date) {
  const entries = (state.history || []).filter((h) => h.date === date).slice().sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  let minutes = 0, tests = 0, qTotal = 0, qCorrect = 0;
  const items = entries.map((h) => {
    const file = findFileById(h.fileId); // existing helper: returns the file itself (or null if it was deleted)
    const actual = file ? fileActualMin(file) : 0;
    const mins = file ? actual || fileDurationMin(file) : 0;
    const cat = state.categories.find((c) => c.name === (file ? file.category : h.category));
    const grade = categoryIsTest(cat) ? gradeForFile(h.fileId) : null;
    minutes += mins;
    if (grade && grade.totalQuestions) {
      tests++;
      qTotal += grade.totalQuestions;
      qCorrect += grade.correctCount;
    }
    return { h, mins, isActual: !!actual, grade: grade && grade.totalQuestions ? grade : null };
  });
  return { date, items, minutes, tests, qTotal, qCorrect };
}
function questionsText(n) {
  return arPlural(n, "سؤال", "سؤالين", "أسئلة", "سؤال");
}
function gradeText(g) {
  return `حليت ${questionsText(g.totalQuestions)} وجبت ${g.correctCount} (${gradeItemPct(g)}%)`;
}
function buildHistoryDayText(date) {
  const s = historyDaySummary(date);
  if (!s.items.length) return "";
  const label = dateStrToDate(date).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const head = [`أنجزت ${arPlural(s.items.length, "مهمة", "مهمتين", "مهام", "مهمة")}`];
  if (s.minutes) head.push(`⏱ ${formatDurationLong(s.minutes)}`);
  if (s.tests) head.push(`📝 ${gradeText({ totalQuestions: s.qTotal, correctCount: s.qCorrect })}`);
  const lines = [`✅ إنجازاتي — ${label}`, "", head.join("  •  "), ""];
  const bySubject = [];
  s.items.forEach((it) => {
    let g = bySubject.find((x) => x.name === it.h.subjectName);
    if (!g) bySubject.push((g = { name: it.h.subjectName, items: [] }));
    g.items.push(it);
  });
  bySubject.forEach((g) => {
    lines.push(`${g.name} (${g.items.length}):`);
    g.items.forEach((it) => {
      const extra = [];
      if (it.mins) extra.push(`⏱ ${formatDurationLong(it.mins)}${it.isActual ? " (فعلي)" : ""}`);
      if (it.grade) extra.push(`📝 ${gradeText(it.grade)}`);
      lines.push(`- ${it.h.title}${extra.length ? ` — ${extra.join("  •  ")}` : ""}`);
    });
    lines.push("");
  });
  if (s.minutes && s.items.some((it) => !it.mins)) lines.push("⏱ الوقت محسوب للمهام اللي ليها مدة بس");
  lines.push("كمّل كده 💪");
  return lines.join("\n");
}
async function copyHistoryDay(date) {
  const text = buildHistoryDayText(date);
  if (!text) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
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
  const label = document.getElementById(`hist-copy-label-${date}`);
  if (!label) return;
  label.textContent = ok ? "اتنسخ ✓" : "معرفتش أنسخ";
  setTimeout(() => {
    const l = document.getElementById(`hist-copy-label-${date}`);
    if (l) l.textContent = "نسخ الإنجازات";
  }, 2000);
}

function renderHistoryRow(h) {
  const catColor = getCategoryColor(h.category);
  return `
  <div class="file-row" style="display:flex; align-items:center; gap:12px; padding:10px 12px; border:1px solid var(--border-soft); border-radius:11px;">
    <div style="width:22px; height:22px; border-radius:7px; background:var(--success); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
      <i data-lucide="check" style="width:14px;height:14px; color:#06110B;"></i>
    </div>
    <div class="grow">
      <div style="font-weight:600; font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(h.title)}</div>
      <div style="display:flex; align-items:center; gap:8px; margin-top:4px; flex-wrap:wrap;">
        <span class="badge" style="background:${catColor}22; color:${catColor};">${esc(h.category)}</span>
        <span class="t-faint-sm">${esc(h.subjectName)} / ${esc(h.folderName)}</span>
        ${h.time ? `<span class="mono" style="font-size:11px; color:var(--faint);">${esc(h.time)}</span>` : ""}
      </div>
    </div>
    <button class="hover-actions" onclick="openModal({type:'history-edit', id:'${h.id}'})" title="تعديل تاريخ ووقت المهمة" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="pencil" class="ico-15"></i>
    </button>
    <button class="hover-actions" onclick="removeHistoryEntry('${h.id}')" title="حذف من السجل" style="background:none; border:none; color:var(--faint); cursor:pointer; padding:6px; flex-shrink:0;">
      <i data-lucide="x" class="ico-15"></i>
    </button>
  </div>`;
}
