// Main Application Logic for Rabindranath Tagore Library & Seat Management System

const App = {
  currentView: "dashboard",
  currentSeatShiftId: null,
  currentBookTab: "catalog",
  activeQRBookId: null,
  activeReminderType: "fee",
  activeReminderStudentId: null,
  activeReminderIssueId: null,
  activeReminderWaitlistId: null,
  scannerStream: null,
  scannerTimer: null,
  activeScannedBookId: null,
  initialized: false,

  async init() {
    this.applyBrandConfig();
    this.initTheme();

    if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
      const sb = CloudService.initClient();
      sb?.auth.onAuthStateChange(async (event) => {
        if (event === "PASSWORD_RECOVERY") {
          const newPw = prompt("Enter your new password (minimum 8 characters):");
          if (newPw && newPw.length >= 8) {
            const { error } = await sb.auth.updateUser({ password: newPw });
            this.showToast(error ? error.message : "Password updated! You can now sign in.", error ? "error" : "success");
          }
        }
      });

      const cloudSession = await CloudService.restoreSession();
      if (!cloudSession) {
        this.showLoginScreen();
        return;
      }
      this.showAppScreen(cloudSession);
      return;
    }

    StorageService.init();

    // Check authentication
    const session = StorageService.getAuthSession();
    if (!session) {
      this.showLoginScreen();
      return;
    }

    this.showAppScreen(session);
  },

  applyBrandConfig() {
    const cfg = (typeof window !== "undefined" && window.LMS_CONFIG) || {
      LIBRARY_NAME: "[LIBRARY NAME]",
      TAGLINE: "[TAGLINE]",
      LOGO: "[LOGO]"
    };
    document.title = `${cfg.LIBRARY_NAME} — Seat & Student Management System`;
    document.querySelectorAll(".js-library-name").forEach(el => { el.textContent = cfg.LIBRARY_NAME; });
    document.querySelectorAll(".js-library-name-upper").forEach(el => { el.textContent = String(cfg.LIBRARY_NAME).toUpperCase(); });
    document.querySelectorAll(".js-tagline").forEach(el => { el.textContent = cfg.TAGLINE; });
    document.querySelectorAll(".js-logo").forEach(el => { el.textContent = cfg.LOGO; });
  },

  initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem("rtl_theme_preference");
    } catch {}
    const theme = saved === "light" || saved === "dark" ? saved : "dark";
    this.applyTheme(theme);
  },

  applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    const labelText = isDark ? "Light" : "Dark";
    const sunSvg = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
    const moonSvg = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';

    document.querySelectorAll(".theme-toggle-label").forEach(el => {
      el.textContent = labelText;
    });
    document.querySelectorAll(".theme-icon-svg").forEach(svg => {
      svg.innerHTML = isDark ? sunSvg : moonSvg;
    });
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("rtl_theme_preference", next);
    } catch {}
    this.applyTheme(next);
  },

  showLoginScreen() {
    const loginScreen = document.getElementById("login-screen");
    const appContainer = document.getElementById("app-main-container");
    if (loginScreen) loginScreen.style.display = "flex";
    if (appContainer) appContainer.style.display = "none";

    this.setAuthMode("login");

    const demo = StorageService.getDemoCredentials();
    const demoUserEl = document.getElementById("demo-user-val");
    const demoPassEl = document.getElementById("demo-pass-val");
    if (demoUserEl) demoUserEl.textContent = demo.username;
    if (demoPassEl) demoPassEl.textContent = demo.password;

    const usernameInput = document.getElementById("login-username");
    if (usernameInput) usernameInput.focus();
    this.setMobileAuthStep("brand");
    this.initAuthQuotes();
  },

  setMobileAuthStep(step) {
    const shell = document.getElementById("auth-split-shell");
    const screen = document.getElementById("login-screen");
    if (!shell) return;
    shell.classList.toggle("mobile-show-form", step === "form");
    if (screen) screen.scrollTop = 0;
  },

  initAuthQuotes() {
    const quotes = [
      { text: "“A library is not a luxury but one of the necessities of life.”", author: "— Henry Ward Beecher" },
      { text: "“The only thing that you absolutely have to know, is the location of the library.”", author: "— Albert Einstein" },
      { text: "“I have always imagined that Paradise will be a kind of library.”", author: "— Jorge Luis Borges" },
      { text: "“Libraries store the energy that fuels the imagination.”", author: "— Sidney Sheldon" }
    ];
    let idx = Math.floor(Math.random() * quotes.length);
    const renderQuote = () => {
      const box = document.getElementById("auth-rotating-quote");
      if (box) box.innerHTML = `${quotes[idx].text}<span>${quotes[idx].author}</span>`;
    };
    renderQuote();
    if (this._quoteInterval) return;
    this._quoteInterval = setInterval(() => {
      idx = (idx + 1) % quotes.length;
      renderQuote();
    }, 6500);
  },

  selectLoginRoleCard(btn) {
    if (!btn) return;
    btn.closest(".role-cards-grid")?.querySelectorAll(".role-card-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const role = btn.getAttribute("data-role") || "Library Administrator";
    this.selectedLoginRole = role;
    const userInput = document.getElementById("login-username");
    if (userInput) {
      if (role === "Library Administrator") userInput.placeholder = "Admin email or phone";
      else if (role === "Shift Incharge") userInput.placeholder = "Shift Incharge email or phone";
      else userInput.placeholder = "Hall Staff email or phone";
    }
  },

  selectSignupRoleCard(btn) {
    if (!btn) return;
    btn.closest(".role-cards-grid")?.querySelectorAll(".role-card-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const role = btn.getAttribute("data-role") || "Library Administrator";
    const select = document.getElementById("signup-role");
    if (select) {
      select.value = role;
      this.handleSignupRoleChange();
    }
  },

  setSignupStep(step) {
    const stepNum = Number(step) || 1;
    const form = document.getElementById("signup-form");
    if (!form) return;

    if (stepNum === 2) {
      const nameVal = document.getElementById("signup-name")?.value.trim();
      if (!nameVal) {
        this.showAuthAlert("Please enter your Full Name first.");
        return;
      }
    }
    if (stepNum === 3) {
      const role = document.getElementById("signup-role")?.value;
      const emailVal = document.getElementById("signup-email")?.value.trim();
      const phoneVal = document.getElementById("signup-phone")?.value.trim();
      const codeVal = document.getElementById("signup-library-code")?.value.trim();
      if (!emailVal || !emailVal.includes("@")) {
        this.showAuthAlert("Please enter a valid Email Address.");
        return;
      }
      if (!phoneVal || phoneVal.replace(/\D/g, "").length < 8) {
        this.showAuthAlert("Please enter a valid Phone Number (with country code, e.g. +91...).");
        return;
      }
      if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
        if (!this.signupEmailVerified) {
          this.showAuthAlert("Please verify your Email Address with OTP before continuing.");
          return;
        }
      }
      if (role !== "Library Administrator" && (!codeVal || codeVal.length < 8)) {
        this.showAuthAlert("Please enter the 8-character Library Invite Code from your Administrator.");
        return;
      }
    }

    const alertBox = document.getElementById("login-alert-error");
    if (alertBox) alertBox.style.display = "none";

    form.querySelectorAll(".signup-step-pane").forEach(p => {
      p.classList.toggle("active", Number(p.getAttribute("data-signup-step")) === stepNum);
    });
    document.querySelectorAll("#signup-steps-bar .signup-step-item").forEach(item => {
      const s = Number(item.getAttribute("data-step-indicator"));
      item.classList.toggle("active", s === stepNum);
      item.classList.toggle("done", s < stepNum);
      const dot = item.querySelector(".step-dot");
      if (dot) dot.textContent = s < stepNum ? "✓" : String(s);
    });
  },

  updatePasswordStrengthMeter(pw) {
    const bar = document.getElementById("signup-pw-bar");
    const label = document.getElementById("signup-pw-label");
    if (!bar || !label) return;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;

    const pct = (score / 5) * 100;
    bar.style.width = `${pct}%`;
    if (pw.length === 0) {
      bar.style.background = "var(--border-medium)";
      label.textContent = "Use 8+ chars with upper, lower, number & symbol";
    } else if (score <= 2) {
      bar.style.background = "var(--danger)";
      label.textContent = "Weak — add uppercase, numbers & symbols";
    } else if (score <= 4) {
      bar.style.background = "var(--warning)";
      label.textContent = "Good — add a special symbol for maximum security";
    } else {
      bar.style.background = "var(--success)";
      label.textContent = "Strong password";
    }
  },

  showAuthAlert(msg, isSuccess = false) {
    const alertBox = document.getElementById("login-alert-error");
    const alertMsg = document.getElementById("login-alert-msg");
    if (alertBox && alertMsg) {
      alertMsg.textContent = msg;
      alertBox.className = isSuccess ? "login-alert success" : "login-alert";
      alertBox.style.display = "flex";
    }
    if (!isSuccess) {
      const card = document.querySelector(".login-card");
      if (card) {
        card.classList.remove("shake-error");
        void card.offsetWidth;
        card.classList.add("shake-error");
      }
    }
  },

  setAuthButtonLoading(btnId, loading) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = loading;
    btn.classList.toggle("is-loading", loading);
  },

  setAuthMode(mode) {
    this.authMode = mode;
    const tabLogin = document.getElementById("tab-auth-login");
    const tabSignup = document.getElementById("tab-auth-signup");
    const demoBox = document.getElementById("demo-account-box");
    const loginForm = document.getElementById("login-form");
    const signupForm = document.getElementById("signup-form");
    const approvalScreen = document.getElementById("signup-approval-screen");
    const alertBox = document.getElementById("login-alert-error");

    if (alertBox) alertBox.style.display = "none";
    if (approvalScreen) approvalScreen.style.display = "none";

    if (mode === "signup") {
      tabLogin?.classList.remove("active");
      tabSignup?.classList.add("active");
      if (demoBox) demoBox.style.display = "none";
      if (loginForm) loginForm.style.display = "none";
      if (signupForm) {
        signupForm.style.display = "flex";
        this.setSignupStep(1);
        this.handleSignupRoleChange();
        document.getElementById("signup-name")?.focus();
      }
    } else {
      tabSignup?.classList.remove("active");
      tabLogin?.classList.add("active");
      if (demoBox) demoBox.style.display = "flex";
      if (loginForm) loginForm.style.display = "flex";
      if (signupForm) signupForm.style.display = "none";
      document.getElementById("login-username")?.focus();
    }
  },

  showAppScreen(session) {
    const loginScreen = document.getElementById("login-screen");
    const appContainer = document.getElementById("app-main-container");
    if (loginScreen) loginScreen.style.display = "none";
    if (appContainer) appContainer.style.display = "flex";

    this.updateUserSessionUI(session);

    if (!this.initialized) {
      this.setupDateDisplay();
      this.setupNavigation();
      this.setupGlobalSearch();
      this.setupForms();
      this.setupFilters();
      this.setupImport();
      this.initialized = true;
    }

    // Reset per-account UI state when logging in / switching accounts
    this.currentSeatShiftId = null;
    this.currentView = "dashboard";
    document.querySelectorAll(".nav-item").forEach(el => {
      el.classList.toggle("active", el.dataset.view === "dashboard");
    });
    document.querySelectorAll(".view-panel").forEach(el => {
      el.classList.toggle("active", el.id === "view-dashboard");
    });
    const globalSearch = document.getElementById("global-search-input");
    if (globalSearch) globalSearch.value = "";
    [
      "students-search", "fees-search", "books-search", "attendance-search"
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    [
      "students-shift-filter", "students-fee-filter",
      "fees-status-filter", "books-category-filter",
      "books-shelf-filter", "issues-status-filter",
      "attendance-shift-filter"
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.options.length > 0) el.selectedIndex = 0;
    });

    // Default seat shift
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const allShifts = StorageService.getShifts();
    const shifts = assignedShiftIds
      ? allShifts.filter(s => assignedShiftIds.includes(s.id))
      : allShifts;
    if (shifts.length > 0) {
      this.currentSeatShiftId = shifts[0].id;
    }

    // Default attendance date to today
    const dateInput = document.getElementById("attendance-date-input");
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().split("T")[0];
    }

    const myShiftsBtn = document.getElementById("btn-change-my-shifts");
    if (myShiftsBtn) {
      myShiftsBtn.style.display = session && session.role === "Shift Incharge" ? "inline-flex" : "none";
    }

    this.refreshAll();

    if (session && session.role === "Shift Incharge" && (!assignedShiftIds || assignedShiftIds.length === 0)) {
      this.openShiftInchargePickerModal();
    }
  },

  updateUserSessionUI(session) {
    if (!session) return;
    const initial = (session.name || session.username || "A").charAt(0).toUpperCase();

    const sidebarAvatar = document.getElementById("sidebar-user-avatar");
    const sidebarName = document.getElementById("sidebar-user-name");
    const sidebarRole = document.getElementById("sidebar-user-role");
    if (sidebarAvatar) sidebarAvatar.textContent = initial;
    if (sidebarName) sidebarName.textContent = session.name || session.username;
    if (sidebarRole) sidebarRole.textContent = session.role || "Administrator";

    const headerAvatar = document.getElementById("header-user-avatar");
    const headerName = document.getElementById("header-user-name");
    if (headerAvatar) headerAvatar.textContent = initial;
    if (headerName) headerName.textContent = session.username || "admin";
  },

  fillDemoCredentials() {
    const demo = StorageService.getDemoCredentials();
    const userInput = document.getElementById("login-username");
    const passInput = document.getElementById("login-password");
    if (userInput) userInput.value = demo.username;
    if (passInput) passInput.value = demo.password;

    // Clear any previous error
    const errAlert = document.getElementById("login-alert-error");
    if (errAlert) errAlert.style.display = "none";

    this.showToast("Demo credentials filled (admin / admin123). Click Sign In!", "info");
  },

  togglePasswordVisibility(inputId = "login-password", eyeIconId = "eye-icon-pw") {
    const passInput = document.getElementById(inputId);
    const eyeIcon = document.getElementById(eyeIconId);
    if (!passInput) return;

    if (passInput.type === "password") {
      passInput.type = "text";
      if (eyeIcon) {
        eyeIcon.innerHTML = '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>';
      }
    } else {
      passInput.type = "password";
      if (eyeIcon) {
        eyeIcon.innerHTML = '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>';
      }
    }
  },

  toggleLoginPasswordVisibility() {
    this.togglePasswordVisibility("login-password", "eye-icon-pw");
  },

  setLoginMode(mode) {
    this.loginMode = mode === "otp" ? "otp" : "password";
    const isOtp = this.loginMode === "otp";
    document.getElementById("btn-login-mode-pw")?.classList.toggle("active", !isOtp);
    document.getElementById("btn-login-mode-otp")?.classList.toggle("active", isOtp);
    const pwGroup = document.getElementById("login-password-group");
    const otpGroup = document.getElementById("login-otp-group");
    const pwInput = document.getElementById("login-password");
    const otpInput = document.getElementById("login-otp-code");
    const submitLabel = document.querySelector("#btn-login-submit span");
    if (pwGroup) pwGroup.style.display = isOtp ? "none" : "block";
    if (otpGroup) otpGroup.style.display = isOtp ? "block" : "none";
    if (pwInput) pwInput.required = !isOtp;
    if (otpInput) otpInput.required = isOtp;
    if (submitLabel) submitLabel.textContent = isOtp ? "Verify OTP & Sign In" : "Sign In to System";
  },

  async sendLoginOtp() {
    const identifier = document.getElementById("login-username")?.value.trim();
    const btn = document.getElementById("btn-send-login-otp");
    if (!identifier) {
      this.showAuthAlert("Enter your registered Email or Phone number first.", false);
      return;
    }
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) {
      this.showAuthAlert("OTP login requires Supabase Cloud configuration.", false);
      return;
    }
    if (btn) btn.disabled = true;
    try {
      const res = await CloudService.sendLoginOtp(identifier);
      if (!res.success) {
        this.showAuthAlert(res.message, false);
        return;
      }
      this.showAuthAlert(res.message, true);
      this.showToast(res.message, "success");
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  resetSignupEmailVerification() {
    this.signupEmailVerified = false;
    const badge = document.getElementById("signup-email-verified-badge");
    if (badge) { badge.textContent = "Pending"; badge.classList.remove("verified"); }
  },

  resetSignupPhoneVerification() {
    this.signupPhoneVerified = false;
    const badge = document.getElementById("signup-phone-verified-badge");
    if (badge) { badge.textContent = "Pending"; badge.classList.remove("verified"); }
  },

  async sendSignupEmailOtp() {
    const email = document.getElementById("signup-email")?.value.trim();
    if (!email || !email.includes("@")) {
      this.showAuthAlert("Enter a valid Email Address first.", false);
      return;
    }
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) {
      this.showAuthAlert("Email OTP requires Supabase Cloud configuration.", false);
      return;
    }
    const res = await CloudService.sendEmailOtp(email);
    if (!res.success) { this.showAuthAlert(res.message, false); return; }
    this.showAuthAlert(res.message, true);
    this.showToast(res.message, "success");
  },

  async verifySignupEmailOtp() {
    const email = document.getElementById("signup-email")?.value.trim();
    const code = document.getElementById("signup-email-otp")?.value.trim();
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) return;
    const res = await CloudService.verifyEmailOtp(email, code);
    if (!res.success) { this.showAuthAlert(res.message, false); return; }
    this.signupEmailVerified = true;
    const badge = document.getElementById("signup-email-verified-badge");
    if (badge) { badge.textContent = "✓ Verified"; badge.classList.add("verified"); }
    this.showAuthAlert("Email verified with OTP!", true);
  },

  async sendSignupPhoneOtp() {
    const phone = document.getElementById("signup-phone")?.value.trim();
    if (!phone || phone.replace(/\D/g, "").length < 8) {
      this.showAuthAlert("Enter a valid Phone Number with country code (e.g. +919876543210).", false);
      return;
    }
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) {
      this.showAuthAlert("Phone OTP requires Supabase Cloud configuration.", false);
      return;
    }
    const res = await CloudService.sendPhoneOtp(phone);
    if (!res.success) { this.showAuthAlert(res.message, false); return; }
    this.showAuthAlert(res.message, true);
    this.showToast(res.message, "success");
  },

  async verifySignupPhoneOtp() {
    const phone = document.getElementById("signup-phone")?.value.trim();
    const code = document.getElementById("signup-phone-otp")?.value.trim();
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) return;
    const res = await CloudService.verifyPhoneOtp(phone, code);
    if (!res.success) { this.showAuthAlert(res.message, false); return; }
    this.signupPhoneVerified = true;
    const badge = document.getElementById("signup-phone-verified-badge");
    if (badge) { badge.textContent = "✓ Verified"; badge.classList.add("verified"); }
    this.showAuthAlert("Phone number verified with OTP!", true);
  },

  async handleLogin(e) {
    if (e) e.preventDefault();
    const userInput = document.getElementById("login-username");
    const passInput = document.getElementById("login-password");
    const otpInput = document.getElementById("login-otp-code");
    const errAlert = document.getElementById("login-alert-error");

    const username = userInput ? userInput.value : "";
    const password = passInput ? passInput.value : "";
    const otpCode = otpInput ? otpInput.value : "";

    this.setAuthButtonLoading("btn-login-submit", true);
    try {
      let res;
      if (this.loginMode === "otp") {
        if (typeof CloudService === "undefined" || !CloudService.isConfigured()) {
          this.showAuthAlert("OTP login requires Supabase Cloud configuration.", false);
          return;
        }
        res = await CloudService.verifyLoginOtp(username, otpCode);
      } else {
        res = (typeof CloudService !== "undefined" && CloudService.isConfigured())
          ? await CloudService.login(username, password)
          : StorageService.login(username, password);
      }

      if (!res.success) {
        this.showAuthAlert(res.message, false);
        return;
      }

      const selectedRole = this.selectedLoginRole || "Library Administrator";
      const actualRole = res.session?.role || "";
      const norm = r => r.toLowerCase().includes("admin") ? "admin" : (r.toLowerCase().includes("shift") ? "shift_incharge" : "hall_staff");
      if (norm(actualRole) !== norm(selectedRole)) {
        if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
          await CloudService.logout(false);
        } else if (typeof StorageService !== "undefined" && StorageService.logout) {
          StorageService.logout();
        }
        const label = selectedRole === "Library Administrator" ? "Administrator" : selectedRole;
        this.showAuthAlert(`This account is not registered as ${label}.`, false);
        return;
      }

      if (errAlert) errAlert.style.display = "none";
      if (passInput) passInput.value = "";

      this.showAppScreen(res.session);
      this.showToast(`Welcome back, ${res.session.name}!`, "success");
    } finally {
      this.setAuthButtonLoading("btn-login-submit", false);
    }
  },

  async openForgotPasswordPrompt() {
    const email = prompt("Enter your registered email address to receive a password reset link:");
    if (!email || !email.trim()) return;
    if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
      const res = await CloudService.forgotPassword(email);
      this.showToast(res.message, res.success ? "success" : "error");
    } else {
      this.showToast("Password reset via email requires Supabase Cloud configuration.", "info");
    }
  },

  handleSignupRoleChange() {
    const role = document.getElementById("signup-role")?.value || "Library Administrator";
    const isAdmin = StorageService.isAdminRole(role);
    const libNameGroup = document.getElementById("signup-library-name-group");
    const codeGroup = document.getElementById("signup-library-code-group");
    const codeInput = document.getElementById("signup-library-code");

    if (libNameGroup) libNameGroup.style.display = isAdmin ? "block" : "none";
    if (codeGroup) codeGroup.style.display = isAdmin ? "none" : "block";
    if (codeInput) {
      codeInput.required = !isAdmin;
      if (isAdmin) codeInput.value = "";
    }
  },

  async handleSignup(e) {
    if (e) e.preventDefault();
    const name = document.getElementById("signup-name")?.value;
    const role = document.getElementById("signup-role")?.value;
    const email = document.getElementById("signup-email")?.value;
    const phone = document.getElementById("signup-phone")?.value;
    const username = (email || "").trim().split("@")[0] || (phone || "").replace(/\D/g, "");
    const libraryName = document.getElementById("signup-library-name")?.value;
    const libraryCode = document.getElementById("signup-library-code")?.value;
    const password = document.getElementById("signup-password")?.value;
    const confirmPassword = document.getElementById("signup-confirm-password")?.value;

    const alertBox = document.getElementById("login-alert-error");

    this.setAuthButtonLoading("btn-signup-submit", true);
    try {
      const res = (typeof CloudService !== "undefined" && CloudService.isConfigured())
        ? await CloudService.register({
            fullName: name,
            email,
            phone,
            role,
            password,
            confirmPassword,
            libraryName,
            inviteCode: libraryCode
          })
        : StorageService.register({
            name,
            username,
            role,
            email,
            phone,
            libraryName,
            libraryCode,
            password,
            confirmPassword
          });

      if (!res.success) {
        this.showAuthAlert(res.message, false);
        return;
      }

      if (alertBox) alertBox.style.display = "none";

      // Reset signup inputs
      const form = document.getElementById("signup-form");
      if (form) form.reset();

      if (res.pendingApproval || res.pendingEmailConfirmation) {
        this.pendingApprovalCreds = { email, password, role };
        if (form) form.style.display = "none";
        const approvalScreen = document.getElementById("signup-approval-screen");
        const approvalTitle = approvalScreen?.querySelector("h3");
        const approvalDesc = document.getElementById("signup-approval-desc");
        const liveStatus = document.getElementById("signup-approval-live-status");
        if (liveStatus) liveStatus.textContent = "";
        if (approvalTitle) {
          approvalTitle.textContent = res.pendingEmailConfirmation && !res.pendingApproval
            ? "Confirm Your Email"
            : "Waiting for Admin Approval";
        }
        if (approvalDesc) approvalDesc.textContent = res.message;
        if (approvalScreen) {
          approvalScreen.style.display = "block";
        } else {
          this.setAuthMode("login");
          this.showAuthAlert(res.message, true);
        }
        this.showToast(res.message, "success");
        return;
      }

      // Directly login and launch dashboard
      this.showAppScreen(res.session);
      this.showToast(`Account created! Welcome to Rabindranath Tagore Library, ${res.session.name}!`, "success");
    } finally {
      this.setAuthButtonLoading("btn-signup-submit", false);
    }
  },

  async checkPendingApprovalStatus() {
    const liveStatus = document.getElementById("signup-approval-live-status");
    const creds = this.pendingApprovalCreds;
    if (!creds || !creds.email || !creds.password) {
      if (liveStatus) liveStatus.textContent = "Please use Back to Sign In to check your account status.";
      return;
    }

    this.setAuthButtonLoading("btn-refresh-approval", true);
    try {
      const res = (typeof CloudService !== "undefined" && CloudService.isConfigured())
        ? await CloudService.login(creds.email, creds.password)
        : StorageService.login(creds.email, creds.password);

      if (res.success && res.session) {
        if (liveStatus) {
          liveStatus.style.color = "var(--success)";
          liveStatus.textContent = "Approved! Opening your dashboard...";
        }
        this.pendingApprovalCreds = null;
        this.showAppScreen(res.session);
        this.showToast(`Approved! Welcome, ${res.session.name}!`, "success");
        return;
      }

      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      const msg = res.message || "Still pending administrator approval.";
      if (liveStatus) {
        liveStatus.style.color = msg.toLowerCase().includes("declined") || msg.toLowerCase().includes("rejected") ? "var(--danger)" : "var(--gold)";
        liveStatus.textContent = `${msg} (Checked at ${timeStr})`;
      }
      this.showToast(msg, "info");
    } finally {
      this.setAuthButtonLoading("btn-refresh-approval", false);
    }
  },

  enterDemoMode(role = "Library Administrator") {
    const demoSession = StorageService.enterDemoMode(role);
    const badge = document.getElementById("header-demo-badge");
    if (badge) badge.style.display = "inline-flex";
    this.showAppScreen(demoSession);
    this.showToast(`Entered ${role} Demo Mode (changes reset on refresh).`, "info");
  },

  async handleLogout() {
    if (confirm("Are you sure you want to sign out of the Library System?")) {
      if (typeof this.stopQrScanner === "function") {
        this.stopQrScanner();
      }
      document.querySelectorAll(".modal-overlay.open").forEach(m => m.classList.remove("open"));
      if (typeof window !== "undefined") window.__LMS_DEMO_MODE__ = false;
      StorageService._demoMem = {};
      const badge = document.getElementById("header-demo-badge");
      if (badge) badge.style.display = "none";
      if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
        await CloudService.logout(false);
      }
      StorageService.logout();
      this.showLoginScreen();
      this.showToast("Signed out successfully.", "info");
    }
  },

  openChangePasswordModal() {
    this.closeModals();
    document.getElementById("form-change-password-modal")?.reset();
    const errBox = document.getElementById("modal-change-pw-error");
    if (errBox) { errBox.style.display = "none"; errBox.textContent = ""; }
    document.getElementById("modal-change-password")?.classList.add("open");
    document.getElementById("modal-old-password")?.focus();
  },

  async handleChangePasswordModal(e) {
    if (e) e.preventDefault();
    const oldPw = document.getElementById("modal-old-password")?.value || "";
    const newPw = document.getElementById("modal-new-password")?.value || "";
    const confirmPw = document.getElementById("modal-confirm-password")?.value || "";
    const errBox = document.getElementById("modal-change-pw-error");
    const showErr = msg => {
      if (errBox) { errBox.textContent = msg; errBox.style.display = "flex"; }
      else this.showToast(msg, "error");
    };

    if (!oldPw) { showErr("Please enter your current / old password."); return; }
    if (newPw.length < 8) { showErr("New password must be at least 8 characters."); return; }
    if (newPw !== confirmPw) { showErr("New passwords do not match."); return; }

    const btn = document.getElementById("btn-submit-change-password");
    if (btn) btn.disabled = true;
    try {
      if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
        const res = await CloudService.changePasswordWithOld(oldPw, newPw);
        if (!res.success) { showErr(res.message); return; }
        this.closeModals();
        this.showToast(res.message || "Password updated successfully!", "success");
      } else {
        showErr("Password change requires Supabase Cloud mode.");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  async logoutAllDevices() {
    if (!confirm("Sign out from all active phones, tablets, and computers?")) return;
    if (typeof CloudService !== "undefined" && CloudService.isConfigured()) {
      await CloudService.logout(true);
    }
    StorageService.logout();
    this.showLoginScreen();
    this.showToast("Signed out from all devices.", "success");
  },

  async importLegacyDataToCloud() {
    if (typeof CloudService === "undefined" || !CloudService.isConfigured()) {
      this.showToast("Configure Supabase environment variables first to upload local data.", "error");
      return;
    }
    try {
      const res = await CloudService.importLegacyLocalStorageToCloud();
      this.refreshAll();
      this.showToast(`Imported ${res.studentsImported} students and ${res.booksImported} books to cloud!`, "success");
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  async generateCloudInvite() {
    try {
      const inv = await CloudService.generateInviteCode();
      this.renderSettings(StorageService.getSettings());
      this.showToast(`Generated 8-char invite code: ${inv.code} (valid 48h)`, "success");
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  async revokeCloudInvite(id) {
    try {
      await CloudService.revokeInviteCode(id);
      this.renderSettings(StorageService.getSettings());
      this.showToast("Invite code revoked.", "info");
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  async approveCloudStaff(profileId, status) {
    try {
      await CloudService.updateStaffApproval(profileId, status);
      this.renderSettings(StorageService.getSettings());
      this.showToast(`Staff account ${status}.`, "success");
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  setupDateDisplay() {
    const el = document.getElementById("current-date-display");
    if (el) {
      const options = { weekday: "short", month: "short", day: "numeric", year: "numeric" };
      el.textContent = new Date().toLocaleDateString("en-US", options);
    }
  },

  setupNavigation() {
    document.querySelectorAll(".nav-item").forEach(item => {
      item.addEventListener("click", e => {
        e.preventDefault();
        const view = item.getAttribute("data-view");
        this.switchView(view);
      });
    });
  },

  toggleMobileSidebar() {
    const sidebar = document.getElementById("app-sidebar");
    const backdrop = document.getElementById("mobile-sidebar-backdrop");
    if (!sidebar) return;
    const isOpen = sidebar.classList.toggle("mobile-open");
    if (backdrop) backdrop.classList.toggle("open", isOpen);
  },

  closeMobileSidebar() {
    document.getElementById("app-sidebar")?.classList.remove("mobile-open");
    document.getElementById("mobile-sidebar-backdrop")?.classList.remove("open");
  },

  toggleSidebarCollapse() {
    const sidebar = document.getElementById("app-sidebar");
    if (!sidebar) return;
    sidebar.classList.toggle("collapsed");
  },

  switchView(viewName) {
    this.closeMobileSidebar();
    this.currentView = viewName;
    document.querySelectorAll(".nav-item").forEach(item => {
      if (item.getAttribute("data-view") === viewName) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    document.querySelectorAll("#mobile-bottom-nav .mobile-bottom-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
    });

    document.querySelectorAll(".view-panel").forEach(panel => {
      panel.classList.remove("active");
    });

    const targetPanel = document.getElementById(`view-${viewName}`);
    if (targetPanel) {
      targetPanel.classList.add("active");
    }

    this.refreshAll();
  },

  setupGlobalSearch() {
    const searchInput = document.getElementById("global-search-input");
    searchInput?.addEventListener("input", e => {
      const query = e.target.value.trim().toLowerCase();
      if (!query) return;

      if (this.currentView !== "students" && this.currentView !== "fees" && this.currentView !== "attendance" && this.currentView !== "books") {
        this.switchView("students");
        const stdSearch = document.getElementById("students-search");
        if (stdSearch) {
          stdSearch.value = query;
          this.renderStudents();
        }
      } else if (this.currentView === "students") {
        const stdSearch = document.getElementById("students-search");
        if (stdSearch) {
          stdSearch.value = query;
          this.renderStudents();
        }
      } else if (this.currentView === "fees") {
        const feesSearch = document.getElementById("fees-search");
        if (feesSearch) {
          feesSearch.value = query;
          this.renderFees();
        }
      } else if (this.currentView === "attendance") {
        const attSearch = document.getElementById("attendance-search");
        if (attSearch) {
          attSearch.value = query;
          this.renderAttendance();
        }
      } else if (this.currentView === "books") {
        if (this.currentBookTab === "issues") {
          const issSearch = document.getElementById("book-issues-search");
          if (issSearch) {
            issSearch.value = query;
            this.renderBookIssues();
          }
        } else if (this.currentBookTab === "waitlist") {
          const wlSearch = document.getElementById("waitlist-search");
          if (wlSearch) {
            wlSearch.value = query;
            this.renderBookWaitlist();
          }
        } else {
          const bkSearch = document.getElementById("books-search");
          if (bkSearch) {
            bkSearch.value = query;
            this.renderBookCatalog();
          }
        }
      }
    });
  },

  setupFilters() {
    // Attendance Filters
    document.getElementById("attendance-date-input")?.addEventListener("change", () => this.renderAttendance());
    document.getElementById("attendance-shift-filter")?.addEventListener("change", () => this.renderAttendance());
    document.getElementById("attendance-search")?.addEventListener("input", () => this.renderAttendance());

    // Students Filters
    document.getElementById("students-search")?.addEventListener("input", () => this.renderStudents());
    document.getElementById("students-shift-filter")?.addEventListener("change", () => this.renderStudents());
    document.getElementById("students-fee-filter")?.addEventListener("change", () => this.renderStudents());

    // Fees Filters
    document.getElementById("fees-search")?.addEventListener("input", () => this.renderFees());
    document.getElementById("fees-status-filter")?.addEventListener("change", () => this.renderFees());

    // Books Filters
    document.getElementById("books-search")?.addEventListener("input", () => this.renderBookCatalog());
    document.getElementById("books-shelf-filter")?.addEventListener("change", () => this.renderBookCatalog());
    document.getElementById("books-category-filter")?.addEventListener("change", () => this.renderBookCatalog());
    document.getElementById("books-status-filter")?.addEventListener("change", () => this.renderBookCatalog());

    // Book Issues Filters
    document.getElementById("book-issues-search")?.addEventListener("input", () => this.renderBookIssues());
    document.getElementById("book-issues-filter")?.addEventListener("change", () => this.renderBookIssues());

    // Book Waiting List Filters
    document.getElementById("waitlist-search")?.addEventListener("input", () => this.renderBookWaitlist());
    document.getElementById("waitlist-status-filter")?.addEventListener("change", () => this.renderBookWaitlist());

    // Student Fee Status toggle in Modal
    document.getElementById("student-input-fee-status")?.addEventListener("change", e => {
      const receiptGroup = document.getElementById("student-receipt-group");
      if (receiptGroup) {
        receiptGroup.style.display = e.target.value === "Paid" ? "block" : "none";
      }
    });
  },

  setupForms() {
    // 1. Add / Edit Student Form
    document.getElementById("form-student")?.addEventListener("submit", e => {
      e.preventDefault();
      const editId = document.getElementById("student-edit-id").value;

      // Collect checked shifts
      const checkedBoxes = document.querySelectorAll("input[name='student-shifts']:checked");
      const selectedShiftIds = Array.from(checkedBoxes).map(cb => cb.value);

      if (selectedShiftIds.length === 0) {
        alert("Please select at least 1 shift for this student.");
        return;
      }

      const studentData = {
        name: document.getElementById("student-input-name").value,
        rollNo: document.getElementById("student-input-roll").value,
        phone: document.getElementById("student-input-phone").value,
        whatsapp: document.getElementById("student-input-whatsapp").value,
        parentsName: document.getElementById("student-input-parent-name").value,
        parentsPhone: document.getElementById("student-input-parent-phone").value,
        address: document.getElementById("student-input-address").value,
        email: document.getElementById("student-input-email").value,
        enrolledDate: document.getElementById("student-input-enrolled").value,
        shiftIds: selectedShiftIds,
        seatNumber: document.getElementById("student-input-seat").value,
        feeAmount: document.getElementById("student-input-fee").value,
        feeStatus: document.getElementById("student-input-fee-status").value,
        lastPaymentReceiptNo: document.getElementById("student-input-receipt").value,
        idProof: document.getElementById("student-input-idproof").value
      };

      try {
        if (editId) {
          StorageService.updateStudent(editId, studentData);
          this.showToast("Student profile updated successfully!", "success");
        } else {
          StorageService.addStudent(studentData);
          this.showToast("New student registered successfully!", "success");
        }
        this.closeModals();
        this.refreshAll();
      } catch (err) {
        if (err.message && err.message.includes("Seat already assigned")) {
          alert(err.message);
        }
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 2. Record Fee Payment Form (Manual Receipt Number)
    document.getElementById("form-fee-payment")?.addEventListener("submit", e => {
      e.preventDefault();
      const studentId = document.getElementById("fee-pay-student-id").value;
      const paymentData = {
        amount: document.getElementById("fee-pay-amount").value,
        receiptNo: document.getElementById("fee-pay-receipt").value,
        paymentMode: document.getElementById("fee-pay-mode").value,
        paymentDate: document.getElementById("fee-pay-date").value,
        nextDueDate: document.getElementById("fee-pay-next-due").value,
        notes: document.getElementById("fee-pay-notes").value
      };

      try {
        const record = StorageService.recordFeePayment(studentId, paymentData);
        this.closeModals();
        this.showToast(`Fee payment recorded with Receipt #${record.receiptNo}!`, "success");
        this.refreshAll();

        setTimeout(() => {
          this.openPrintReceiptModal(record.receiptNo);
        }, 300);
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 3. Add Shift Form
    document.getElementById("form-shift")?.addEventListener("submit", e => {
      e.preventDefault();
      const shiftData = {
        name: document.getElementById("shift-input-name").value,
        startTime: document.getElementById("shift-input-start").value,
        endTime: document.getElementById("shift-input-end").value,
        fee: document.getElementById("shift-input-fee").value,
        durationHours: document.getElementById("shift-input-duration").value
      };

      try {
        const newShift = StorageService.addShift(shiftData);
        this.closeModals();
        this.showToast(`New shift "${newShift.name}" created!`, "success");
        this.refreshAll();
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 4. Quick Entry / Check-in Time Form
    document.getElementById("form-quick-entry")?.addEventListener("submit", e => {
      e.preventDefault();
      const studentId = document.getElementById("quick-entry-student-select").value;
      const date = document.getElementById("quick-entry-date").value;
      const timeIn = document.getElementById("quick-entry-time").value;
      const timeOut = document.getElementById("quick-exit-time").value;
      const status = document.getElementById("quick-entry-status").value;

      StorageService.recordAttendance(studentId, date, status, timeIn, timeOut);
      this.closeModals();
      this.showToast(`Entry and exit timings logged!`, "success");
      this.renderAttendance();
      this.refreshAll();
    });

    // 5. Settings Form
    document.getElementById("settings-form")?.addEventListener("submit", e => {
      e.preventDefault();
      const newSettings = {
        libraryName: document.getElementById("setting-library-name").value.trim(),
        totalSeats: parseInt(document.getElementById("setting-total-seats").value, 10),
        currency: document.getElementById("setting-currency").value.trim() || "₹",
        lateFeeDays: Math.max(1, parseInt(document.getElementById("setting-late-fee-days").value, 10) || 1),
        lateFeeAmount: Math.max(0, parseFloat(document.getElementById("setting-late-fee-amount").value) || 0),
        upiId: document.getElementById("setting-upi-id").value.trim(),
        contactPhone: document.getElementById("setting-phone").value.trim(),
        address: document.getElementById("setting-address").value.trim()
      };

      StorageService.updateSettings(newSettings);
      this.showToast("Settings saved successfully!", "success");
      this.refreshAll();
    });

    // 6. Add / Edit Book Form
    document.getElementById("form-book")?.addEventListener("submit", e => {
      e.preventDefault();
      const editId = document.getElementById("book-edit-id").value;
      const bookData = {
        title: document.getElementById("book-input-title").value,
        bookCode: document.getElementById("book-input-code").value,
        author: document.getElementById("book-input-author").value,
        category: document.getElementById("book-input-category").value,
        shelfLocation: document.getElementById("book-input-shelf").value,
        totalCopies: document.getElementById("book-input-copies").value,
        isbn: document.getElementById("book-input-isbn").value,
        notes: document.getElementById("book-input-notes").value
      };

      try {
        if (editId) {
          StorageService.updateBook(editId, bookData);
          this.closeModals();
          this.showToast("Book details & shelf updated!", "success");
          this.refreshAll();
        } else {
          const savedBook = StorageService.addBook(bookData);

          // Optional immediate issue to a student
          const issueNow = document.getElementById("book-input-issue-now")?.checked;
          if (issueNow) {
            const studentId = document.getElementById("book-instant-student")?.value;
            const issueDate = document.getElementById("book-instant-date")?.value;
            const durationDays = document.getElementById("book-instant-duration")?.value;
            if (studentId) {
              StorageService.issueBook({
                bookId: savedBook.id,
                studentId,
                issueDate,
                durationDays
              });
            }
          }

          this.closeModals();
          this.showToast(`Book "${savedBook.title}" added on ${savedBook.shelfLocation} with QR Code!`, "success");
          this.refreshAll();
          setTimeout(() => this.openBookQRModal(savedBook.id), 200);
        }
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 7. Issue Book Form
    document.getElementById("form-issue-book")?.addEventListener("submit", e => {
      e.preventDefault();
      try {
        const issue = StorageService.issueBook({
          bookId: document.getElementById("issue-input-book").value,
          studentId: document.getElementById("issue-input-student").value,
          issueDate: document.getElementById("issue-input-date").value,
          durationDays: document.getElementById("issue-input-duration").value,
          dueDate: document.getElementById("issue-input-due").value,
          notes: document.getElementById("issue-input-notes").value
        });
        this.closeModals();
        this.showToast(`Issued "${issue.bookTitle}" to ${issue.studentName} (Due: ${issue.dueDate})`, "success");
        this.refreshAll();
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 8. Return Book & Late Fine Form
    document.getElementById("form-return-book")?.addEventListener("submit", e => {
      e.preventDefault();
      const issueId = document.getElementById("return-issue-id").value;
      try {
        const returned = StorageService.returnBook(issueId, {
          returnDate: document.getElementById("return-input-date").value,
          finePaid: document.getElementById("return-input-fine").value,
          fineWaived: document.getElementById("return-input-waive").checked,
          paymentMode: document.getElementById("return-input-mode").value,
          receiptNo: document.getElementById("return-input-receipt").value,
          notes: document.getElementById("return-input-notes").value
        });
        this.closeModals();
        this.showToast(`Book received! Place back on ${returned.shelfLocation}.`, "success");
        this.refreshAll();

        // Prompt if students are waiting on this book's waiting list!
        const waiting = StorageService.getBookWaitlist(returned.bookId).filter(w => w.status === "Waiting" || w.status === "Notified");
        if (waiting.length > 0) {
          const nextStudent = waiting[0];
          setTimeout(() => {
            if (confirm(`Book returned! "${nextStudent.studentName}" is #1 on the Waiting List for "${returned.bookTitle}".\n\nSend WhatsApp / SMS pickup notification now?`)) {
              this.openWaitlistReminderModal(nextStudent.id);
            }
          }, 250);
        }
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // 9. Add to Waiting List Form
    document.getElementById("form-waitlist-add")?.addEventListener("submit", e => {
      e.preventDefault();
      try {
        const entry = StorageService.addToBookWaitlist({
          bookId: document.getElementById("wl-input-book").value,
          studentId: document.getElementById("wl-input-student").value,
          requestedDurationDays: document.getElementById("wl-input-duration").value,
          notes: document.getElementById("wl-input-notes").value
        });
        this.closeModals();
        this.showToast(`Added ${entry.studentName} (#${entry.queuePosition} in Waiting List) for "${entry.bookTitle}"!`, "success");
        this.refreshAll();

        setTimeout(() => {
          if (confirm(`Added ${entry.studentName} to the Waiting List.\n\nSend WhatsApp / SMS Waiting Period notification to ${entry.studentName} now?`)) {
            this.openWaitlistReminderModal(entry.id);
          }
        }, 200);
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    });

    // Reminder modal WhatsApp
    document.getElementById("btn-send-whatsapp")?.addEventListener("click", () => {
      const student = this.getActiveReminderStudent();
      if (!student) return;

      const editedText = document.getElementById("reminder-message-text").value;
      let phone = (student.whatsapp || student.phone || "").replace(/[^0-9]/g, "");
      if (phone.length === 10) phone = "91" + phone;

      const url = `https://wa.me/${phone}?text=${encodeURIComponent(editedText)}`;
      window.open(url, "_blank");
      this._markReminderDispatched();
      this.closeModals();
      this.showToast("Opening WhatsApp...", "info");
    });

    // Reminder modal SMS
    document.getElementById("btn-send-sms")?.addEventListener("click", () => {
      const student = this.getActiveReminderStudent();
      if (!student) return;

      const editedText = document.getElementById("reminder-message-text").value;
      const phone = (student.phone || "").replace(/[^0-9+]/g, "");
      const url = `sms:${phone}?body=${encodeURIComponent(editedText)}`;
      window.open(url, "_blank");
      this._markReminderDispatched();
      this.closeModals();
    });
  },

  _markReminderDispatched() {
    if (this.activeReminderType === "book" && this.activeReminderIssueId) {
      StorageService.markIssueReminded(this.activeReminderIssueId);
      this.refreshAll();
    } else if (this.activeReminderType === "waitlist" && this.activeReminderWaitlistId) {
      StorageService.markWaitlistReminded(this.activeReminderWaitlistId);
      this.refreshAll();
    }
  },

  getActiveReminderStudent() {
    if (this.activeReminderType === "book" && this.activeReminderIssueId) {
      const issue = StorageService.getBookIssueById(this.activeReminderIssueId);
      if (issue) {
        return StorageService.getStudentById(issue.studentId) || {
          name: issue.studentName,
          phone: issue.studentPhone,
          whatsapp: issue.studentPhone
        };
      }
    }
    if (this.activeReminderType === "waitlist" && this.activeReminderWaitlistId) {
      const waitItem = StorageService.getBookWaitlist().find(w => w.id === this.activeReminderWaitlistId);
      if (waitItem) {
        return StorageService.getStudentById(waitItem.studentId) || {
          name: waitItem.studentName,
          phone: waitItem.studentPhone,
          whatsapp: waitItem.studentPhone
        };
      }
    }
    if (this.activeReminderStudentId) {
      return StorageService.getStudentById(this.activeReminderStudentId);
    }
    return null;
  },

  setupImport() {
    const fileInput = document.getElementById("import-file-input");
    fileInput?.addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = evt => {
        try {
          StorageService.importDatabaseJSON(evt.target.result);
          this.showToast("Database restored successfully!", "success");
          this.refreshAll();
        } catch (err) {
          this.showToast(err.message, "error");
        }
      };
      reader.readAsText(file);
      fileInput.value = "";
    });
  },

  refreshAll() {
    StorageService.refreshFeeOverdueStatus();
    const stats = StorageService.getDashboardStats();
    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";

    document.querySelectorAll(".currency-label").forEach(el => el.textContent = currency);
    document.getElementById("sidebar-library-name").textContent = settings.libraryName || "RABINDRANATH TAGORE LIBRARY";
    document.getElementById("library-title-welcome").textContent = settings.libraryName || "Rabindranath Tagore Library & Reading Hall";

    // Header Badges & Quick Capacity Input
    document.getElementById("badge-total-seats").textContent = settings.totalSeats;
    document.getElementById("badge-total-students").textContent = stats.totalStudents;
    document.getElementById("badge-unpaid-fees").textContent = stats.unpaidCount;
    document.getElementById("badge-attendance-today").textContent = `${stats.attendanceToday.attendanceRate}%`;
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    document.getElementById("badge-total-shifts").textContent = assignedShiftIds
      ? assignedShiftIds.length
      : StorageService.getShifts().length;

    const booksBadge = document.getElementById("badge-books-overdue");
    if (booksBadge && stats.bookStats) {
      if (stats.bookStats.overdueCount > 0) {
        booksBadge.textContent = `${stats.bookStats.overdueCount} Late`;
        booksBadge.className = "nav-badge danger";
      } else {
        booksBadge.textContent = stats.bookStats.totalTitles;
        booksBadge.className = "nav-badge";
      }
    }

    const quickSeatsInput = document.getElementById("quick-total-seats-input");
    if (quickSeatsInput) quickSeatsInput.value = settings.totalSeats;

    const rule = StorageService.getLateFeeRule();
    const quickFineAmt = document.getElementById("quick-late-fee-amount");
    const quickFineDays = document.getElementById("quick-late-fee-days");
    if (quickFineAmt) quickFineAmt.value = rule.amount;
    if (quickFineDays) quickFineDays.value = rule.days;

    this.renderDashboard(stats, settings);
    this.renderSeats();
    this.renderAttendance();
    this.renderStudents();
    this.renderFees();
    this.renderBooks(settings);
    this.renderShifts();
    this.renderSettings(settings);
  },

  // =========================================================
  // 1. DASHBOARD VIEW
  // =========================================================
  renderDashboard(stats, settings) {
    const currency = settings.currency || "₹";
    document.getElementById("kpi-total-students").textContent = stats.totalStudents;
    document.getElementById("kpi-total-seats-display").textContent = stats.totalSeats;
    document.getElementById("kpi-paid-count").textContent = stats.paidCount;
    document.getElementById("kpi-fees-collected").textContent = `${currency}${stats.totalFeesCollected.toLocaleString()}`;
    document.getElementById("kpi-unpaid-count").textContent = stats.unpaidCount;
    document.getElementById("kpi-fees-pending").textContent = `${currency}${stats.totalFeesPending.toLocaleString()}`;
    document.getElementById("kpi-attendance-pct").textContent = `${stats.attendanceToday.attendanceRate}%`;
    document.getElementById("kpi-present-count").textContent = stats.attendanceToday.present + stats.attendanceToday.late;
    document.getElementById("dashboard-pending-badge").textContent = `${stats.unpaidCount} Pending`;

    const bellBadge = document.getElementById("notifications-bell-badge");
    if (bellBadge) {
      bellBadge.textContent = stats.unpaidCount > 99 ? "99+" : String(stats.unpaidCount);
      bellBadge.style.display = stats.unpaidCount > 0 ? "inline-flex" : "none";
    }

    this.renderDashboardCharts(stats, settings);

    // Shift breakdown
    const shiftContainer = document.getElementById("dashboard-shifts-breakdown");
    if (shiftContainer) {
      shiftContainer.innerHTML = stats.shiftStats.map(sh => {
        return `
          <div style="margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; font-size: 13px; font-weight: 500; margin-bottom: 6px; gap: 4px 12px;">
              <div style="display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; min-width: 0;">
                <span style="font-weight: 600; color: var(--text-main);">${this.escapeHtml(sh.name)}</span>
                <span style="font-size: 12px; color: var(--text-muted); font-weight: 400;">(${sh.timing})</span>
              </div>
              <div style="white-space: nowrap; font-variant-numeric: tabular-nums; font-size: 12.5px; color: var(--text-muted);">
                <strong style="color: var(--text-main);">${sh.count}</strong> / ${sh.capacity} Seats (${sh.occupancy}%)
              </div>
            </div>
            <div class="shift-progress-track">
              <div class="shift-progress-fill" style="width: ${Math.min(100, sh.occupancy)}%;"></div>
            </div>
          </div>
        `;
      }).join("");
    }

    // Pending fee alerts with 1-click WhatsApp (scoped to Shift Incharge's shift(s) if applicable)
    const remindersContainer = document.getElementById("dashboard-pending-reminders");
    if (remindersContainer) {
      const assignedShiftIds = StorageService.getAssignedShiftIds();
      const unpaidStudents = StorageService.getStudents().filter(s =>
        s.status === "Active" &&
        (s.feeStatus === "Unpaid" || s.feeStatus === "Overdue") &&
        StorageService.studentInAssignedShifts(s, assignedShiftIds)
      );
      if (unpaidStudents.length === 0) {
        remindersContainer.innerHTML = `
          <div style="text-align: center; padding: 24px; color: var(--success-text); font-weight: 600;">
            🎉 All students have paid their fees! Zero pending dues.
          </div>
        `;
      } else {
        remindersContainer.innerHTML = unpaidStudents.map(std => {
          const shiftNames = StorageService.getShiftNamesForStudent(std);
          const isOverdue = std.feeStatus === "Overdue";
          return `
            <div style="background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px; padding: 12px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
              <div>
                <div style="font-weight: 700; font-size: 13.5px; color: var(--text-main);">${this.escapeHtml(std.name)}</div>
                <div style="font-size: 12px; color: var(--text-muted);">
                  Seat #${std.seatNumber || 'Open'} • ${shiftNames}
                </div>
                <div style="font-size: 11.5px; margin-top: 3px;">
                  Due: <strong style="${isOverdue ? 'color: var(--danger);' : ''}">${std.dueDate}</strong>
                  <span style="margin-left: 6px; font-weight: 700; color: ${isOverdue ? 'var(--danger)' : 'var(--warning-text)'};">${currency}${std.feeAmount}</span>
                </div>
              </div>
              <div style="display: flex; gap: 6px;">
                <button class="btn btn-whatsapp btn-sm" title="Send WhatsApp Fee Reminder" onclick="App.openReminderModal('${std.id}')">
                  Alert
                </button>
                <button class="btn btn-secondary btn-sm" title="Record Fee Payment" onclick="App.openRecordFeeModal('${std.id}')">
                  Pay
                </button>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    // Overdue Book Return Alerts & Waiting List Pickups strip on Dashboard
    const bookAlertsContainer = document.getElementById("dashboard-book-alerts");
    if (bookAlertsContainer) {
      const overdueBooks = StorageService.getBookIssues().filter(i => i.status !== "Returned" && i.isOverdue);
      const activeWaitlist = StorageService.getBookWaitlist().filter(w => w.status === "Waiting" || w.status === "Notified");

      if (overdueBooks.length === 0 && activeWaitlist.length === 0) {
        bookAlertsContainer.innerHTML = `<div style="text-align: center; padding: 14px; color: var(--success-text); font-weight: 600; font-size: 13px;">✓ All borrowed books are within duration and no pending waiting list alerts.</div>`;
      } else {
        let html = `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 12px;">`;
        overdueBooks.forEach(iss => {
          html += `
            <div style="background: var(--danger-light); border: 1px solid var(--danger); border-radius: 8px; padding: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
              <div>
                <div style="font-size: 11px; font-weight: 800; color: var(--danger); text-transform: uppercase;">⚠️ Return Duration Ended (${iss.overdueDays}d Overdue)</div>
                <div style="font-weight: 700; font-size: 13.5px; color: var(--text-main); margin-top: 2px;">${this.escapeHtml(iss.bookTitle)}</div>
                <div style="font-size: 12px; color: var(--text-muted);">${this.escapeHtml(iss.studentName)} • Fine: <strong style="color: var(--danger);">${currency}${iss.calculatedFine}</strong></div>
              </div>
              <div style="display: flex; gap: 5px; flex-shrink: 0;">
                <button class="btn btn-whatsapp btn-sm" onclick="App.openBookReminderModal('${iss.id}')" title="Send Return Book WhatsApp/SMS Reminder">WA Return</button>
                <button class="btn btn-success btn-sm" onclick="App.openReturnBookModal('${iss.id}')">Receive</button>
              </div>
            </div>
          `;
        });
        activeWaitlist.forEach(w => {
          html += `
            <div style="background: ${w.bookNowAvailable ? '#ecfdf5' : '#f0f9ff'}; border: 1px solid ${w.bookNowAvailable ? '#a7f3d0' : '#bae6fd'}; border-radius: 10px; padding: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
              <div>
                <div style="font-size: 11px; font-weight: 800; color: ${w.bookNowAvailable ? '#065f46' : '#0369a1'}; text-transform: uppercase;">
                  ${w.bookNowAvailable ? '✅ Book Available for Waiting Student' : `🕒 Waiting List #${w.queuePosition || 1}`}
                </div>
                <div style="font-weight: 700; font-size: 13.5px; color: var(--text-main); margin-top: 2px;">${this.escapeHtml(w.bookTitle)}</div>
                <div style="font-size: 12px; color: var(--text-muted);">${this.escapeHtml(w.studentName)} • ${w.bookNowAvailable ? 'Ready to issue!' : `Wait until ~${w.expectedAvailableDate || 'TBD'}`}</div>
              </div>
              <div style="display: flex; gap: 5px; flex-shrink: 0;">
                <button class="btn btn-whatsapp btn-sm" onclick="App.openWaitlistReminderModal('${w.id}')" title="Send Waiting Period WhatsApp/SMS">WA Alert</button>
                ${w.bookNowAvailable ? `<button class="btn btn-primary btn-sm" onclick="App.assignWaitlistNow('${w.id}')">Issue</button>` : ''}
              </div>
            </div>
          `;
        });
        html += `</div>`;
        bookAlertsContainer.innerHTML = html;
      }
    }
  },

  // =========================================================
  // 2. SEATS & ALLOCATION VIEW (SHIFT-WISE)
  // =========================================================
  updateTotalCapacityQuick() {
    const input = document.getElementById("quick-total-seats-input");
    const count = parseInt(input.value, 10);
    if (!count || count < 1) {
      alert("Please enter a valid seat capacity (e.g. 50, 60, 100).");
      return;
    }
    StorageService.setTotalSeats(count);
    this.showToast(`Hall capacity updated to ${count} seats!`, "success");
    this.refreshAll();
  },

  renderDashboardCharts(stats, settings) {
    if (typeof window.Chart === "undefined") return;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const textColor = isDark ? "#cbd5e1" : "#475569";
    const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(20,61,43,0.08)";
    const currency = (settings && settings.currency) || "₹";

    const feeCanvas = document.getElementById("chart-fee-collection");
    if (feeCanvas) {
      if (this._feeChart) this._feeChart.destroy();
      const collected = Number(stats.totalFeesCollected || 0);
      const pending = Number(stats.totalFeesPending || 0);
      this._feeChart = new window.Chart(feeCanvas, {
        type: "doughnut",
        data: {
          labels: [`Collected (${currency})`, `Pending (${currency})`],
          datasets: [{
            data: collected + pending > 0 ? [collected, pending] : [1, 0],
            backgroundColor: ["#143d2b", "#b88b3a"],
            borderColor: isDark ? "#121e18" : "#ffffff",
            borderWidth: 3,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "66%",
          plugins: {
            legend: { position: "bottom", labels: { color: textColor, boxWidth: 12, padding: 14 } }
          }
        }
      });
    }

    const attCanvas = document.getElementById("chart-attendance-trend");
    if (attCanvas) {
      if (this._attChart) this._attChart.destroy();
      const shiftLabels = (stats.shiftStats || []).map(s => s.name);
      const shiftOccupied = (stats.shiftStats || []).map(s => s.count);
      const shiftVacant = (stats.shiftStats || []).map(s => Math.max(0, s.capacity - s.count));
      this._attChart = new window.Chart(attCanvas, {
        type: "bar",
        data: {
          labels: shiftLabels.length ? shiftLabels : ["No Shifts"],
          datasets: [
            { label: "Occupied Seats", data: shiftOccupied.length ? shiftOccupied : [0], backgroundColor: "#143d2b", borderRadius: 6 },
            { label: "Vacant Desks", data: shiftVacant.length ? shiftVacant : [0], backgroundColor: isDark ? "rgba(201,162,77,0.35)" : "rgba(184,139,58,0.28)", borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { stacked: true, ticks: { color: textColor }, grid: { display: false } },
            y: { stacked: true, beginAtZero: true, ticks: { color: textColor, precision: 0 }, grid: { color: gridColor } }
          },
          plugins: {
            legend: { position: "bottom", labels: { color: textColor, boxWidth: 12, padding: 14 } }
          }
        }
      });
    }
  },

  renderSeats() {
    const allShifts = StorageService.getShifts();
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const shifts = assignedShiftIds
      ? allShifts.filter(s => assignedShiftIds.includes(s.id))
      : allShifts;
    const tabsContainer = document.getElementById("seat-shift-tabs");

    if (shifts.length === 0) {
      if (tabsContainer) tabsContainer.innerHTML = `<span style="font-size:13px;color:var(--text-muted);">Click "My Shifts" in the top bar to select your assigned shift(s).</span>`;
      const grid = document.getElementById("seats-grid-layout");
      if (grid) grid.innerHTML = "";
      return;
    }
    if (!this.currentSeatShiftId || !shifts.some(s => s.id === this.currentSeatShiftId)) {
      this.currentSeatShiftId = shifts[0].id;
    }

    const currentShift = shifts.find(s => s.id === this.currentSeatShiftId) || shifts[0];
    const allocations = StorageService.getSeatAllocations(currentShift.id);

    // Render Shift Selection Tabs
    if (tabsContainer) {
      tabsContainer.innerHTML = shifts.map(sh => {
        const shAlloc = StorageService.getSeatAllocations(sh.id);
        const isActive = sh.id === this.currentSeatShiftId;
        return `
          <button class="shift-tab-btn ${isActive ? 'active' : ''}" onclick="App.changeSeatShift('${sh.id}')">
            <span>${this.escapeHtml(sh.name)}</span>
            <span class="badge-count">${shAlloc.occupiedCount}/${shAlloc.totalSeats} Desks</span>
          </button>
        `;
      }).join("");
    }

    // Header info
    document.getElementById("seat-active-shift-name").textContent = `${currentShift.name} (${currentShift.startTime} - ${currentShift.endTime})`;
    document.getElementById("seat-occupied-count").textContent = allocations.occupiedCount;
    document.getElementById("seat-total-count").textContent = allocations.totalSeats;
    document.getElementById("seat-occupancy-pct").textContent = `${allocations.occupancyPercentage}%`;

    // Visual Grid of Desks 1 to totalSeats
    const grid = document.getElementById("seats-grid-layout");
    if (!grid) return;

    let html = "";
    for (let seatNum = 1; seatNum <= allocations.totalSeats; seatNum++) {
      const student = allocations.seatMap[seatNum];
      if (student) {
        // Occupied desk
        const initials = student.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
        const feeDotClass = student.feeStatus === "Paid" ? "paid" : (student.feeStatus === "Overdue" ? "overdue" : "unpaid");
        const statusCardClass = student.feeStatus === "Paid" ? "fee-paid" : (student.feeStatus === "Overdue" ? "fee-overdue" : "fee-unpaid");
        html += `
          <div class="seat-box occupied ${statusCardClass}" onclick="App.openEditStudentModal('${student.id}')" title="Seat #${seatNum}: ${this.escapeHtml(student.name)}">
            <span class="seat-fee-dot ${feeDotClass}"></span>
            <span class="seat-number-tag">DESK ${seatNum}</span>
            <div class="seat-student-avatar" style="background-color: ${student.avatarColor || '#143d2b'};">${initials}</div>
            <div class="seat-student-name">${this.escapeHtml(student.name)}</div>
            <div style="font-size: 10px; color: var(--text-muted);">${student.rollNo}</div>
            <div class="seat-hover-tooltip" role="tooltip">
              <strong>${this.escapeHtml(student.name)}</strong>
              <span>Roll: ${this.escapeHtml(student.rollNo || "N/A")}</span>
              <span>Fee: ${this.escapeHtml(student.feeStatus || "Unpaid")}</span>
            </div>
          </div>
        `;
      } else {
        // Vacant desk
        html += `
          <div class="seat-box vacant" onclick="App.quickAssignDesk('${currentShift.id}', ${seatNum})" title="Click to assign Desk #${seatNum}">
            <span class="seat-number-tag">DESK ${seatNum}</span>
            <div class="seat-status-label">VACANT</div>
            <div class="seat-action-hint">+ Assign</div>
          </div>
        `;
      }
    }
    grid.innerHTML = html;
  },

  changeSeatShift(shiftId) {
    this.currentSeatShiftId = shiftId;
    this.renderSeats();
  },

  quickAssignDesk(shiftId, seatNum) {
    this.openAddStudentModal();
    // Pre-check the shift
    const cb = document.querySelector(`input[name='student-shifts'][value='${shiftId}']`);
    if (cb) cb.checked = true;
    document.getElementById("student-input-seat").value = String(seatNum);
  },

  // =========================================================
  // 3. STUDENT ATTENDANCE VIEW (WITH ENTRY TIME)
  // =========================================================
  renderAttendance() {
    const dateInput = document.getElementById("attendance-date-input");
    const date = dateInput ? dateInput.value : new Date().toISOString().split("T")[0];

    const shiftFilter = document.getElementById("attendance-shift-filter");
    const allShifts = StorageService.getShifts();
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const shifts = assignedShiftIds
      ? allShifts.filter(sh => assignedShiftIds.includes(sh.id))
      : allShifts;

    if (shiftFilter) {
      const prevShiftVal = shiftFilter.value;
      shiftFilter.innerHTML = (assignedShiftIds && assignedShiftIds.length === 1)
        ? ""
        : `<option value="All">${assignedShiftIds ? 'All My Shifts' : 'All Shifts'}</option>`;
      shifts.forEach(sh => {
        const opt = document.createElement("option");
        opt.value = sh.id;
        opt.textContent = `${sh.name} (${sh.startTime} - ${sh.endTime})`;
        shiftFilter.appendChild(opt);
      });
      if (assignedShiftIds && assignedShiftIds.length === 1) {
        shiftFilter.value = assignedShiftIds[0];
      } else if (prevShiftVal && shifts.some(sh => sh.id === prevShiftVal)) {
        shiftFilter.value = prevShiftVal;
      } else {
        shiftFilter.value = "All";
      }
    }

    const selectedShiftId = shiftFilter ? shiftFilter.value : "All";
    const searchQuery = (document.getElementById("attendance-search")?.value || "").toLowerCase().trim();

    let students = StorageService.getStudents().filter(s =>
      s.status === "Active" && StorageService.studentInAssignedShifts(s, assignedShiftIds)
    );
    if (selectedShiftId && selectedShiftId !== "All") {
      students = students.filter(s => StorageService.studentEnrolledInShift(s, selectedShiftId));
    }
    if (searchQuery) {
      students = students.filter(s => s.name.toLowerCase().includes(searchQuery) || s.rollNo.toLowerCase().includes(searchQuery));
    }

    const attendanceRecords = StorageService.getAttendance(date);
    const attMap = {};
    attendanceRecords.forEach(r => attMap[r.studentId] = r);

    const visibleIds = new Set(students.map(s => s.id));
    const scopedAtt = assignedShiftIds
      ? attendanceRecords.filter(r => visibleIds.has(r.studentId))
      : attendanceRecords;
    const presentCount = scopedAtt.filter(r => r.status === "Present").length;
    const lateCount = scopedAtt.filter(r => r.status === "Late").length;
    const absentCount = scopedAtt.filter(r => r.status === "Absent").length;

    document.getElementById("att-summary-total").textContent = students.length;
    document.getElementById("att-summary-present").textContent = presentCount;
    document.getElementById("att-summary-late").textContent = lateCount;
    document.getElementById("att-summary-absent").textContent = absentCount;

    const tbody = document.getElementById("attendance-tbody");
    if (!tbody) return;

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 32px;">No active students found in this shift.</td></tr>`;
      return;
    }

    tbody.innerHTML = students.map(std => {
      const shiftNames = StorageService.getShiftNamesForStudent(std);
      const record = attMap[std.id];
      const status = record ? record.status : "Pending";
      const checkIn = record && record.checkInTime ? record.checkInTime : "--:--";
      const checkOut = record && record.checkOutTime ? record.checkOutTime : "--:--";
      const duration = this.calculateDuration(checkIn, checkOut);

      const feeBadge = std.feeStatus === "Paid"
        ? `<span class="badge badge-success">Paid</span>`
        : `<span class="badge badge-danger">Unpaid</span>`;

      return `
        <tr>
          <td>
            <div class="table-student-cell">
              <div class="student-avatar" style="background-color: ${std.avatarColor || '#4f46e5'};">
                ${std.name.slice(0, 2).toUpperCase()}
              </div>
              <div class="student-name-meta">
                <span class="student-name">${this.escapeHtml(std.name)}</span>
                <span class="student-sub">${std.phone}</span>
              </div>
            </div>
          </td>
          <td><code>${std.rollNo}</code></td>
          <td><span style="font-size: 12px; font-weight: 600;">${shiftNames}</span></td>
          <td><strong>Seat #${std.seatNumber || 'Open'}</strong></td>
          <td>
            <div class="attendance-status-toggle">
              <button class="status-toggle-btn ${status === 'Present' ? 'active present' : ''}" onclick="App.markStudentAttendance('${std.id}', '${date}', 'Present')">Present</button>
              <button class="status-toggle-btn ${status === 'Late' ? 'active late' : ''}" onclick="App.markStudentAttendance('${std.id}', '${date}', 'Late')">Late</button>
              <button class="status-toggle-btn ${status === 'Absent' ? 'active absent' : ''}" onclick="App.markStudentAttendance('${std.id}', '${date}', 'Absent')">Absent</button>
            </div>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 4px;">
              <input type="text" value="${checkIn}" style="width: 82px; padding: 4px 6px; border: 1px solid var(--border-light); border-radius: 4px; font-size: 11.5px; font-family: var(--font-mono); text-align: center;" onchange="App.updateCheckInTime('${std.id}', '${date}', this.value)" placeholder="HH:MM AM">
              <button class="btn btn-secondary btn-sm" style="padding: 3px 6px; font-size: 11px;" title="Set to Current Time" onclick="App.setEntryTimeNow('${std.id}', '${date}')">⏱️ In</button>
            </div>
          </td>
          <td>
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <div style="display: flex; align-items: center; gap: 4px;">
                <input type="text" value="${checkOut}" style="width: 82px; padding: 4px 6px; border: 1px solid var(--border-light); border-radius: 4px; font-size: 11.5px; font-family: var(--font-mono); text-align: center;" onchange="App.updateExitTime('${std.id}', '${date}', this.value)" placeholder="HH:MM PM">
                <button class="btn btn-secondary btn-sm" style="padding: 3px 6px; font-size: 11px; color: #dc2626;" title="Set Exit Time Now" onclick="App.setExitTimeNow('${std.id}', '${date}')">🚪 Out</button>
              </div>
              ${duration ? `<span style="font-size: 10.5px; color: #059669; font-weight: 700;">⏱️ ${duration} in hall</span>` : ''}
            </div>
          </td>
          <td>${feeBadge}</td>
        </tr>
      `;
    }).join("");
  },

  calculateDuration(inStr, outStr) {
    if (!inStr || !outStr || inStr === "--:--" || outStr === "--:--") return "";
    try {
      const parseTime = str => {
        const parts = str.trim().split(" ");
        const hm = parts[0].split(":");
        let h = parseInt(hm[0], 10);
        const m = parseInt(hm[1], 10) || 0;
        if (parts[1] && parts[1].toUpperCase() === "PM" && h < 12) h += 12;
        if (parts[1] && parts[1].toUpperCase() === "AM" && h === 12) h = 0;
        return h * 60 + m;
      };
      const diff = parseTime(outStr) - parseTime(inStr);
      if (diff > 0) {
        const hrs = Math.floor(diff / 60);
        const mins = diff % 60;
        return `${hrs}h ${mins}m`;
      }
    } catch {}
    return "";
  },

  setEntryTimeNow(studentId, date) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    StorageService.recordAttendance(studentId, date, "Present", nowTime);
    this.renderAttendance();
    this.refreshAll();
    this.showToast(`Logged entry time ${nowTime}`, "success");
  },

  setExitTimeNow(studentId, date) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    StorageService.recordExitTime(studentId, date, nowTime);
    this.renderAttendance();
    this.refreshAll();
    this.showToast(`Logged exit time ${nowTime}`, "info");
  },

  updateExitTime(studentId, date, timeStr) {
    StorageService.recordExitTime(studentId, date, timeStr);
    this.renderAttendance();
    this.refreshAll();
    this.showToast("Exit time updated.", "info");
  },

  setQuickExitNow() {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    document.getElementById("quick-exit-time").value = nowTime;
  },

  markStudentAttendance(studentId, date, status) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    const time = status === "Present" || status === "Late" ? nowTime : "--:--";
    StorageService.recordAttendance(studentId, date, status, time);
    this.renderAttendance();
    this.refreshAll();
  },

  updateCheckInTime(studentId, date, timeStr) {
    StorageService.recordAttendance(studentId, date, "Present", timeStr);
    this.showToast("Check-in entry time updated.", "info");
  },

  markAllPresent() {
    const dateInput = document.getElementById("attendance-date-input");
    const date = dateInput ? dateInput.value : new Date().toISOString().split("T")[0];
    const shiftFilter = document.getElementById("attendance-shift-filter");
    const shiftId = shiftFilter ? shiftFilter.value : "All";

    StorageService.markAllPresent(date, shiftId);
    this.showToast(`All students marked present with entry times!`, "success");
    this.renderAttendance();
    this.refreshAll();
  },

  openRecordEntryModal() {
    const students = StorageService.getStudents().filter(s => s.status === "Active");
    const select = document.getElementById("quick-entry-student-select");
    select.innerHTML = students.map(s => `<option value="${s.id}">${s.name} (${s.rollNo}) - Seat #${s.seatNumber || 'Open'}</option>`).join("");

    document.getElementById("quick-entry-date").value = new Date().toISOString().split("T")[0];
    this.setQuickEntryNow();

    document.getElementById("modal-quick-entry")?.classList.add("open");
  },

  setQuickEntryNow() {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    document.getElementById("quick-entry-time").value = nowTime;
  },

  // =========================================================
  // 4. ALL STUDENTS DIRECTORY VIEW
  // =========================================================
  renderStudents() {
    const allShifts = StorageService.getShifts();
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const shifts = assignedShiftIds
      ? allShifts.filter(sh => assignedShiftIds.includes(sh.id))
      : allShifts;
    const shiftFilter = document.getElementById("students-shift-filter");

    if (shiftFilter) {
      const prevShiftVal = shiftFilter.value;
      shiftFilter.innerHTML = (assignedShiftIds && assignedShiftIds.length === 1)
        ? ""
        : `<option value="All">${assignedShiftIds ? 'All My Shifts' : 'All Shifts'}</option>`;
      shifts.forEach(sh => {
        const opt = document.createElement("option");
        opt.value = sh.id;
        opt.textContent = sh.name;
        shiftFilter.appendChild(opt);
      });
      if (assignedShiftIds && assignedShiftIds.length === 1) {
        shiftFilter.value = assignedShiftIds[0];
      } else if (prevShiftVal && shifts.some(sh => sh.id === prevShiftVal)) {
        shiftFilter.value = prevShiftVal;
      } else {
        shiftFilter.value = "All";
      }
    }

    const searchQuery = (document.getElementById("students-search")?.value || "").toLowerCase().trim();
    const selectedShiftId = shiftFilter ? shiftFilter.value : "All";
    const selectedFee = document.getElementById("students-fee-filter")?.value || "All";

    let students = StorageService.getStudents().filter(s =>
      StorageService.studentInAssignedShifts(s, assignedShiftIds)
    );

    const filtered = students.filter(s => {
      const matchSearch = !searchQuery ||
        s.name.toLowerCase().includes(searchQuery) ||
        s.rollNo.toLowerCase().includes(searchQuery) ||
        s.phone.toLowerCase().includes(searchQuery) ||
        (s.address && s.address.toLowerCase().includes(searchQuery)) ||
        (s.parentsName && s.parentsName.toLowerCase().includes(searchQuery)) ||
        (s.seatNumber && String(s.seatNumber).toLowerCase().includes(searchQuery));

      const matchShift = selectedShiftId === "All" || StorageService.studentEnrolledInShift(s, selectedShiftId);
      const matchFee = selectedFee === "All" || s.feeStatus === selectedFee;

      return matchSearch && matchShift && matchFee;
    });

    const tbody = document.getElementById("students-tbody");
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="padding: 40px 20px;">
            <div class="empty-state-box">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <line x1="19" x2="19" y1="8" y2="14"/>
                <line x1="16" x2="22" y1="11" y2="11"/>
              </svg>
              <h4>No students found</h4>
              <p>Enroll a student or adjust your active search &amp; shift filters.</p>
              <button type="button" class="btn btn-primary btn-sm" onclick="App.openAddStudentModal()">+ Add First Student</button>
            </div>
          </td>
        </tr>`;
      return;
    }

    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";

    tbody.innerHTML = filtered.map(s => {
      const shiftTags = (s.shiftIds || []).map(id => {
        const sh = shifts.find(shf => shf.id === id);
        return `<span class="shift-tag-badge">${sh ? sh.name : id}</span>`;
      }).join("");

      const isPaid = s.feeStatus === "Paid";
      const isOverdue = s.feeStatus === "Overdue";

      const feeBadge = isPaid
        ? `<span class="badge badge-success">Paid</span>`
        : (isOverdue ? `<span class="badge badge-danger">Overdue</span>` : `<span class="badge badge-warning">Unpaid</span>`);

      return `
        <tr>
          <td>
            <div class="table-student-cell">
              <div class="student-avatar" style="background-color: ${s.avatarColor || '#4f46e5'};">
                ${s.name.slice(0, 2).toUpperCase()}
              </div>
              <div class="student-name-meta">
                <span class="student-name">${this.escapeHtml(s.name)}</span>
                <span class="student-sub">${s.email || 'No email'}</span>
              </div>
            </div>
          </td>
          <td><code>${s.rollNo}</code></td>
          <td>${shiftTags || '<span style="color:var(--text-muted);">None</span>'}</td>
          <td>
            <strong style="color: var(--primary); font-size: 13.5px;">${s.seatNumber ? `Seat #${s.seatNumber}` : 'Open Seating'}</strong>
          </td>
          <td>
            <div><strong>Student:</strong> ${s.phone}</div>
            <div style="font-size: 11.5px; color: var(--text-muted);">
              <strong>Parent:</strong> ${this.escapeHtml(s.parentsName || 'N/A')} (${s.parentsPhone || 'N/A'})
            </div>
          </td>
          <td style="max-width: 180px; font-size: 12px; color: var(--text-muted);">${this.escapeHtml(s.address || 'N/A')}</td>
          <td><span style="font-size: 12px; font-weight: 600;">${s.enrolledDate || s.admissionDate || 'N/A'}</span></td>
          <td>
            ${feeBadge}
            <div style="font-size: 11.5px; margin-top: 3px; font-weight: 600;">${currency}${s.feeAmount}/mo</div>
          </td>
          <td>
            <div style="display: flex; gap: 5px;">
              <button class="btn btn-secondary btn-icon btn-sm" title="Edit Student Details" onclick="App.openEditStudentModal('${s.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
              ${!isPaid ? `
                <button class="btn btn-whatsapp btn-icon btn-sm" title="WhatsApp Reminder" onclick="App.openReminderModal('${s.id}')">
                  WA
                </button>
              ` : `
                <button class="btn btn-secondary btn-icon btn-sm" title="View Receipt" onclick="App.openPrintReceiptModal('${s.lastPaymentReceiptNo}')">
                  📄
                </button>
              `}
              <button class="btn btn-secondary btn-icon btn-sm" title="Delete Student" onclick="App.deleteStudent('${s.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--danger);"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  // =========================================================
  // 5. FEE STATUS & RECEIPTS VIEW
  // =========================================================
  renderFees() {
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const students = StorageService.getStudents().filter(s =>
      s.status === "Active" &&
      StorageService.studentInAssignedShifts(s, assignedShiftIds)
    );
    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";

    const paidStudents = students.filter(s => s.feeStatus === "Paid");
    const unpaidStudents = students.filter(s => s.feeStatus === "Unpaid" || s.feeStatus === "Overdue");
    const totalPending = unpaidStudents.reduce((sum, s) => sum + (s.feeAmount || 0), 0);

    document.getElementById("fee-kpi-paid-students").textContent = paidStudents.length;
    document.getElementById("fee-kpi-unpaid-students").textContent = unpaidStudents.length;
    document.getElementById("fee-kpi-pending-amount").textContent = `${currency}${totalPending.toLocaleString()}`;

    const searchQuery = (document.getElementById("fees-search")?.value || "").toLowerCase().trim();
    const statusFilter = document.getElementById("fees-status-filter")?.value || "All";

    const filtered = students.filter(s => {
      const matchSearch = !searchQuery ||
        s.name.toLowerCase().includes(searchQuery) ||
        s.rollNo.toLowerCase().includes(searchQuery) ||
        (s.lastPaymentReceiptNo && s.lastPaymentReceiptNo.toLowerCase().includes(searchQuery));

      let matchStatus = true;
      if (statusFilter === "Paid") matchStatus = s.feeStatus === "Paid";
      if (statusFilter === "Unpaid") matchStatus = s.feeStatus === "Unpaid" || s.feeStatus === "Overdue";

      return matchSearch && matchStatus;
    });

    const tbody = document.getElementById("fees-tbody");
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 32px;">No student records found matching filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(s => {
      const shiftNames = StorageService.getShiftNamesForStudent(s);
      const isPaid = s.feeStatus === "Paid";
      const isOverdue = s.feeStatus === "Overdue";

      const feeBadge = isPaid
        ? `<span class="badge badge-success">Paid</span>`
        : (isOverdue ? `<span class="badge badge-danger">Overdue</span>` : `<span class="badge badge-warning">Unpaid</span>`);

      const receiptPill = s.lastPaymentReceiptNo
        ? `<button class="receipt-tag" title="Click to view/print receipt" onclick="App.openPrintReceiptModal('${s.lastPaymentReceiptNo}')">📄 ${s.lastPaymentReceiptNo}</button>`
        : `<span style="color: var(--text-soft); font-size: 12px;">No Receipt</span>`;

      return `
        <tr>
          <td>
            <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(s.name)}</div>
            <div style="font-size: 12px; color: var(--text-muted);">${s.rollNo} • ${s.phone}</div>
          </td>
          <td>
            <strong>${shiftNames}</strong>
            <div style="font-size: 12px; color: var(--text-muted);">${s.seatNumber ? `Seat #${s.seatNumber}` : 'Open Seating'}</div>
          </td>
          <td>
            <strong style="font-size: 14px;">${currency}${s.feeAmount}</strong>
          </td>
          <td>
            <span style="${isOverdue ? 'color: var(--danger); font-weight: 700;' : ''}">${s.dueDate}</span>
          </td>
          <td>${feeBadge}</td>
          <td>${receiptPill}</td>
          <td>
            <div style="display: flex; gap: 6px;">
              ${!isPaid ? `
                <button class="btn btn-primary btn-sm" onclick="App.openRecordFeeModal('${s.id}')">
                  Record Fee
                </button>
                <button class="btn btn-whatsapp btn-sm" title="Send WhatsApp Reminder" onclick="App.openReminderModal('${s.id}')">
                  WhatsApp
                </button>
              ` : `
                <button class="btn btn-secondary btn-sm" onclick="App.openPrintReceiptModal('${s.lastPaymentReceiptNo}')">
                  Print Slip
                </button>
                <button class="btn btn-secondary btn-sm" title="Reset to Unpaid" onclick="App.markStudentUnpaid('${s.id}')">
                  Reset
                </button>
              `}
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  markStudentUnpaid(studentId) {
    if (confirm("Reset this student's fee status to Unpaid?")) {
      StorageService.markFeeUnpaid(studentId);
      this.showToast("Student status reset to Unpaid.", "info");
      this.refreshAll();
    }
  },

  // =========================================================
  // 6. SHIFTS MANAGEMENT VIEW
  // =========================================================
  renderShifts() {
    const allShifts = StorageService.getShifts();
    const assignedShiftIds = StorageService.getAssignedShiftIds();
    const shifts = assignedShiftIds
      ? allShifts.filter(sh => assignedShiftIds.includes(sh.id))
      : allShifts;
    const students = StorageService.getStudents().filter(s => s.status === "Active");
    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";

    const tbody = document.getElementById("shifts-table");
    if (!tbody) return;

    tbody.innerHTML = shifts.map(sh => {
      const enrolled = students.filter(s => StorageService.studentEnrolledInShift(s, sh.id)).length;
      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: ${sh.color};"></span>
              <strong style="font-size: 14px;">${this.escapeHtml(sh.name)}</strong>
            </div>
          </td>
          <td><strong>${sh.startTime} - ${sh.endTime}</strong></td>
          <td>${sh.durationHours || 6} Hours</td>
          <td><strong style="color: var(--primary); font-size: 14.5px;">${currency}${sh.fee}</strong> / month</td>
          <td>
            <strong>${enrolled}</strong> students enrolled
          </td>
          <td>
            <button class="btn btn-outline-danger btn-sm" onclick="App.deleteShift('${sh.id}')">
              Remove Shift
            </button>
          </td>
        </tr>
      `;
    }).join("");
  },

  deleteShift(shiftId) {
    const shift = StorageService.getShiftById(shiftId);
    if (!shift) return;

    if (confirm(`Are you sure you want to remove the shift "${shift.name}"?`)) {
      try {
        StorageService.deleteShift(shiftId);
        this.showToast(`Shift "${shift.name}" deleted.`, "info");
        this.refreshAll();
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    }
  },

  // =========================================================
  // 7. BOOKS, SHELVES, QR CODES & LATE FINES VIEW
  // =========================================================
  switchBookTab(tabName) {
    this.currentBookTab = tabName;
    document.querySelectorAll("#books-subtabs .shift-tab-btn").forEach(btn => {
      if (btn.getAttribute("data-book-tab") === tabName) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    document.querySelectorAll(".book-tab-panel").forEach(panel => {
      panel.style.display = "none";
    });
    const activePanel = document.getElementById(`book-tab-panel-${tabName}`);
    if (activePanel) activePanel.style.display = "block";

    this.renderBooks();
  },

  saveLateFeeRuleQuick() {
    const amount = document.getElementById("quick-late-fee-amount")?.value;
    const days = document.getElementById("quick-late-fee-days")?.value;
    try {
      StorageService.setLateFeeRule(days, amount);
      const rule = StorageService.getLateFeeRule();
      this.showToast(`Late fine rule updated: ${rule.currency}${rule.amount} per ${rule.days} day(s) overdue!`, "success");
      this.refreshAll();
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  renderBooks(settingsObj = null) {
    const settings = settingsObj || StorageService.getSettings();
    const currency = settings.currency || "₹";
    const stats = StorageService.getBookStats();
    const rule = StorageService.getLateFeeRule();

    // Update KPI Cards
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt("books-kpi-titles", stats.totalTitles);
    setTxt("books-kpi-copies", stats.totalCopies);
    setTxt("books-kpi-shelves", stats.shelvesCount);
    setTxt("books-kpi-issued", stats.issuedCount);
    setTxt("books-kpi-available", stats.availableCount);
    setTxt("books-kpi-overdue", stats.overdueCount);
    setTxt("books-kpi-pending-fines", `${currency}${stats.pendingLateFines.toLocaleString()}`);
    setTxt("books-kpi-collected-fines", `${currency}${stats.collectedLateFines.toLocaleString()}`);

    setTxt("book-tab-badge-catalog", stats.totalTitles);
    const issBadge = document.getElementById("book-tab-badge-issues");
    if (issBadge) {
      issBadge.textContent = stats.overdueCount > 0 ? `${stats.issuedCount} (${stats.overdueCount} Late)` : stats.issuedCount;
    }
    setTxt("book-tab-badge-waitlist", stats.waitlistCount || 0);
    setTxt("book-tab-badge-shelves", stats.shelvesCount);

    setTxt(
      "book-fine-policy-text",
      `${currency}${rule.amount} charged for every ${rule.days} day(s) after duration ends and book is not received.`
    );

    // Populate dynamic shelf & category filters (preserving selection)
    const books = StorageService.getBooks();
    const shelfFilter = document.getElementById("books-shelf-filter");
    if (shelfFilter) {
      const prev = shelfFilter.value || "All";
      const shelves = StorageService.getUniqueShelves();
      shelfFilter.innerHTML = `<option value="All">All Shelves / Racks</option>` +
        shelves.map(sh => `<option value="${this.escapeHtml(sh)}">${this.escapeHtml(sh)}</option>`).join("");
      shelfFilter.value = shelves.includes(prev) ? prev : "All";
    }

    const catFilter = document.getElementById("books-category-filter");
    if (catFilter) {
      const prev = catFilter.value || "All";
      const cats = Array.from(new Set(books.map(b => b.category).filter(Boolean))).sort();
      catFilter.innerHTML = `<option value="All">All Categories</option>` +
        cats.map(c => `<option value="${this.escapeHtml(c)}">${this.escapeHtml(c)}</option>`).join("");
      catFilter.value = cats.includes(prev) ? prev : "All";
    }

    this.renderBookCatalog();
    this.renderBookIssues();
    this.renderBookWaitlist();
    this.renderBookShelves();
  },

  renderBookCatalog() {
    const tbody = document.getElementById("books-tbody");
    if (!tbody) return;

    const books = StorageService.getBooks();
    const searchQuery = (document.getElementById("books-search")?.value || "").toLowerCase().trim();
    const selectedShelf = document.getElementById("books-shelf-filter")?.value || "All";
    const selectedCat = document.getElementById("books-category-filter")?.value || "All";
    const selectedAvail = document.getElementById("books-status-filter")?.value || "All";

    const filtered = books.filter(b => {
      const matchSearch = !searchQuery ||
        b.title.toLowerCase().includes(searchQuery) ||
        b.author.toLowerCase().includes(searchQuery) ||
        b.bookCode.toLowerCase().includes(searchQuery) ||
        (b.isbn && b.isbn.toLowerCase().includes(searchQuery)) ||
        b.shelfLocation.toLowerCase().includes(searchQuery);
      const matchShelf = selectedShelf === "All" || b.shelfLocation === selectedShelf;
      const matchCat = selectedCat === "All" || b.category === selectedCat;
      const matchAvail = selectedAvail === "All" ||
        (selectedAvail === "Available" && b.availableCopies > 0) ||
        (selectedAvail === "IssuedOut" && b.availableCopies === 0);
      return matchSearch && matchShelf && matchCat && matchAvail;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 32px;">No books match the current filter. Click "+ Add Book & QR" to add one!</td></tr>`;
      return;
    }

    const todayStr = new Date().toISOString().split("T")[0];

    tbody.innerHTML = filtered.map(b => {
      const qrSvg = typeof QRCodeLib !== "undefined"
        ? QRCodeLib.toSVG(b.qrPayload, { pixelSize: 58, quiet: 2 })
        : "<span style='font-size:10px;'>QR</span>";

      const availBadge = b.availableCopies > 0
        ? `<span class="badge badge-success">${b.availableCopies} / ${b.totalCopies} Available</span>`
        : `<span class="badge badge-danger">0 / ${b.totalCopies} All Issued</span>`;

      let borrowersHtml = `<span style="font-size: 12px; color: var(--text-soft);">On shelf (not issued)</span>`;
      if (b.activeIssues && b.activeIssues.length > 0) {
        borrowersHtml = b.activeIssues.map(iss => {
          const isLate = iss.dueDate && todayStr > iss.dueDate;
          const fineInfo = StorageService.calculateBookLateFine(iss.dueDate);
          return `
            <div style="font-size: 12px; margin-bottom: 4px; padding: 5px 8px; border-radius: 6px; background: ${isLate ? 'var(--danger-light)' : 'var(--bg-main)'}; border: 1px solid ${isLate ? 'var(--danger)' : 'var(--border-light)'}; color: var(--text-main);">
              <strong>${this.escapeHtml(iss.studentName)}</strong> (${iss.durationDays}d)
              <div style="font-size: 11px; color: ${isLate ? 'var(--danger-text)' : 'var(--text-muted)'}; font-weight: ${isLate ? '700' : '500'};">
                Due: ${iss.dueDate} ${isLate ? `• LATE ${fineInfo.overdueDays}d (${fineInfo.currency}${fineInfo.fine})` : ''}
              </div>
            </div>
          `;
        }).join("");
      }

      const waitingForBook = StorageService.getBookWaitlist(b.id).filter(w => w.status === "Waiting" || w.status === "Notified");
      const waitlistPill = waitingForBook.length > 0
        ? `<div style="margin-top: 4px;"><span class="badge badge-info" style="font-size: 10.5px; cursor: pointer;" onclick="App.switchBookTab('waitlist')">🕒 ${waitingForBook.length} in Waiting List</span></div>`
        : "";

      return `
        <tr>
          <td>
            <button type="button" class="mini-qr-btn" onclick="App.openBookQRModal('${b.id}')" title="Click to enlarge, download PNG or print QR code">
              ${qrSvg}
            </button>
          </td>
          <td>
            <div style="font-weight: 700; font-size: 14px; color: var(--text-main);">${this.escapeHtml(b.title)}</div>
            <div style="font-size: 12px; color: var(--text-muted);">by ${this.escapeHtml(b.author)} • <span class="badge badge-primary" style="padding: 1px 7px; font-size: 10.5px;">${this.escapeHtml(b.category)}</span></div>
            <div style="font-size: 11px; color: var(--text-soft); margin-top: 3px; font-family: var(--font-mono);">
              Code: <strong>${this.escapeHtml(b.bookCode)}</strong>${b.isbn ? ` • ISBN: ${this.escapeHtml(b.isbn)}` : ''}
            </div>
          </td>
          <td>
            <span class="shelf-badge">🗄️ ${this.escapeHtml(b.shelfLocation)}</span>
          </td>
          <td>
            ${availBadge}
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">${b.issuedCount} currently issued</div>
            ${waitlistPill}
          </td>
          <td style="min-width: 185px;">${borrowersHtml}</td>
          <td>
            <div style="display: flex; gap: 5px; flex-wrap: wrap;">
              ${b.availableCopies > 0 ? `
                <button class="btn btn-primary btn-sm" onclick="App.openIssueBookModal('${b.id}')" title="Issue this book to a student">
                  Issue
                </button>
              ` : `
                <button class="btn btn-secondary btn-sm" style="color: var(--info-text); border-color: var(--border-light); background: var(--info-light);" onclick="App.openWaitlistAddModal('${b.id}')" title="All copies assigned — add student to waiting list">
                  + Waitlist
                </button>
              `}
              <button class="btn btn-secondary btn-sm" onclick="App.openBookQRModal('${b.id}')" title="View & Print QR Code">
                QR
              </button>
              <button class="btn btn-secondary btn-icon btn-sm" onclick="App.openEditBookModal('${b.id}')" title="Edit Book & Shelf">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
              <button class="btn btn-secondary btn-icon btn-sm" onclick="App.deleteBook('${b.id}')" title="Delete Book">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--danger);"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  renderBookIssues() {
    const tbody = document.getElementById("book-issues-tbody");
    if (!tbody) return;

    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";
    const rule = StorageService.getLateFeeRule();
    const issues = StorageService.getBookIssues();

    const searchQuery = (document.getElementById("book-issues-search")?.value || "").toLowerCase().trim();
    const filterStatus = document.getElementById("book-issues-filter")?.value || "Active";

    const filtered = issues.filter(i => {
      const matchSearch = !searchQuery ||
        i.bookTitle.toLowerCase().includes(searchQuery) ||
        i.bookCode.toLowerCase().includes(searchQuery) ||
        i.shelfLocation.toLowerCase().includes(searchQuery) ||
        i.studentName.toLowerCase().includes(searchQuery) ||
        i.studentRollNo.toLowerCase().includes(searchQuery);

      let matchStatus = true;
      if (filterStatus === "Active") matchStatus = i.status !== "Returned";
      if (filterStatus === "Overdue") matchStatus = i.status !== "Returned" && i.isOverdue;
      if (filterStatus === "Returned") matchStatus = i.status === "Returned";
      return matchSearch && matchStatus;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 32px;">No book circulation records match this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(i => {
      const isReturned = i.status === "Returned";
      let statusBadge = `<span class="badge badge-info">Issued</span>`;
      if (isReturned) {
        statusBadge = `<span class="badge badge-success">Returned</span>`;
      } else if (i.isOverdue) {
        statusBadge = `<span class="badge badge-danger">Overdue • Not Received</span>`;
      }

      let dueSubtext = "";
      if (isReturned) {
        dueSubtext = `<div style="font-size: 11px; color: var(--success-text); font-weight: 600;">Returned on ${i.returnDate}</div>`;
      } else if (i.isOverdue) {
        dueSubtext = `<div style="font-size: 11px; color: var(--danger); font-weight: 700;">⚠️ Overdue by ${i.overdueDays} day(s)</div>`;
      } else {
        dueSubtext = `<div style="font-size: 11px; color: var(--success-text); font-weight: 600;">⏳ ${i.remainingDays} day(s) left</div>`;
      }

      let fineHtml = `<span style="color: var(--text-soft);">${currency}0</span>`;
      if (isReturned) {
        fineHtml = i.lateFinePaid > 0
          ? `<strong style="color: var(--success-text);">${currency}${i.lateFinePaid} Paid</strong>${i.receiptNo ? `<div style="font-size:10.5px; color:var(--text-muted);">${this.escapeHtml(i.receiptNo)}</div>` : ''}`
          : (i.lateFineWaived ? `<span class="badge badge-warning" style="font-size:10.5px;">Waived</span>` : `<span style="color: var(--text-muted);">${currency}0 (On Time)</span>`);
      } else if (i.isOverdue) {
        fineHtml = `
          <div style="font-weight: 800; font-size: 14.5px; color: var(--danger);">${currency}${i.calculatedFine}</div>
          <div style="font-size: 10.5px; color: var(--text-muted);">${i.periods} × ${currency}${rule.amount} / ${rule.days}d</div>
        `;
      }

      return `
        <tr>
          <td>
            <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(i.bookTitle)}</div>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">
              <code>${this.escapeHtml(i.bookCode)}</code> • 🗄️ ${this.escapeHtml(i.shelfLocation)}
            </div>
          </td>
          <td>
            <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(i.studentName)}</div>
            <div style="font-size: 11.5px; color: var(--text-muted);">${this.escapeHtml(i.studentRollNo)} • ${this.escapeHtml(i.studentPhone)}</div>
          </td>
          <td>
            <div style="font-size: 12.5px; font-weight: 600;">${i.issueDate}</div>
            <div style="font-size: 11.5px; color: var(--primary); font-weight: 700;">Duration: ${i.durationDays} Day(s)</div>
          </td>
          <td>
            <strong style="${!isReturned && i.isOverdue ? 'color: var(--danger);' : ''}">${i.dueDate}</strong>
            ${dueSubtext}
          </td>
          <td>${statusBadge}</td>
          <td>${fineHtml}</td>
          <td>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              ${!isReturned ? `
                <button class="btn btn-success btn-sm" onclick="App.openReturnBookModal('${i.id}')" title="Mark book received & settle fine">
                  Receive Book
                </button>
                <button class="btn btn-whatsapp btn-sm" onclick="App.openBookReminderModal('${i.id}')" title="Send return / fine reminder on WhatsApp or SMS">
                  ${i.isOverdue ? 'WA Return Alert' : 'WhatsApp'}
                </button>
              ` : `
                <button class="btn btn-secondary btn-sm" onclick="App.openBookQRModal('${i.bookId}')">QR</button>
                <button class="btn btn-secondary btn-icon btn-sm" onclick="App.deleteBookIssue('${i.id}')" title="Remove history record">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--danger);"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg>
                </button>
              `}
            </div>
            ${!isReturned && i.lastRemindedAt ? `<div style="font-size: 10.5px; color: var(--success-text); font-weight: 600; margin-top: 3px;">✓ Reminded ${i.lastRemindedAt}</div>` : ''}
          </td>
        </tr>
      `;
    }).join("");
  },

  renderBookWaitlist() {
    const tbody = document.getElementById("book-waitlist-tbody");
    if (!tbody) return;

    const searchQuery = (document.getElementById("waitlist-search")?.value || "").toLowerCase().trim();
    const statusFilter = document.getElementById("waitlist-status-filter")?.value || "Active";
    const list = StorageService.getBookWaitlist();

    const filtered = list.filter(w => {
      const matchSearch = !searchQuery ||
        w.bookTitle.toLowerCase().includes(searchQuery) ||
        w.bookCode.toLowerCase().includes(searchQuery) ||
        w.studentName.toLowerCase().includes(searchQuery) ||
        w.studentRollNo.toLowerCase().includes(searchQuery);

      let matchStatus = true;
      if (statusFilter === "Active") matchStatus = w.status === "Waiting" || w.status === "Notified";
      if (statusFilter === "Fulfilled") matchStatus = w.status === "Fulfilled";
      return matchSearch && matchStatus;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 32px;">No students in waiting list matching filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(w => {
      const isDone = w.status === "Fulfilled";
      let statusBadge = `<span class="badge badge-info">Waiting</span>`;
      if (isDone) statusBadge = `<span class="badge badge-success">Fulfilled &amp; Issued</span>`;
      else if (w.bookNowAvailable) statusBadge = `<span class="badge badge-success">Available for Pickup!</span>`;
      else if (w.status === "Notified") statusBadge = `<span class="badge badge-primary">Notified</span>`;

      let waitPeriodHtml = `<span style="color: var(--text-muted); font-size: 12px;">Completed</span>`;
      if (!isDone) {
        if (w.bookNowAvailable) {
          waitPeriodHtml = `<strong style="color: var(--success-text); font-size: 12.5px;">✓ Book on shelf now!</strong>`;
        } else {
          const holder = w.currentHolders && w.currentHolders[0];
          waitPeriodHtml = `
            <div style="font-size: 12px; font-weight: 700; color: var(--text-main);">
              Est. Available: ${w.expectedAvailableDate || "Pending Return"}
            </div>
            <div style="font-size: 11px; color: var(--text-muted);">
              ${w.waitDaysEstimate > 0 ? `⏳ ~${w.waitDaysEstimate} day(s) wait` : 'Due for return now'}
              ${holder ? ` (Held by ${this.escapeHtml(holder.studentName)})` : ''}
            </div>
          `;
        }
      }

      return `
        <tr>
          <td><strong>${w.queuePosition ? `#${w.queuePosition}` : '—'}</strong></td>
          <td>
            <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(w.bookTitle)}</div>
            <div style="font-size: 11.5px; color: var(--text-muted);"><code>${this.escapeHtml(w.bookCode)}</code> • 🗄️ ${this.escapeHtml(w.shelfLocation)}</div>
          </td>
          <td>
            <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(w.studentName)}</div>
            <div style="font-size: 11.5px; color: var(--text-muted);">${this.escapeHtml(w.studentRollNo)} • ${this.escapeHtml(w.studentPhone)}</div>
          </td>
          <td>${waitPeriodHtml}</td>
          <td><strong>${w.requestedDurationDays} Day(s)</strong><div style="font-size: 11px; color: var(--text-soft);">Req: ${w.requestedDate}</div></td>
          <td>
            ${statusBadge}
            ${w.lastRemindedAt ? `<div style="font-size: 10.5px; color: var(--success-text); font-weight: 600; margin-top: 3px;">✓ Alerted ${w.lastRemindedAt}</div>` : ''}
          </td>
          <td>
            <div style="display: flex; gap: 5px; flex-wrap: wrap;">
              ${!isDone ? `
                <button class="btn btn-whatsapp btn-sm" onclick="App.openWaitlistReminderModal('${w.id}')" title="Send WhatsApp / SMS for Waiting Period or Pickup">
                  WA / SMS
                </button>
                ${w.bookNowAvailable ? `
                  <button class="btn btn-primary btn-sm" onclick="App.assignWaitlistNow('${w.id}')" title="Issue book immediately to this student">
                    Issue Now
                  </button>
                ` : ''}
              ` : ''}
              <button class="btn btn-secondary btn-icon btn-sm" onclick="App.deleteWaitlistEntry('${w.id}')" title="Remove from Waiting List">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--danger);"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  assignWaitlistNow(waitlistId) {
    try {
      const issued = StorageService.assignFromWaitlist(waitlistId);
      this.showToast(`Issued "${issued.bookTitle}" to ${issued.studentName} from Waiting List (Due: ${issued.dueDate})!`, "success");
      this.refreshAll();
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  deleteWaitlistEntry(waitlistId) {
    if (confirm("Remove this entry from the waiting list?")) {
      StorageService.removeFromWaitlist(waitlistId);
      this.showToast("Removed from waiting list.", "info");
      this.refreshAll();
    }
  },

  renderBookShelves() {
    const grid = document.getElementById("books-shelves-grid");
    if (!grid) return;

    const books = StorageService.getBooks();
    if (books.length === 0) {
      grid.innerHTML = `<div class="panel-card" style="padding: 32px; text-align: center; color: var(--text-muted);">No books or shelves registered yet. Click "+ Add Book & QR" to add books onto shelves.</div>`;
      return;
    }

    const shelfMap = {};
    books.forEach(b => {
      const shelf = b.shelfLocation || "Unassigned Shelf";
      if (!shelfMap[shelf]) shelfMap[shelf] = [];
      shelfMap[shelf].push(b);
    });

    const sortedShelves = Object.keys(shelfMap).sort();
    grid.innerHTML = sortedShelves.map(shelfName => {
      const shelfBooks = shelfMap[shelfName];
      const totalCopies = shelfBooks.reduce((s, b) => s + b.totalCopies, 0);
      const availCopies = shelfBooks.reduce((s, b) => s + b.availableCopies, 0);

      return `
        <div class="shelf-card">
          <div class="shelf-card-header">
            <div class="shelf-card-title">
              <span>🗄️</span>
              <span>${this.escapeHtml(shelfName)}</span>
            </div>
            <span class="badge badge-primary">${availCopies}/${totalCopies} On Shelf</span>
          </div>
          <div class="shelf-card-body">
            ${shelfBooks.map(b => `
              <div class="shelf-book-row">
                <div style="overflow: hidden;">
                  <div style="font-weight: 700; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escapeHtml(b.title)}</div>
                  <div style="font-size: 11px; color: var(--text-muted);">${this.escapeHtml(b.bookCode)} • ${b.availableCopies}/${b.totalCopies} avail</div>
                </div>
                <div style="display: flex; gap: 4px; flex-shrink: 0;">
                  <button class="btn btn-secondary btn-sm" style="padding: 4px 8px; font-size: 11px;" onclick="App.openBookQRModal('${b.id}')">QR</button>
                  ${b.availableCopies > 0 ? `<button class="btn btn-primary btn-sm" style="padding: 4px 8px; font-size: 11px;" onclick="App.openIssueBookModal('${b.id}')">Issue</button>` : ''}
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    }).join("");
  },

  deleteBook(bookId) {
    const book = StorageService.getBookById(bookId);
    if (!book) return;
    if (confirm(`Delete book "${book.title}" (${book.bookCode}) from ${book.shelfLocation}?`)) {
      try {
        StorageService.deleteBook(bookId);
        this.showToast(`Deleted "${book.title}".`, "info");
        this.refreshAll();
      } catch (err) {
        this.showToast(err.message, "error");
        const seatInput = document.getElementById("student-input-seat");
        if (seatInput && err.message && err.message.includes("Seat #")) {
          seatInput.focus();
          seatInput.select();
        }
      }
    }
  },

  deleteBookIssue(issueId) {
    if (confirm("Remove this returned book log from history?")) {
      StorageService.deleteBookIssue(issueId);
      this.showToast("History entry removed.", "info");
      this.refreshAll();
    }
  },

  // =========================================================
  // 8. SETTINGS VIEW
  // =========================================================
  renderSettings(settings) {
    document.getElementById("setting-library-name").value = settings.libraryName || "";
    document.getElementById("setting-total-seats").value = settings.totalSeats || 40;
    document.getElementById("setting-currency").value = settings.currency || "₹";
    document.getElementById("setting-late-fee-days").value = settings.lateFeeDays || 1;
    document.getElementById("setting-late-fee-amount").value = settings.lateFeeAmount !== undefined ? settings.lateFeeAmount : 10;
    document.getElementById("setting-upi-id").value = settings.upiId || "";
    document.getElementById("setting-phone").value = settings.contactPhone || "";
    document.getElementById("setting-address").value = settings.address || "";

    const session = StorageService.getAuthSession();
    const badgeEl = document.getElementById("settings-account-badge");
    const summaryEl = document.getElementById("account-profile-summary");
    if (badgeEl && session) {
      badgeEl.textContent = session.username === "admin" ? "Demo Account" : `Account: @${session.username}`;
    }
    if (summaryEl && session) {
      StorageService._ensureAdminCodesInAccounts();
      StorageService._refreshActiveSessionFromAccounts();
      const freshSession = StorageService.getAuthSession() || session;
      const createdDate = freshSession.createdAt ? new Date(freshSession.createdAt).toLocaleDateString() : "Pre-configured";
      const isAdmin = StorageService.isAdminRole(freshSession.role);
      const staffList = isAdmin ? StorageService.getConnectedStaff() : [];
      const codeHtml = freshSession.libraryCode
        ? (isAdmin
          ? `<div style="grid-column: 1 / -1; margin-top: 6px; padding: 14px 16px; background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
              <div>
                <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase;">4-Digit Library Connect Code (Share with Hall Staff &amp; Shift Incharge)</div>
                <div style="font-family: var(--font-mono); font-size: 24px; font-weight: 700; letter-spacing: 0.18em; margin-top: 4px; color: var(--text-main);" id="admin-library-code-val">${this.escapeHtml(freshSession.libraryCode)}</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
                  ${staffList.length > 0
                    ? `Connected Staff (${staffList.length}): ${staffList.map(st => `${this.escapeHtml(st.name)} (@${this.escapeHtml(st.username)} • ${this.escapeHtml(st.role)}${st.assignedShiftName ? ' — ' + this.escapeHtml(st.assignedShiftName) : ''})`).join(", ")}`
                    : "No Hall Staff or Shift Incharge connected yet."}
                </div>
              </div>
              <div style="display: flex; gap: 8px;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="App.copyLibraryCode('${this.escapeHtml(freshSession.libraryCode)}')">Copy Code</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="App.regenerateLibraryCode()">Regenerate</button>
              </div>
            </div>`
          : `<div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Connected Library Code</div><div style="font-family:var(--font-mono);font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.libraryCode)}</div></div>${freshSession.role === "Shift Incharge" ? `<div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Assigned Shift(s)</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.assignedShiftName || "None selected")} <button type="button" class="btn btn-secondary btn-sm" style="margin-left:8px;padding:2px 8px;font-size:11px;" onclick="App.openShiftInchargePickerModal()">Change</button></div></div>` : ''}`)
        : "";

      const serverInfo = StorageService.getServerInfo();
      const isGlobalDb = Boolean(serverInfo && StorageService._hasServerApi());
      const currentOrigin = typeof window !== "undefined" && window.location ? window.location.origin : "";
      const shareUrl = serverInfo && serverInfo.lanUrl && (currentOrigin.includes("localhost") || currentOrigin.includes("127.0.0.1"))
        ? serverInfo.lanUrl
        : currentOrigin;
      const lanBoxHtml = isGlobalDb
        ? `<div style="grid-column: 1 / -1; margin-top: 4px; padding: 12px 16px; background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div style="min-width:0;overflow-wrap:anywhere;">
              <div style="font-size: 11px; color: var(--success-text); text-transform: uppercase; font-weight: 600;">● Global Database Connected (${this.escapeHtml(shareUrl || "Shared Server")})</div>
              <div style="font-family: var(--font-mono); font-size: 13.5px; font-weight: 600; margin-top: 3px; color: var(--text-main);">${this.escapeHtml(shareUrl)}</div>
              <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">All sign-up details and library data are saved on the server database. Open this URL on any device to log in to your account.</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" onclick="App.copyLibraryCode('${this.escapeHtml(shareUrl)}')">Copy URL</button>
          </div>`
        : (typeof window !== "undefined" && window.__LMS_DEMO_MODE__)
          ? `<div style="grid-column: 1 / -1; margin-top: 4px; padding: 12px 16px; background: var(--warning-light); border: 1px solid var(--border-light); border-radius: 8px;">
              <div style="font-size: 11px; color: var(--warning-text); text-transform: uppercase; font-weight: 600;">Demo Mode — Resets on Refresh</div>
              <div style="font-size: 12px; color: var(--text-main); margin-top: 3px;">You are exploring with sample library data. Any changes made here are not saved and reset when you refresh.</div>
            </div>`
          : (typeof CloudService !== "undefined" && CloudService.isConfigured())
            ? `<div style="grid-column: 1 / -1; margin-top: 4px; padding: 12px 16px; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 8px;">
                <div style="font-size: 11px; color: var(--success); text-transform: uppercase; font-weight: 600;">Cloud Sync Active</div>
                <div style="font-size: 12px; color: var(--text-main); margin-top: 3px;">Connected to Supabase Cloud — accounts, seats, fees, and books sync globally across all devices.</div>
              </div>`
            : `<div style="grid-column: 1 / -1; margin-top: 4px; padding: 12px 16px; background: var(--warning-light); border: 1px solid var(--border-light); border-radius: 8px;">
                <div style="font-size: 11px; color: var(--warning-text); text-transform: uppercase; font-weight: 600;">Local Browser Mode Only</div>
                <div style="font-size: 12px; color: var(--text-main); margin-top: 3px;">Connect Supabase environment variables to save sign-ups and library data globally across all devices.</div>
              </div>`;

      const isCloud = typeof CloudService !== "undefined" && CloudService.isConfigured();
      let cloudAdminHtml = "";
      if (isCloud && isAdmin) {
        const activeInvites = (CloudService.invites || []).filter(i => !i.revoked_at && new Date(i.expires_at) > new Date());
        const staffRows = (CloudService.staffProfiles || []).filter(p => p.id !== freshSession.id);
        const histRows = (CloudService.loginHistory || []).slice(0, 10);

        cloudAdminHtml = `
          <div style="grid-column: 1 / -1; margin-top: 8px; padding: 14px 16px; background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <div>
                <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">8-Character Staff Invite Codes (48h Expiry, Revocable)</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" onclick="App.generateCloudInvite()">+ Generate Invite Code</button>
            </div>
            ${activeInvites.length === 0
              ? `<p style="font-size:12px;color:var(--text-muted);">No active invite codes. Click "+ Generate Invite Code" to invite Shift Incharges or Hall Staff.</p>`
              : activeInvites.map(inv => `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 0; border-top:1px solid var(--border-light);">
                  <div>
                    <code style="font-family:var(--font-mono); font-size:15px; font-weight:700; letter-spacing:0.12em;">${this.escapeHtml(inv.code)}</code>
                    <span style="font-size:11.5px; color:var(--text-muted); margin-left:8px;">Expires: ${new Date(inv.expires_at).toLocaleString()}</span>
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" onclick="App.copyLibraryCode('${this.escapeHtml(inv.code)}')">Copy</button>
                    <button type="button" class="btn btn-outline-danger btn-sm" onclick="App.revokeCloudInvite('${inv.id}')">Revoke</button>
                  </div>
                </div>
              `).join("")}
          </div>

          <div style="grid-column: 1 / -1; padding: 14px 16px; background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px;">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase; margin-bottom:8px;">Staff Approvals (${staffRows.length})</div>
            ${staffRows.length === 0
              ? `<p style="font-size:12px;color:var(--text-muted);">No staff members have signed up yet.</p>`
              : staffRows.map(st => `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 0; border-top:1px solid var(--border-light);">
                  <div>
                    <strong>${this.escapeHtml(st.full_name)}</strong>
                    <span style="font-size:12px; color:var(--text-muted);"> • ${this.escapeHtml(st.role)} • ${this.escapeHtml(st.email)}</span>
                    <span class="badge ${st.status === 'approved' ? 'badge-success' : (st.status === 'rejected' ? 'badge-danger' : 'badge-warning')}" style="margin-left:6px;">${this.escapeHtml(st.status)}</span>
                  </div>
                  <div style="display:flex; gap:6px;">
                    ${st.status !== 'approved' ? `<button type="button" class="btn btn-primary btn-sm" onclick="App.approveCloudStaff('${st.id}', 'approved')">Approve</button>` : ''}
                    ${st.status !== 'rejected' ? `<button type="button" class="btn btn-outline-danger btn-sm" onclick="App.approveCloudStaff('${st.id}', 'rejected')">Reject</button>` : ''}
                  </div>
                </div>
              `).join("")}
          </div>

          <div style="grid-column: 1 / -1; padding: 14px 16px; background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px;">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase; margin-bottom:8px;">Recent Login History</div>
            ${histRows.length === 0
              ? `<p style="font-size:12px;color:var(--text-muted);">No login events recorded yet.</p>`
              : histRows.map(h => `
                <div style="font-size:12px; padding:5px 0; border-top:1px solid var(--border-light); display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
                  <span><code>${this.escapeHtml(h.event_type)}</code> • ${this.escapeHtml(h.identifier)}</span>
                  <span style="color:var(--text-muted);">${new Date(h.created_at).toLocaleString()}</span>
                </div>
              `).join("")}
          </div>
        `;
      }

      summaryEl.innerHTML = `
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Full Name</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.name || "-")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Username</div><div style="font-weight:700;margin-top:2px;">@${this.escapeHtml(freshSession.username || "-")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Role</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.role || "Library Staff")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Email</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.email || "Not provided")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Phone</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.phone || "Not provided")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Library / Branch</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(freshSession.libraryName || settings.libraryName || "-")}</div></div>
        <div style="min-width:0;overflow-wrap:anywhere;"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;">Account Created</div><div style="font-weight:700;margin-top:2px;">${this.escapeHtml(createdDate)}</div></div>
        ${isCloud ? cloudAdminHtml : codeHtml}
        ${lanBoxHtml}
      `;
    }
  },

  copyLibraryCode(code) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        this.showToast(`Copied 4-digit Library Connect Code: ${code}`, "success");
      }).catch(() => {
        this.showToast(`Library Connect Code: ${code}`, "info");
      });
    } else {
      this.showToast(`Library Connect Code: ${code}`, "info");
    }
  },

  regenerateLibraryCode() {
    if (!confirm("Generate a new 4-digit Library Connect Code? Existing connected staff stay connected, and new staff must use the new code.")) return;
    const res = StorageService.regenerateLibraryCode();
    if (!res.success) {
      this.showToast(res.message, "error");
      return;
    }
    this.renderSettings(StorageService.getSettings());
    this.showToast(`New 4-digit Library Connect Code generated: ${res.libraryCode}`, "success");
  },

  // =========================================================
  // MODAL CONTROLLERS
  // =========================================================

  openAddStudentModal() {
    document.getElementById("modal-student-title").textContent = "Add New Student Details";
    document.getElementById("student-edit-id").value = "";
    document.getElementById("form-student").reset();

    const shifts = StorageService.getShifts();
    const container = document.getElementById("student-shift-checkboxes");

    // Render Multi-Shift Checkbox cards
    container.innerHTML = shifts.map((sh, idx) => `
      <label class="shift-check-card ${idx === 0 ? 'checked' : ''}">
        <input type="checkbox" name="student-shifts" value="${sh.id}" ${idx === 0 ? 'checked' : ''} onchange="App.handleShiftCheckboxChange()">
        <div class="shift-check-info">
          <div class="shift-check-name">${this.escapeHtml(sh.name)}</div>
          <div class="shift-check-time">${sh.startTime} - ${sh.endTime}</div>
          <div class="shift-check-fee">₹${sh.fee}/mo</div>
        </div>
      </label>
    `).join("");

    this.calculateSuggestedFee();

    // Auto-suggest next roll number & enrolled date
    const totalCount = StorageService.getStudents().length + 1;
    document.getElementById("student-input-roll").value = `APX-2026-${String(totalCount).padStart(2, "0")}`;
    document.getElementById("student-input-enrolled").value = new Date().toISOString().split("T")[0];
    document.getElementById("student-input-receipt").value = "";
    document.getElementById("student-receipt-group").style.display = "none";

    document.getElementById("modal-student-form")?.classList.add("open");
  },

  openEditStudentModal(studentId) {
    const student = StorageService.getStudentById(studentId);
    if (!student) return;

    document.getElementById("modal-student-title").textContent = "Edit Student Profile";
    document.getElementById("student-edit-id").value = student.id;
    document.getElementById("student-input-name").value = student.name || "";
    document.getElementById("student-input-roll").value = student.rollNo || "";
    document.getElementById("student-input-phone").value = student.phone || "";
    document.getElementById("student-input-whatsapp").value = student.whatsapp || student.phone || "";
    document.getElementById("student-input-parent-name").value = student.parentsName || "";
    document.getElementById("student-input-parent-phone").value = student.parentsPhone || "";
    document.getElementById("student-input-address").value = student.address || "";
    document.getElementById("student-input-email").value = student.email || "";
    document.getElementById("student-input-enrolled").value = student.enrolledDate || student.admissionDate || "";
    document.getElementById("student-input-seat").value = student.seatNumber || "";
    document.getElementById("student-input-fee").value = student.feeAmount;
    document.getElementById("student-input-fee-status").value = student.feeStatus || "Unpaid";
    document.getElementById("student-input-receipt").value = student.lastPaymentReceiptNo || "";
    document.getElementById("student-input-idproof").value = student.idProof || "";

    // Multi-shift checkboxes
    const shifts = StorageService.getShifts();
    const container = document.getElementById("student-shift-checkboxes");
    const enrolledIds = student.shiftIds || (student.shiftId ? [student.shiftId] : []);

    container.innerHTML = shifts.map(sh => {
      const isChecked = enrolledIds.includes(sh.id);
      return `
        <label class="shift-check-card ${isChecked ? 'checked' : ''}">
          <input type="checkbox" name="student-shifts" value="${sh.id}" ${isChecked ? 'checked' : ''} onchange="App.handleShiftCheckboxChange()">
          <div class="shift-check-info">
            <div class="shift-check-name">${this.escapeHtml(sh.name)}</div>
            <div class="shift-check-time">${sh.startTime} - ${sh.endTime}</div>
            <div class="shift-check-fee">₹${sh.fee}/mo</div>
          </div>
        </label>
      `;
    }).join("");

    document.getElementById("student-receipt-group").style.display = student.feeStatus === "Paid" ? "block" : "none";
    this.checkStudentSeatLive();
    document.getElementById("modal-student-form")?.classList.add("open");
  },

  checkStudentSeatLive() {
    const seatVal = document.getElementById("student-input-seat")?.value || "";
    const editId = document.getElementById("student-edit-id")?.value || null;
    const msgEl = document.getElementById("student-seat-conflict-msg");
    if (!msgEl) return;

    const selectedShiftIds = Array.from(document.querySelectorAll("input[name='student-shifts']:checked")).map(cb => cb.value);
    const conflict = StorageService.findSeatConflict(seatVal, selectedShiftIds, editId || null);
    if (conflict) {
      msgEl.textContent = `⚠️ Seat already assigned to ${conflict.student.name} (${conflict.student.rollNo}) in ${conflict.shiftNames}.`;
      msgEl.style.display = "block";
    } else {
      msgEl.textContent = "";
      msgEl.style.display = "none";
    }
  },

  handleShiftCheckboxChange() {
    document.querySelectorAll(".shift-check-card").forEach(card => {
      const cb = card.querySelector("input[type='checkbox']");
      if (cb && cb.checked) {
        card.classList.add("checked");
      } else {
        card.classList.remove("checked");
      }
    });
    this.calculateSuggestedFee();
    this.checkStudentSeatLive();
  },

  calculateSuggestedFee() {
    const checked = document.querySelectorAll("input[name='student-shifts']:checked");
    const shifts = StorageService.getShifts();
    let totalFee = 0;
    checked.forEach(cb => {
      const sh = shifts.find(s => s.id === cb.value);
      if (sh) totalFee += (sh.fee || 0);
    });
    const feeInput = document.getElementById("student-input-fee");
    if (feeInput && (feeInput.value === "" || feeInput.value === "0" || !document.getElementById("student-edit-id").value)) {
      feeInput.value = totalFee || 800;
    }
  },

  deleteStudent(studentId) {
    const student = StorageService.getStudentById(studentId);
    if (!student) return;

    if (confirm(`Are you sure you want to delete student "${student.name}" (${student.rollNo})?`)) {
      StorageService.deleteStudent(studentId);
      this.showToast("Student deleted from records.", "info");
      this.refreshAll();
    }
  },

  openRecordFeeModal(studentId) {
    const student = StorageService.getStudentById(studentId);
    if (!student) return;

    document.getElementById("fee-pay-student-id").value = student.id;
    document.getElementById("fee-pay-student-name").textContent = student.name;
    document.getElementById("fee-pay-student-roll").textContent = student.rollNo;
    document.getElementById("fee-pay-student-shift").textContent = StorageService.getShiftNamesForStudent(student);
    document.getElementById("fee-pay-student-seat").textContent = student.seatNumber ? `Seat #${student.seatNumber}` : "Open Seating";

    document.getElementById("fee-pay-amount").value = student.feeAmount;
    // Leave blank for manual entry without forced auto-generation!
    document.getElementById("fee-pay-receipt").value = "";
    document.getElementById("fee-pay-date").value = new Date().toISOString().split("T")[0];

    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 30);
    document.getElementById("fee-pay-next-due").value = nextDue.toISOString().split("T")[0];

    document.getElementById("modal-fee-payment")?.classList.add("open");
  },

  openShiftInchargePickerModal() {
    const shifts = StorageService.getShifts();
    const container = document.getElementById("shift-incharge-checkboxes");
    if (!container) return;

    const currentIds = StorageService.getAssignedShiftIds() || [];
    if (shifts.length === 0) {
      container.innerHTML = `<p style="color:var(--text-muted);font-size:13px;">No shifts have been created in this library yet. Ask your Library Administrator to add shifts.</p>`;
    } else {
      container.innerHTML = shifts.map(sh => {
        const isChecked = currentIds.includes(sh.id);
        return `
          <label class="shift-check-card ${isChecked ? 'checked' : ''}">
            <input type="checkbox" name="shift-incharge-picks" value="${sh.id}" ${isChecked ? 'checked' : ''} onchange="this.closest('.shift-check-card').classList.toggle('checked', this.checked)">
            <div class="shift-check-info">
              <div class="shift-check-name">${this.escapeHtml(sh.name)}</div>
              <div class="shift-check-time">${sh.startTime} - ${sh.endTime}</div>
            </div>
          </label>
        `;
      }).join("");
    }

    document.getElementById("modal-shift-incharge-picker")?.classList.add("open");
  },

  saveShiftInchargeSelection(e) {
    if (e) e.preventDefault();
    const checked = Array.from(document.querySelectorAll("input[name='shift-incharge-picks']:checked")).map(cb => cb.value);
    const res = StorageService.updateShiftInchargeAssignments(checked);
    if (!res.success) {
      this.showToast(res.message, "error");
      return;
    }
    this.currentSeatShiftId = res.assignedShiftIds[0] || null;
    this.closeModals();
    this.refreshAll();
    this.showToast(`Dashboard scoped to: ${res.assignedShiftName}`, "success");
  },

  openAddShiftModal() {
    document.getElementById("form-shift").reset();
    document.getElementById("modal-shift-form")?.classList.add("open");
  },

  openPrintReceiptModal(receiptNo) {
    if (!receiptNo) {
      this.showToast("No receipt record found for this transaction.", "error");
      return;
    }

    const feeRecord = StorageService.getReceiptByNumber(receiptNo);
    const settings = StorageService.getSettings();
    const currency = settings.currency || "₹";

    const content = document.getElementById("print-receipt-content");
    if (!content) return;

    if (!feeRecord) {
      content.innerHTML = `<p style="text-align: center; color: var(--danger);">Receipt #${receiptNo} details could not be found.</p>`;
    } else {
      content.innerHTML = `
        <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px;">
          <h2 style="font-size: 17px; font-weight: 800; margin: 0; text-transform: uppercase;">${this.escapeHtml(settings.libraryName)}</h2>
          <p style="font-size: 11px; color: #475569; margin: 4px 0 0 0;">${this.escapeHtml(settings.address)}</p>
          <p style="font-size: 11px; color: #475569; margin: 2px 0 0 0;">Phone: ${settings.contactPhone} • UPI: ${settings.upiId}</p>
          <div style="margin-top: 8px; display: inline-block; padding: 2px 8px; background: #0f172a; color: #fff; font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; border-radius: 3px;">
            OFFICIAL FEE PAYMENT RECEIPT
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span>Receipt No:</span>
          <strong>${feeRecord.receiptNo}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span>Date of Payment:</span>
          <span>${feeRecord.paymentDate}</span>
        </div>

        <div style="margin: 12px 0; border-top: 1px dashed #cbd5e1; border-bottom: 1px dashed #cbd5e1; padding: 10px 0;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Student Name:</span>
            <strong>${this.escapeHtml(feeRecord.studentName)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Roll Number / ID:</span>
            <span>${feeRecord.rollNo}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Enrolled Shifts:</span>
            <span>${this.escapeHtml(feeRecord.shiftName)}</span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>Allocated Seat:</span>
            <strong>${feeRecord.seatNumber ? `Seat #${feeRecord.seatNumber}` : 'Open Seating'}</strong>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; font-size: 15px; margin: 10px 0;">
          <span style="font-weight: 800;">AMOUNT PAID:</span>
          <span style="font-weight: 800; color: #065f46;">${currency}${feeRecord.amount.toLocaleString()}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 12px; color: #475569; margin-bottom: 6px;">
          <span>Payment Mode:</span>
          <strong>${feeRecord.paymentMode}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 12px; color: #475569; margin-bottom: 6px;">
          <span>Next Due Date:</span>
          <span style="font-weight: 700; color: #4f46e5;">${feeRecord.nextDueDate}</span>
        </div>

        <div style="margin-top: 24px; padding-top: 18px; border-top: 1px dotted #94a3b8; display: flex; justify-content: space-between; align-items: flex-end;">
          <div style="font-size: 10px; color: #64748b;">
            Physical verification copy.<br>Keep for desk inspection.
          </div>
          <div style="text-align: center;">
            <div style="font-size: 11px; font-weight: 700;">Authorized Signatory</div>
            <div style="font-size: 9.5px; color: #64748b;">${this.escapeHtml(settings.libraryName)}</div>
          </div>
        </div>
      `;
    }

    document.getElementById("modal-receipt-print")?.classList.add("open");
  },

  openReminderModal(studentId) {
    this.activeReminderType = "fee";
    this.activeReminderIssueId = null;
    this.activeReminderStudentId = studentId;
    const student = StorageService.getStudentById(studentId);
    if (!student) return;

    const titleEl = document.getElementById("reminder-modal-title");
    if (titleEl) titleEl.textContent = "Send Fee Reminder Alert";
    const message = StorageService.generateReminderMessage(studentId);
    document.getElementById("reminder-recipient-details").innerHTML = `
      <span>${this.escapeHtml(student.name)} (${student.rollNo})</span> •
      <span>WhatsApp/Phone: ${student.whatsapp || student.phone}</span> •
      <span>Parent: ${student.parentsPhone || 'N/A'}</span>
    `;

    document.getElementById("reminder-message-text").value = message;
    document.getElementById("modal-reminder-preview")?.classList.add("open");
  },

  openBookReminderModal(issueId) {
    const issue = StorageService.getBookIssueById(issueId);
    if (!issue) return;

    this.activeReminderType = "book";
    this.activeReminderIssueId = issueId;
    this.activeReminderStudentId = issue.studentId;

    const titleEl = document.getElementById("reminder-modal-title");
    if (titleEl) titleEl.textContent = "Send Book Return / Late Fine Reminder";
    const student = StorageService.getStudentById(issue.studentId);
    const message = StorageService.generateBookReminderMessage(issueId);

    document.getElementById("reminder-recipient-details").innerHTML = `
      <span>${this.escapeHtml(issue.studentName)} (${this.escapeHtml(issue.studentRollNo)})</span> •
      <span>Book: ${this.escapeHtml(issue.bookTitle)}</span> •
      <span>Phone: ${this.escapeHtml((student && (student.whatsapp || student.phone)) || issue.studentPhone)}</span>
    `;

    document.getElementById("reminder-message-text").value = message;
    document.getElementById("modal-reminder-preview")?.classList.add("open");
  },

  openWaitlistReminderModal(waitlistId) {
    const item = StorageService.getBookWaitlist().find(w => w.id === waitlistId);
    if (!item) return;

    this.activeReminderType = "waitlist";
    this.activeReminderWaitlistId = waitlistId;
    this.activeReminderIssueId = null;
    this.activeReminderStudentId = item.studentId;

    const titleEl = document.getElementById("reminder-modal-title");
    if (titleEl) {
      titleEl.textContent = item.bookNowAvailable
        ? "Notify Waiting Student: Book Available!"
        : "Send Waiting List Period Update (WhatsApp / SMS)";
    }
    const student = StorageService.getStudentById(item.studentId);
    const message = StorageService.generateWaitlistReminderMessage(waitlistId);

    document.getElementById("reminder-recipient-details").innerHTML = `
      <span>${this.escapeHtml(item.studentName)} (${this.escapeHtml(item.studentRollNo)})</span> •
      <span>Queue #${item.queuePosition || 1} for ${this.escapeHtml(item.bookTitle)}</span> •
      <span>Phone: ${this.escapeHtml((student && (student.whatsapp || student.phone)) || item.studentPhone)}</span>
    `;

    document.getElementById("reminder-message-text").value = message;
    document.getElementById("modal-reminder-preview")?.classList.add("open");
  },

  openWaitlistAddModal(preselectedBookId = null) {
    const books = StorageService.getBooks();
    if (books.length === 0) {
      this.showToast("Please add books first.", "error");
      return;
    }
    const students = StorageService.getStudents().filter(s => s.status === "Active");
    if (students.length === 0) {
      this.showToast("Please add students first.", "error");
      return;
    }

    document.getElementById("form-waitlist-add").reset();
    const bookSelect = document.getElementById("wl-input-book");
    bookSelect.innerHTML = books.map(b =>
      `<option value="${b.id}">${this.escapeHtml(b.title)} (${b.bookCode}) — ${b.availableCopies === 0 ? 'All Assigned' : b.availableCopies + ' avail'}</option>`
    ).join("");
    if (preselectedBookId && books.some(b => b.id === preselectedBookId)) {
      bookSelect.value = preselectedBookId;
    }

    const stdSelect = document.getElementById("wl-input-student");
    stdSelect.innerHTML = students.map(s =>
      `<option value="${s.id}">${this.escapeHtml(s.name)} (${s.rollNo}) • ${s.phone}</option>`
    ).join("");

    document.getElementById("wl-input-duration").value = 7;
    this.updateWaitlistBookHint();
    document.getElementById("modal-waitlist-add")?.classList.add("open");
  },

  updateWaitlistBookHint() {
    const bookId = document.getElementById("wl-input-book")?.value;
    const book = StorageService.getBookById(bookId);
    const hint = document.getElementById("wl-book-holder-hint");
    if (!hint || !book) return;
    if (book.activeIssues && book.activeIssues.length > 0) {
      const holders = book.activeIssues.map(i => `${i.studentName} (Due: ${i.dueDate})`).join(", ");
      hint.textContent = `Currently held by: ${holders}`;
    } else {
      hint.textContent = `🗄️ Kept on ${book.shelfLocation} (${book.availableCopies} copies available)`;
    }
  },

  // =========================================================
  // QR CODE BOOK SCANNER (ASSIGN OR ADD TO WAITING LIST)
  // =========================================================
  openBookScannerModal() {
    this.stopCameraScanner();
    this.activeScannedBookId = null;

    const books = StorageService.getBooks();
    const quickSel = document.getElementById("scanner-quick-select");
    if (quickSel) {
      quickSel.innerHTML = `<option value="">-- Choose a book to simulate QR scan --</option>` +
        books.map(b => `<option value="${this.escapeHtml(b.bookCode)}">${this.escapeHtml(b.title)} (${b.bookCode}) — ${b.availableCopies > 0 ? b.availableCopies + ' Avail' : 'Already Assigned!'}</option>`).join("");
    }

    const scanInput = document.getElementById("scanner-qr-input");
    if (scanInput) scanInput.value = "";

    const resPanel = document.getElementById("scanner-result-panel");
    if (resPanel) {
      resPanel.innerHTML = `
        <div style="text-align: center; padding: 36px 16px; color: var(--text-muted);">
          <div style="font-size: 32px; margin-bottom: 8px;">🔍</div>
          <div style="font-weight: 700; font-size: 14px; color: var(--text-main);">Waiting for Book QR Scan</div>
          <p style="font-size: 12px; margin-top: 4px; line-height: 1.5;">
            Scan any book QR code using camera, QR image, USB scanner, or quick-select on the left to assign a student or add to the waiting list.
          </p>
        </div>
      `;
    }

    document.getElementById("modal-qr-scanner")?.classList.add("open");
    setTimeout(() => document.getElementById("scanner-qr-input")?.focus(), 150);
  },

  async startCameraScanner() {
    const video = document.getElementById("scanner-video");
    const placeholder = document.getElementById("scanner-camera-placeholder");
    const statusEl = document.getElementById("scanner-camera-status");
    const laser = document.getElementById("scanner-laser-line");
    const startBtn = document.getElementById("btn-start-camera");
    const stopBtn = document.getElementById("btn-stop-camera");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = "Camera API not available in this browser/context. Use Scan Image or Quick Scan.";
      this.showToast("Camera not available; use QR Image or USB/Quick Scan.", "info");
      return;
    }

    try {
      this.scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (video) {
        video.srcObject = this.scannerStream;
        video.style.display = "block";
      }
      if (placeholder) placeholder.style.display = "none";
      if (laser) laser.style.display = "block";
      if (startBtn) startBtn.style.display = "none";
      if (stopBtn) stopBtn.style.display = "inline-flex";

      if (typeof BarcodeDetector === "undefined") {
        this.showToast("Live camera started, but browser lacks BarcodeDetector API. Use QR Image upload or USB input.", "info");
        return;
      }

      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      this.scannerTimer = setInterval(async () => {
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            this.stopCameraScanner();
            this.processScannedQR(codes[0].rawValue);
          }
        } catch {}
      }, 350);
    } catch (err) {
      if (statusEl) statusEl.textContent = "Camera permission denied or no webcam found. Use USB/Quick Scan.";
      this.showToast("Could not start camera: " + err.message, "error");
    }
  },

  stopCameraScanner() {
    if (this.scannerTimer) {
      clearInterval(this.scannerTimer);
      this.scannerTimer = null;
    }
    if (this.scannerStream) {
      this.scannerStream.getTracks().forEach(t => t.stop());
      this.scannerStream = null;
    }
    const video = document.getElementById("scanner-video");
    const placeholder = document.getElementById("scanner-camera-placeholder");
    const laser = document.getElementById("scanner-laser-line");
    const startBtn = document.getElementById("btn-start-camera");
    const stopBtn = document.getElementById("btn-stop-camera");

    if (video) {
      video.srcObject = null;
      video.style.display = "none";
    }
    if (placeholder) placeholder.style.display = "flex";
    if (laser) laser.style.display = "none";
    if (startBtn) startBtn.style.display = "inline-flex";
    if (stopBtn) stopBtn.style.display = "none";
  },

  async scanQRImageFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      if (typeof BarcodeDetector !== "undefined" && typeof createImageBitmap !== "undefined") {
        const bitmap = await createImageBitmap(file);
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        const codes = await detector.detect(bitmap);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          this.processScannedQR(codes[0].rawValue);
          event.target.value = "";
          return;
        }
      }
      // Filename hint fallback for downloaded RTL-BK-XXX_QR.png files
      const match = file.name.match(/(RTL-BK-\d+|BK-\d+)/i);
      if (match) {
        this.processScannedQR(match[1].replace(/_/g, "-"));
      } else {
        this.showToast("Could not decode QR from image (use Chrome/Edge or Quick Scan / Book Code input).", "error");
      }
    } catch (err) {
      this.showToast("QR image scan error: " + err.message, "error");
    }
    event.target.value = "";
  },

  handleManualScanInput() {
    const val = document.getElementById("scanner-qr-input")?.value.trim();
    if (!val) {
      this.showToast("Enter or scan a book code / QR payload first.", "error");
      return;
    }
    this.processScannedQR(val);
  },

  processScannedQR(rawText) {
    const book = StorageService.findBookByQR(rawText);
    const panel = document.getElementById("scanner-result-panel");
    if (!panel) return;

    const scanInput = document.getElementById("scanner-qr-input");
    if (scanInput) scanInput.value = rawText;

    if (!book) {
      panel.innerHTML = `
        <div style="background: var(--danger-light); border: 1px solid #fecaca; color: var(--danger-text); border-radius: 10px; padding: 18px; text-align: center;">
          <div style="font-size: 24px; margin-bottom: 6px;">❌</div>
          <div style="font-weight: 700; font-size: 14px;">Book Not Recognized</div>
          <p style="font-size: 12px; margin-top: 4px;">No book matched scanned QR code: <code>${this.escapeHtml(rawText)}</code></p>
        </div>
      `;
      return;
    }

    this.activeScannedBookId = book.id;
    const students = StorageService.getStudents().filter(s => s.status === "Active");
    const studentOptions = students.map(s =>
      `<option value="${s.id}">${this.escapeHtml(s.name)} (${s.rollNo}) • ${s.seatNumber ? 'Seat #' + s.seatNumber : 'Open Seat'}</option>`
    ).join("");
    const todayStr = new Date().toISOString().split("T")[0];
    const defaultDue = StorageService.addDaysToDate(todayStr, 7);
    const rule = StorageService.getLateFeeRule();
    const waitlist = StorageService.getBookWaitlist(book.id).filter(w => w.status === "Waiting" || w.status === "Notified");

    const bookHeaderHtml = `
      <div style="background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: start; gap: 10px;">
          <div>
            <div style="font-size: 11px; font-weight: 800; color: var(--primary); font-family: var(--font-mono);">${this.escapeHtml(book.bookCode)}</div>
            <h4 style="font-size: 16px; font-weight: 800; color: var(--text-main); margin-top: 2px;">${this.escapeHtml(book.title)}</h4>
            <div style="font-size: 12px; color: var(--text-muted);">by ${this.escapeHtml(book.author)} • ${this.escapeHtml(book.category)}</div>
          </div>
          <span class="badge ${book.availableCopies > 0 ? 'badge-success' : 'badge-danger'}">
            ${book.availableCopies}/${book.totalCopies} Available
          </span>
        </div>
        <div style="margin-top: 10px;">
          <span class="shelf-badge">🗄️ Shelf: ${this.escapeHtml(book.shelfLocation)}</span>
        </div>
      </div>
    `;

    if (book.availableCopies > 0) {
      panel.innerHTML = `
        ${bookHeaderHtml}
        <div style="background: var(--success-light); border: 1px solid #a7f3d0; color: var(--success-text); padding: 10px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 700; margin-bottom: 12px;">
          ✓ Book Available on Shelf — Assign to Student Taking Book
        </div>
        ${waitlist.length > 0 ? `
          <div style="background: var(--warning-light); border: 1px solid var(--warning); color: var(--warning-text); padding: 8px 12px; border-radius: 8px; font-size: 12px; margin-bottom: 12px;">
            🕒 Note: <strong>${waitlist.length} student(s)</strong> on Waiting List (#1: ${this.escapeHtml(waitlist[0].studentName)}).
            <button type="button" class="btn-link-auth" style="margin-left: 6px;" onclick="App.assignWaitlistNow('${waitlist[0].id}'); App.processScannedQR('${this.escapeHtml(book.bookCode)}');">Assign to #1 Waitlist</button>
          </div>
        ` : ''}
        <form onsubmit="App.submitScannerAssign(event)">
          <div class="form-group" style="margin-bottom: 12px;">
            <label class="form-label" style="font-size: 12.5px;">Which Student Is Taking Book? *</label>
            <select class="form-select" id="scan-issue-student" required>${studentOptions}</select>
          </div>
          <div class="form-row">
            <div class="form-group" style="margin-bottom: 10px;">
              <label class="form-label" style="font-size: 12.5px;">Issue Date *</label>
              <input type="date" class="form-input" id="scan-issue-date" value="${todayStr}" required onchange="App.updateScannerDuePreview()">
            </div>
            <div class="form-group" style="margin-bottom: 10px;">
              <label class="form-label" style="font-size: 12.5px;">Duration (Days) *</label>
              <input type="number" class="form-input" id="scan-issue-duration" value="7" min="1" max="365" required oninput="App.updateScannerDuePreview()">
            </div>
          </div>
          <div style="display: flex; gap: 5px; margin-bottom: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary btn-sm" style="padding: 3px 8px; font-size: 11px;" onclick="App.setScannerDuration(7)">7 Days</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding: 3px 8px; font-size: 11px;" onclick="App.setScannerDuration(14)">14 Days</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding: 3px 8px; font-size: 11px;" onclick="App.setScannerDuration(15)">15 Days</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding: 3px 8px; font-size: 11px;" onclick="App.setScannerDuration(30)">30 Days</button>
          </div>
          <div id="scan-due-preview" style="font-size: 12px; font-weight: 600; color: var(--primary); margin-bottom: 12px;">
            Return Due Date: ${defaultDue} (Late fine: ${rule.currency}${rule.amount} / ${rule.days}d if overdue)
          </div>
          <button type="submit" class="btn btn-primary" style="width: 100%;">✓ Assign Book to Student</button>
        </form>
      `;
    } else {
      const holdersHtml = (book.activeIssues || []).map(i => `
        <div style="font-size: 12px; background: var(--bg-surface); border: 1px solid var(--danger); padding: 8px 10px; border-radius: 6px; margin-top: 6px; display: flex; justify-content: space-between; align-items: center; color: var(--text-main);">
          <div>
            <strong>${this.escapeHtml(i.studentName)}</strong> (${this.escapeHtml(i.studentRollNo)})<br>
            <span style="color: var(--text-muted); font-size: 11px;">Taken: ${i.issueDate} (${i.durationDays}d) • Due: <strong>${i.dueDate}</strong></span>
          </div>
          <button type="button" class="btn btn-whatsapp btn-sm" style="padding: 4px 8px; font-size: 11px;" onclick="App.openBookReminderModal('${i.id}')">Remind</button>
        </div>
      `).join("");

      const queueHtml = waitlist.length > 0
        ? `<div style="margin-bottom: 10px; font-size: 11.5px; color: var(--text-muted);">Current Waiting Queue: ${waitlist.map(w => `#${w.queuePosition} ${this.escapeHtml(w.studentName)}`).join(", ")}</div>`
        : "";

      panel.innerHTML = `
        ${bookHeaderHtml}
        <div style="background: var(--warning-light); border: 1px solid #fde68a; color: var(--warning-text); padding: 10px 12px; border-radius: 8px; font-size: 12.5px; margin-bottom: 12px;">
          <strong>⚠️ Already Assigned! All ${book.totalCopies} copy/copies taken.</strong>
          ${holdersHtml}
        </div>
        ${queueHtml}
        <div style="background: var(--bg-main); border: 1px solid var(--border-light); border-radius: 8px; padding: 14px;">
          <div style="font-weight: 800; font-size: 13px; color: #0369a1; margin-bottom: 10px;">🕒 Add Another Student to Waiting List</div>
          <form onsubmit="App.submitScannerWaitlist(event)">
            <div class="form-group" style="margin-bottom: 10px;">
              <label class="form-label" style="font-size: 12px;">Select Student for Waiting List *</label>
              <select class="form-select" id="scan-wait-student" required>${studentOptions}</select>
            </div>
            <div class="form-row">
              <div class="form-group" style="margin-bottom: 10px;">
                <label class="form-label" style="font-size: 12px;">Requested Duration (Days) *</label>
                <input type="number" class="form-input" id="scan-wait-duration" value="7" min="1" max="180" required>
              </div>
              <div class="form-group" style="margin-bottom: 10px;">
                <label class="form-label" style="font-size: 12px;">Note (Optional)</label>
                <input type="text" class="form-input" id="scan-wait-notes" placeholder="e.g. Exam priority">
              </div>
            </div>
            <button type="submit" class="btn btn-primary" style="width: 100%; background: #0284c7;">🕒 Add to Waiting List &amp; Send WhatsApp/SMS</button>
          </form>
        </div>
      `;
    }
  },

  setScannerDuration(days) {
    const el = document.getElementById("scan-issue-duration");
    if (el) {
      el.value = days;
      this.updateScannerDuePreview();
    }
  },

  updateScannerDuePreview() {
    const dt = document.getElementById("scan-issue-date")?.value || new Date().toISOString().split("T")[0];
    const dur = Math.max(1, parseInt(document.getElementById("scan-issue-duration")?.value, 10) || 7);
    const due = StorageService.addDaysToDate(dt, dur);
    const rule = StorageService.getLateFeeRule();
    const preview = document.getElementById("scan-due-preview");
    if (preview) {
      preview.textContent = `Return Due Date: ${due} (Late fine: ${rule.currency}${rule.amount} / ${rule.days}d if overdue)`;
    }
  },

  submitScannerAssign(e) {
    if (e) e.preventDefault();
    if (!this.activeScannedBookId) return;
    try {
      const issue = StorageService.issueBook({
        bookId: this.activeScannedBookId,
        studentId: document.getElementById("scan-issue-student").value,
        issueDate: document.getElementById("scan-issue-date").value,
        durationDays: document.getElementById("scan-issue-duration").value
      });
      this.showToast(`QR Scan Issued: "${issue.bookTitle}" assigned to ${issue.studentName} (Due: ${issue.dueDate})`, "success");
      this.refreshAll();
      this.processScannedQR(issue.bookCode);
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  submitScannerWaitlist(e) {
    if (e) e.preventDefault();
    if (!this.activeScannedBookId) return;
    try {
      const entry = StorageService.addToBookWaitlist({
        bookId: this.activeScannedBookId,
        studentId: document.getElementById("scan-wait-student").value,
        requestedDurationDays: document.getElementById("scan-wait-duration").value,
        notes: document.getElementById("scan-wait-notes").value
      });
      this.showToast(`${entry.studentName} added to Waiting List (#${entry.queuePosition})!`, "success");
      this.refreshAll();
      this.openWaitlistReminderModal(entry.id);
    } catch (err) {
      this.showToast(err.message, "error");
    }
  },

  // =========================================================
  // BOOK, QR CODE, ISSUE & RETURN MODAL CONTROLLERS
  // =========================================================
  _populateShelfDatalist() {
    const datalist = document.getElementById("shelf-suggestions");
    if (!datalist) return;
    const defaults = ["Shelf A-1 (Top Rack)", "Shelf A-2 (Lower Rack)", "Shelf B-1", "Shelf B-2 (Middle Rack)", "Shelf C-1 (Reference)", "Shelf D-1 (Tech Rack)"];
    const shelves = Array.from(new Set([...defaults, ...StorageService.getUniqueShelves()])).sort();
    datalist.innerHTML = shelves.map(s => `<option value="${this.escapeHtml(s)}">`).join("");
  },

  openAddBookModal() {
    document.getElementById("modal-book-title").textContent = "Add New Book & Generate QR Code";
    document.getElementById("btn-save-book").textContent = "Save Book & Generate QR";
    document.getElementById("book-edit-id").value = "";
    document.getElementById("form-book").reset();

    const nextCode = `RTL-BK-${101 + StorageService.getBooks().length}`;
    document.getElementById("book-input-code").value = nextCode;
    document.getElementById("book-input-copies").value = 1;

    // Show optional instant issue toggle for new books
    const instantSection = document.getElementById("book-instant-issue-section");
    if (instantSection) instantSection.style.display = "block";
    document.getElementById("book-input-issue-now").checked = false;
    document.getElementById("book-instant-issue-fields").style.display = "none";

    const students = StorageService.getStudents().filter(s => s.status === "Active");
    const stdSelect = document.getElementById("book-instant-student");
    if (stdSelect) {
      stdSelect.innerHTML = students.map(s => `<option value="${s.id}">${this.escapeHtml(s.name)} (${s.rollNo})</option>`).join("");
    }
    document.getElementById("book-instant-date").value = new Date().toISOString().split("T")[0];
    document.getElementById("book-instant-duration").value = 7;

    this._populateShelfDatalist();
    this.updateInstantIssueDueDate();
    this.updateBookModalQRPreview();
    document.getElementById("modal-book-form")?.classList.add("open");
  },

  openEditBookModal(bookId) {
    const book = StorageService.getBookById(bookId);
    if (!book) return;

    document.getElementById("modal-book-title").textContent = "Edit Book Details & Shelf Location";
    document.getElementById("btn-save-book").textContent = "Save Changes";
    document.getElementById("book-edit-id").value = book.id;
    document.getElementById("book-input-title").value = book.title || "";
    document.getElementById("book-input-code").value = book.bookCode || "";
    document.getElementById("book-input-author").value = book.author || "";
    document.getElementById("book-input-category").value = book.category || "UPSC / Competitive";
    document.getElementById("book-input-shelf").value = book.shelfLocation || "";
    document.getElementById("book-input-copies").value = book.totalCopies || 1;
    document.getElementById("book-input-isbn").value = book.isbn || "";
    document.getElementById("book-input-notes").value = book.notes || "";

    const instantSection = document.getElementById("book-instant-issue-section");
    if (instantSection) instantSection.style.display = "none";

    this._populateShelfDatalist();
    this.updateBookModalQRPreview();
    document.getElementById("modal-book-form")?.classList.add("open");
  },

  toggleInstantIssueFields() {
    const checked = document.getElementById("book-input-issue-now")?.checked;
    const box = document.getElementById("book-instant-issue-fields");
    if (box) box.style.display = checked ? "block" : "none";
    if (checked) this.updateInstantIssueDueDate();
  },

  updateInstantIssueDueDate() {
    const dt = document.getElementById("book-instant-date")?.value || new Date().toISOString().split("T")[0];
    const dur = parseInt(document.getElementById("book-instant-duration")?.value, 10) || 7;
    const due = StorageService.addDaysToDate(dt, dur);
    const rule = StorageService.getLateFeeRule();
    const el = document.getElementById("book-instant-due-preview");
    if (el) {
      el.textContent = `Due Return Date: ${due} (Late fine: ${rule.currency}${rule.amount} / ${rule.days} day(s) if not received)`;
    }
  },

  updateBookModalQRPreview() {
    const title = document.getElementById("book-input-title")?.value.trim() || "New Library Book";
    const code = document.getElementById("book-input-code")?.value.trim() || "RTL-BK-NEW";
    const author = document.getElementById("book-input-author")?.value.trim() || "Author";
    const shelf = document.getElementById("book-input-shelf")?.value.trim() || "Shelf TBD";

    const payload = StorageService.buildBookQRPayload({ title, bookCode: code, author, shelfLocation: shelf });
    const container = document.getElementById("book-modal-qr-preview");
    if (container && typeof QRCodeLib !== "undefined") {
      container.innerHTML = QRCodeLib.toSVG(payload, { pixelSize: 155, quiet: 3 });
    }

    const titleEl = document.getElementById("book-modal-qr-title");
    const codeEl = document.getElementById("book-modal-qr-code");
    const shelfEl = document.getElementById("book-modal-qr-shelf");
    if (titleEl) titleEl.textContent = title;
    if (codeEl) codeEl.textContent = code;
    if (shelfEl) shelfEl.textContent = `🗄️ Kept on: ${shelf}`;
  },

  openBookQRModal(bookId) {
    const book = StorageService.getBookById(bookId);
    if (!book) return;

    this.activeQRBookId = book.id;
    const container = document.getElementById("qr-modal-svg-container");
    if (container && typeof QRCodeLib !== "undefined") {
      container.innerHTML = QRCodeLib.toSVG(book.qrPayload, { pixelSize: 210, quiet: 4 });
    }
    document.getElementById("qr-modal-code").textContent = book.bookCode;
    document.getElementById("qr-modal-title").textContent = book.title;
    document.getElementById("qr-modal-author").textContent = `by ${book.author}`;
    document.getElementById("qr-modal-shelf").textContent = book.shelfLocation;
    document.getElementById("qr-modal-payload").textContent = `QR Data: ${book.qrPayload}`;

    document.getElementById("modal-book-qr")?.classList.add("open");
  },

  downloadActiveBookQRPng() {
    if (!this.activeQRBookId || typeof QRCodeLib === "undefined") return;
    const book = StorageService.getBookById(this.activeQRBookId);
    if (!book) return;
    const safeName = book.bookCode.replace(/[^a-zA-Z0-9_-]/g, "_");
    QRCodeLib.downloadPNG(book.qrPayload, `${safeName}_QR.png`, 480);
    this.showToast(`Downloaded ${safeName}_QR.png!`, "success");
  },

  openIssueBookModal(preselectedBookId = null) {
    const books = StorageService.getBooks().filter(b => b.availableCopies > 0);
    if (books.length === 0) {
      this.showToast("No available books on shelves right now. Add a new book or receive a returned copy first.", "error");
      return;
    }

    const students = StorageService.getStudents().filter(s => s.status === "Active");
    if (students.length === 0) {
      this.showToast("Please add at least one active student before issuing a book.", "error");
      return;
    }

    document.getElementById("form-issue-book").reset();
    const bookSelect = document.getElementById("issue-input-book");
    bookSelect.innerHTML = books.map(b =>
      `<option value="${b.id}">${this.escapeHtml(b.title)} (${b.bookCode}) — ${b.availableCopies} avail</option>`
    ).join("");
    if (preselectedBookId && books.some(b => b.id === preselectedBookId)) {
      bookSelect.value = preselectedBookId;
    }

    const searchInput = document.getElementById("issue-student-search");
    if (searchInput) searchInput.value = "";
    this.filterIssueStudentOptions("");

    document.getElementById("issue-input-date").value = new Date().toISOString().split("T")[0];
    document.getElementById("issue-input-duration").value = 7;

    this.updateIssueBookMeta();
    this.updateIssueDuePreview();
    document.getElementById("modal-issue-book")?.classList.add("open");
  },

  filterIssueStudentOptions(query = "") {
    const stdSelect = document.getElementById("issue-input-student");
    const hint = document.getElementById("issue-student-match-hint");
    if (!stdSelect) return;

    const allActive = StorageService.getStudents().filter(s => s.status === "Active");
    const q = String(query || "").trim().toLowerCase();
    const prevSelected = stdSelect.value;

    const filtered = q
      ? allActive.filter(s =>
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.rollNo && s.rollNo.toLowerCase().includes(q)) ||
          (s.phone && s.phone.toLowerCase().includes(q)) ||
          (s.whatsapp && s.whatsapp.toLowerCase().includes(q)) ||
          (s.seatNumber && String(s.seatNumber).toLowerCase().includes(q))
        )
      : allActive;

    if (filtered.length === 0) {
      stdSelect.innerHTML = `<option value="">-- No matching student found --</option>`;
      if (hint) hint.textContent = `0 of ${allActive.length} active students match "${query.trim()}"`;
      return;
    }

    stdSelect.innerHTML = filtered.map(s =>
      `<option value="${s.id}">${this.escapeHtml(s.name)} (${this.escapeHtml(s.rollNo)}) • ${s.seatNumber ? 'Seat #' + this.escapeHtml(s.seatNumber) : 'Open Seat'}${s.phone ? ' • ' + this.escapeHtml(s.phone) : ''}</option>`
    ).join("");

    if (prevSelected && filtered.some(s => s.id === prevSelected)) {
      stdSelect.value = prevSelected;
    }
    if (hint) {
      hint.textContent = q
        ? `Showing ${filtered.length} of ${allActive.length} active students`
        : `${allActive.length} active student(s) available`;
    }
  },

  updateIssueBookMeta() {
    const bookId = document.getElementById("issue-input-book")?.value;
    const book = StorageService.getBookById(bookId);
    const hint = document.getElementById("issue-book-shelf-hint");
    if (hint && book) {
      hint.textContent = `🗄️ Kept on ${book.shelfLocation} • ${book.availableCopies} of ${book.totalCopies} copy/copies available`;
    }
  },

  setIssueDuration(days) {
    const durInput = document.getElementById("issue-input-duration");
    if (durInput) {
      durInput.value = days;
      this.updateIssueDuePreview();
    }
  },

  updateIssueDuePreview() {
    const issueDate = document.getElementById("issue-input-date")?.value || new Date().toISOString().split("T")[0];
    const duration = Math.max(1, parseInt(document.getElementById("issue-input-duration")?.value, 10) || 7);
    const dueDate = StorageService.addDaysToDate(issueDate, duration);

    const dueInput = document.getElementById("issue-input-due");
    if (dueInput) dueInput.value = dueDate;

    const rule = StorageService.getLateFeeRule();
    const policyHint = document.getElementById("issue-late-policy-hint");
    if (policyHint) {
      policyHint.textContent = `Late Fine Rule: ${rule.currency}${rule.amount} charged per ${rule.days} day(s) if book is not received after ${dueDate}.`;
    }
  },

  openReturnBookModal(issueId) {
    const issue = StorageService.getBookIssueById(issueId);
    if (!issue) return;

    document.getElementById("return-issue-id").value = issue.id;
    document.getElementById("return-book-title").textContent = `${issue.bookTitle} (${issue.bookCode})`;
    document.getElementById("return-student-name").textContent = `${issue.studentName} (${issue.studentRollNo})`;
    document.getElementById("return-issue-date").textContent = issue.issueDate;
    document.getElementById("return-due-date").textContent = issue.dueDate;
    document.getElementById("return-shelf-location").textContent = issue.shelfLocation;
    document.getElementById("return-input-date").value = new Date().toISOString().split("T")[0];
    document.getElementById("return-input-waive").checked = false;
    document.getElementById("return-input-receipt").value = "";
    document.getElementById("return-input-notes").value = "";

    const waitlistNotice = document.getElementById("return-waitlist-notice");
    if (waitlistNotice) {
      const waiting = StorageService.getBookWaitlist(issue.bookId).filter(w => w.status === "Waiting" || w.status === "Notified");
      if (waiting.length > 0) {
        waitlistNotice.style.display = "block";
        waitlistNotice.innerHTML = `<strong>🕒 Waiting List (${waiting.length}):</strong> #1 <strong>${this.escapeHtml(waiting[0].studentName)}</strong> is waiting for this book. You will be prompted to send their WhatsApp/SMS pickup alert!`;
      } else {
        waitlistNotice.style.display = "none";
      }
    }

    this.recalculateReturnFine();
    document.getElementById("modal-return-book")?.classList.add("open");
  },

  recalculateReturnFine() {
    const issueId = document.getElementById("return-issue-id")?.value;
    const issue = StorageService.getBookIssueById(issueId);
    if (!issue) return;

    const returnDate = document.getElementById("return-input-date")?.value || new Date().toISOString().split("T")[0];
    const fineInfo = StorageService.calculateBookLateFine(issue.dueDate, returnDate);

    const statusBox = document.getElementById("return-fine-status-box");
    const fineInput = document.getElementById("return-input-fine");
    const waiveGroup = document.getElementById("return-waive-group");
    const paymentRow = document.getElementById("return-payment-row");
    const waived = document.getElementById("return-input-waive")?.checked;

    if (fineInfo.isOverdue) {
      statusBox.style.background = "var(--danger-light)";
      statusBox.style.border = "1px solid #fecaca";
      statusBox.style.color = "var(--danger-text)";
      statusBox.innerHTML = `
        <strong>⚠️ Duration Ended — ${fineInfo.overdueDays} day(s) overdue!</strong><br>
        <span>Calculated Late Fine: <strong>${fineInfo.currency}${fineInfo.fine}</strong> (${fineInfo.periods} period(s) × ${fineInfo.currency}${fineInfo.pricePerInterval} per ${fineInfo.intervalDays} day(s))</span>
      `;
      if (fineInput) {
        fineInput.value = waived ? 0 : fineInfo.fine;
        fineInput.disabled = waived;
      }
      if (waiveGroup) waiveGroup.style.display = "block";
      if (paymentRow) paymentRow.style.display = waived ? "none" : "grid";
    } else {
      statusBox.style.background = "var(--success-light)";
      statusBox.style.border = "1px solid #a7f3d0";
      statusBox.style.color = "var(--success-text)";
      statusBox.innerHTML = `<strong>✓ Returned Within Duration!</strong> No late fine applies (${fineInfo.currency}0).`;
      if (fineInput) {
        fineInput.value = 0;
        fineInput.disabled = false;
      }
      if (waiveGroup) waiveGroup.style.display = "none";
      if (paymentRow) paymentRow.style.display = "none";
    }
  },

  toggleReturnFineWaive() {
    this.recalculateReturnFine();
  },

  copyReminderText() {
    const text = document.getElementById("reminder-message-text").value;
    navigator.clipboard.writeText(text);
    this.showToast("Reminder message copied to clipboard!", "success");
  },

  closeModals() {
    this.stopCameraScanner();
    document.querySelectorAll(".modal-overlay").forEach(m => m.classList.remove("open"));
  },

  // Export / Backup
  exportStudentsCSV() {
    const csv = StorageService.exportStudentsCSV();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `students_library_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast("Students exported to CSV!", "success");
  },

  exportDatabaseJSON() {
    const jsonStr = StorageService.exportDatabaseJSON();
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tagore_library_backup_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast("Full database backup downloaded (JSON)!", "success");
  },

  resetToSeedData() {
    if (confirm("Reset library data to default sample data? Any new additions will be replaced.")) {
      StorageService.resetToDefault();
      this.showToast("Database restored to default dataset.", "info");
      this.refreshAll();
    }
  },

  // Toast
  showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(50px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
};

// Start application
window.addEventListener("DOMContentLoaded", () => {
  App.init();

  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", e => {
      if (e.target === overlay) App.closeModals();
    });
  });

  window.addEventListener("keydown", e => {
    if (e.key === "Escape") App.closeModals();
  });
});
