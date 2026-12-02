/* ---------------- AUTH SCREEN ---------------- */
function renderAuthScreen() {
  const isSignup = state.authMode === "signup";
  return `
  <div style="min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px;">
    <div class="dash-card" style="width:100%; max-width:380px; padding:28px;">
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:22px;">
        <div style="width:38px; height:38px; border-radius:11px; background:var(--accent-soft); display:flex; align-items:center; justify-content:center;">
          <i data-lucide="book-open" style="width:19px;height:19px; color:var(--accent);"></i>
        </div>
        <div>
          <div style="font-weight:800; font-size:16px;">مكتبة الدراسة</div>
          <div class="t-muted-sm">${isSignup ? "إنشاء حساب جديد" : "تسجيل الدخول لحسابك"}</div>
        </div>
      </div>

      <label class="field-label">الإيميل</label>
      <input id="auth-email" type="email" autocomplete="email" inputmode="email" class="field-input" placeholder="example@email.com" style="margin-bottom:14px;" onkeydown="authFieldsOnEnter(event)">

      <label class="field-label">الباسورد</label>
      <div style="position:relative; margin-bottom:8px;">
        <input id="auth-password" type="${state.authPwVisible ? "text" : "password"}" autocomplete="${isSignup ? "new-password" : "current-password"}" class="field-input" placeholder="6 حروف/أرقام على الأقل" style="padding-left:40px;" onkeydown="authFieldsOnEnter(event)">
        <button type="button" onclick="togglePasswordVisibility()" style="position:absolute; left:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--muted); cursor:pointer; display:flex; align-items:center; padding:4px;">
          <i id="auth-pw-toggle-icon" data-lucide="${state.authPwVisible ? "eye-off" : "eye"}" style="width:16px;height:16px;"></i>
        </button>
      </div>

      ${state.authError ? `<div style="color:#F2795B; font-size:12.5px; margin-bottom:10px;">${esc(state.authError)}</div>` : ""}

      <button class="btn-primary" style="width:100%; margin-top:10px; opacity:${state.authBusy ? 0.6 : 1};" ${state.authBusy ? "disabled" : ""} onclick="submitAuth()">
        ${state.authBusy ? "جارِ التحميل..." : isSignup ? "إنشاء الحساب" : "تسجيل الدخول"}
      </button>

      <div style="text-align:center; margin-top:16px; font-size:13px; color:var(--muted);">
        ${isSignup ? "عندك حساب بالفعل؟" : "لسه معملتش حساب؟"}
        <span style="color:var(--accent); cursor:pointer; font-weight:700;" onclick="switchAuthMode('${isSignup ? "login" : "signup"}')">${isSignup ? "تسجيل الدخول" : "إنشاء حساب"}</span>
      </div>
    </div>
  </div>`;
}
