/* ---------------- auth ---------------- */
function switchAuthMode(mode) {
  state.authMode = mode;
  state.authError = "";
  render();
}
function togglePasswordVisibility() {
  state.authPwVisible = !state.authPwVisible;
  const input = document.getElementById("auth-password");
  const icon = document.getElementById("auth-pw-toggle-icon");
  if (input) input.type = state.authPwVisible ? "text" : "password";
  if (icon && window.lucide) {
    icon.setAttribute("data-lucide", state.authPwVisible ? "eye-off" : "eye");
    lucide.createIcons();
  }
}
function authFieldsOnEnter(e) {
  if (e.key === "Enter") submitAuth();
}
async function submitAuth() {
  const email = (document.getElementById("auth-email") || {}).value?.trim();
  const password = (document.getElementById("auth-password") || {}).value?.trim();
  if (!email || !password) {
    state.authError = "من فضلك اكتب الإيميل والباسورد";
    render();
    return;
  }
  state.authBusy = true;
  state.authError = "";
  render();
  try {
    if (state.authMode === "signup") {
      await auth.createUserWithEmailAndPassword(email, password);
    } else {
      await auth.signInWithEmailAndPassword(email, password);
    }
  } catch (e) {
    state.authError = authErrorMessage(e);
    state.authBusy = false;
    render();
  }
}
function authErrorMessage(e) {
  const code = (e && e.code) || "";
  if (code.includes("email-already-in-use")) return "الإيميل ده مسجل قبل كده، جرب تسجل دخول بدل إنشاء حساب";
  if (code.includes("invalid-email")) return "صيغة الإيميل غلط";
  if (code.includes("weak-password")) return "الباسورد لازم يكون 6 حروف/أرقام على الأقل";
  if (code.includes("user-not-found") || code.includes("wrong-password") || code.includes("invalid-credential"))
    return "الإيميل أو الباسورد غلط";
  if (code.includes("network-request-failed")) return "مفيش اتصال بالإنترنت";
  return "حصل خطأ، حاول تاني";
}
function doLogout() {
  auth.signOut();
}
