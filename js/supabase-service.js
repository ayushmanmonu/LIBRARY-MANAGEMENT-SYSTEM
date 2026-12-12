// Cloud Auth & Database Service powered by Supabase (Postgres + Auth + RLS)
// Keeps StorageService's synchronous read API backed by a live cloud-synced cache.

const CloudService = {
  client: null,
  profile: null,
  library: null,
  invites: [],
  staffProfiles: [],
  loginHistory: [],

  isConfigured() {
    if (typeof window !== "undefined" && window.__LMS_DEMO_MODE__) return false;
    const env = typeof window !== "undefined" ? window.__ENV__ : null;
    return Boolean(
      typeof window !== "undefined" &&
      window.supabase &&
      env &&
      env.SUPABASE_URL &&
      env.SUPABASE_ANON_KEY &&
      !env.SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
      !env.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
    );
  },

  initClient() {
    if (this.client) return this.client;
    if (!this.isConfigured()) return null;
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.__ENV__;
    this.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return this.client;
  },

  mapUiRoleToDb(role) {
    if (role === "Library Administrator" || role === "Super Admin" || role === "admin") return "admin";
    if (role === "Shift Incharge" || role === "shift_incharge") return "shift_incharge";
    return "hall_staff";
  },

  mapDbRoleToUi(role) {
    if (role === "admin") return "Library Administrator";
    if (role === "shift_incharge") return "Shift Incharge";
    return "Hall Staff / Assistant";
  },

  async _ensureProfileFromMetadata(user) {
    const sb = this.initClient();
    this._lastProfileError = null;
    let loaded = await this._loadProfileAndLibrary(user.id);
    if (loaded) return { loaded, error: null };
    if (this._lastProfileError) return { loaded: null, error: this._lastProfileError };

    const meta = user.user_metadata || {};
    if (meta.lms_role === "admin") {
      const { error: rpcErr } = await sb.rpc("signup_create_library_and_profile", {
        p_library_name: meta.lms_library_name || `${meta.lms_full_name || "My"}'s Library`,
        p_full_name: meta.lms_full_name || user.email,
        p_phone: meta.lms_phone || "",
        p_email: user.email
      });
      if (rpcErr) return { loaded: null, error: rpcErr.message };
      loaded = await this._loadProfileAndLibrary(user.id);
      return { loaded, error: null };
    }
    if (meta.lms_role && meta.lms_invite_code) {
      const { error: rpcErr } = await sb.rpc("signup_join_with_invite", {
        p_invite_code: String(meta.lms_invite_code).trim().toUpperCase(),
        p_full_name: meta.lms_full_name || user.email,
        p_role: meta.lms_role,
        p_phone: meta.lms_phone || "",
        p_email: user.email
      });
      if (rpcErr) return { loaded: null, error: rpcErr.message };
      loaded = await this._loadProfileAndLibrary(user.id);
      return { loaded, error: null };
    }
    return { loaded: null, error: "Profile not found. Please delete this old user in Supabase Users and Sign Up fresh." };
  },

  async restoreSession() {
    const sb = this.initClient();
    if (!sb) return null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session || !session.user) return null;

    const { loaded } = await this._ensureProfileFromMetadata(session.user);
    if (!loaded || loaded.profile.status !== "approved") {
      await sb.auth.signOut();
      return null;
    }
    await this.hydrateAllTables();
    return this.toAppSession();
  },

  async _loadProfileAndLibrary(userId) {
    const sb = this.initClient();
    const { data: profile, error: pErr } = await sb
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    if (pErr || !profile) {
      if (pErr && pErr.code !== "PGRST116") {
        this._lastProfileError = pErr.message;
      }
      return null;
    }
    this._lastProfileError = null;

    const { data: library } = await sb
      .from("libraries")
      .select("*")
      .eq("id", profile.library_id)
      .single();

    this.profile = profile;
    this.library = library || null;
    return { profile, library };
  },

  toAppSession() {
    if (!this.profile) return null;
    return {
      id: this.profile.id,
      libraryId: this.profile.library_id,
      username: this.profile.email,
      name: this.profile.full_name,
      role: this.mapDbRoleToUi(this.profile.role),
      dbRole: this.profile.role,
      email: this.profile.email,
      phone: this.profile.phone || "",
      libraryName: this.library?.name || "Rabindranath Tagore Library",
      assignedShiftIds: this.profile.assigned_shift_ids || [],
      assignedShiftName: "",
      status: this.profile.status,
      createdAt: this.profile.created_at
    };
  },

  async login(identifier, password) {
    const sb = this.initClient();
    if (!sb) return null;

    const cleanId = String(identifier || "").trim();
    if (!cleanId || !password) {
      return { success: false, message: "Please enter your email or phone and password." };
    }

    // 1. Check 5-attempt lockout
    const { data: limitData } = await sb.rpc("check_login_rate_limit", { p_identifier: cleanId });
    if (limitData && limitData.locked) {
      return {
        success: false,
        message: "Account temporarily locked after 5 failed login attempts. Try again in 15 minutes."
      };
    }

    // 2. Resolve email if phone number was entered
    const { data: resolvedEmail } = await sb.rpc("resolve_login_email", { p_identifier: cleanId });
    const emailToUse = resolvedEmail || (cleanId.includes("@") ? cleanId.toLowerCase() : `${cleanId}@invalid.local`);

    const { data: authData, error: authErr } = await sb.auth.signInWithPassword({
      email: emailToUse,
      password
    });

    const deviceInfo = typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 140) : "";

    if (authErr || !authData?.user) {
      await sb.rpc("record_login_attempt", {
        p_identifier: cleanId,
        p_success: false,
        p_device_info: deviceInfo
      });
      // Generic error message without revealing whether the account exists
      return {
        success: false,
        message: "Invalid credentials. Please check your email/phone and password."
      };
    }

    const { loaded, error: metaErr } = await this._ensureProfileFromMetadata(authData.user);
    if (!loaded) {
      await sb.auth.signOut();
      return { success: false, message: metaErr || "Profile not found. Please sign up first or contact your administrator." };
    }

    if (loaded.profile.status === "pending") {
      await sb.auth.signOut();
      return {
        success: false,
        message: "Your account is pending approval by your Library Administrator."
      };
    }
    if (loaded.profile.status === "rejected") {
      await sb.auth.signOut();
      return {
        success: false,
        message: "Your staff access request was declined by the Library Administrator."
      };
    }

    await sb.rpc("record_login_attempt", {
      p_identifier: cleanId,
      p_success: true,
      p_device_info: deviceInfo
    });

    await this.hydrateAllTables();
    return { success: true, session: this.toAppSession() };
  },

  async sendEmailOtp(email) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(email || "").trim().toLowerCase();
    if (!clean || !clean.includes("@")) return { success: false, message: "Enter a valid email address." };
    const { error } = await sb.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true } });
    if (error) return { success: false, message: error.message };
    return { success: true, message: `OTP sent to ${clean}.` };
  },

  async verifyEmailOtp(email, token) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(email || "").trim().toLowerCase();
    const code = String(token || "").trim();
    if (!code) return { success: false, message: "Enter the email OTP code." };
    const { data, error } = await sb.auth.verifyOtp({ email: clean, token: code, type: "email" });
    if (error || !data?.user) return { success: false, message: error?.message || "Invalid email OTP." };
    return { success: true, message: "Email verified!" };
  },

  async sendPhoneOtp(phone) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(phone || "").replace(/[\s()-]/g, "").trim();
    if (!clean || clean.length < 8) return { success: false, message: "Enter a valid phone number with country code (e.g. +919876543210)." };
    const { error } = await sb.auth.signInWithOtp({ phone: clean, options: { shouldCreateUser: true } });
    if (error) return { success: false, message: error.message };
    return { success: true, message: `OTP sent to ${clean}.` };
  },

  async verifyPhoneOtp(phone, token) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(phone || "").replace(/[\s()-]/g, "").trim();
    const code = String(token || "").trim();
    if (!code) return { success: false, message: "Enter the phone OTP code." };
    const { data, error } = await sb.auth.verifyOtp({ phone: clean, token: code, type: "sms" });
    if (error || !data?.user) return { success: false, message: error?.message || "Invalid phone OTP." };
    return { success: true, message: "Phone verified!" };
  },

  async sendLoginOtp(identifier) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(identifier || "").trim();
    if (!clean) return { success: false, message: "Enter your email or phone number." };

    if (clean.includes("@")) {
      const { error } = await sb.auth.signInWithOtp({ email: clean.toLowerCase(), options: { shouldCreateUser: false } });
      if (error) return { success: false, message: error.message };
      return { success: true, channel: "email", target: clean.toLowerCase(), message: `Login OTP sent to ${clean.toLowerCase()}.` };
    }

    const { data: resolvedEmail } = await sb.rpc("resolve_login_email", { p_identifier: clean });
    if (resolvedEmail) {
      const { error } = await sb.auth.signInWithOtp({ email: resolvedEmail, options: { shouldCreateUser: false } });
      if (error) return { success: false, message: error.message };
      return { success: true, channel: "email", target: resolvedEmail, message: `Login OTP sent to your registered email.` };
    }

    const cleanPhone = clean.replace(/[\s()-]/g, "");
    const { error } = await sb.auth.signInWithOtp({ phone: cleanPhone, options: { shouldCreateUser: false } });
    if (error) return { success: false, message: error.message };
    return { success: true, channel: "sms", target: cleanPhone, message: `Login OTP sent to ${cleanPhone}.` };
  },

  async verifyLoginOtp(identifier, token) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Supabase Cloud is not configured." };
    const clean = String(identifier || "").trim();
    const code = String(token || "").trim();
    if (!clean || !code) return { success: false, message: "Enter your email/phone and the 6-digit OTP." };

    let verifyRes;
    if (clean.includes("@")) {
      verifyRes = await sb.auth.verifyOtp({ email: clean.toLowerCase(), token: code, type: "email" });
    } else {
      const { data: resolvedEmail } = await sb.rpc("resolve_login_email", { p_identifier: clean });
      if (resolvedEmail) {
        verifyRes = await sb.auth.verifyOtp({ email: resolvedEmail, token: code, type: "email" });
      } else {
        verifyRes = await sb.auth.verifyOtp({ phone: clean.replace(/[\s()-]/g, ""), token: code, type: "sms" });
      }
    }

    const { data: authData, error: authErr } = verifyRes;
    if (authErr || !authData?.user) {
      return { success: false, message: authErr?.message || "Invalid or expired OTP code." };
    }

    const { loaded, error: metaErr } = await this._ensureProfileFromMetadata(authData.user);
    if (!loaded) {
      await sb.auth.signOut();
      return { success: false, message: metaErr || "Profile not found. Please sign up first." };
    }
    if (loaded.profile.status === "pending") {
      await sb.auth.signOut();
      return { success: false, message: "Your account is pending approval by your Library Administrator." };
    }
    if (loaded.profile.status === "rejected") {
      await sb.auth.signOut();
      return { success: false, message: "Your staff access request was declined by the Library Administrator." };
    }

    await this.hydrateAllTables();
    return { success: true, session: this.toAppSession() };
  },

  async register({ fullName, email, phone, role, password, confirmPassword, libraryName, inviteCode }) {
    const sb = this.initClient();
    if (!sb) return null;

    if (!fullName || !email || !phone || !password) {
      return { success: false, message: "Full name, email, phone number, and password are required." };
    }
    if (password.length < 8) {
      return { success: false, message: "Password must be at least 8 characters long." };
    }
    if (confirmPassword && password !== confirmPassword) {
      return { success: false, message: "Passwords do not match." };
    }

    const dbRole = this.mapUiRoleToDb(role);
    if (dbRole !== "admin" && !/^[A-Za-z0-9]{8}$/.test(String(inviteCode || "").trim())) {
      return { success: false, message: "Please enter a valid 8-character library invite code." };
    }

    // If user already authenticated via OTP verification during sign-up, update password & metadata instead of re-signing up
    const { data: existingSessData } = await sb.auth.getSession();
    let authData = existingSessData?.session ? { user: existingSessData.session.user, session: existingSessData.session } : null;

    if (authData?.session) {
      const { data: updData, error: updErr } = await sb.auth.updateUser({
        password,
        data: {
          lms_role: dbRole,
          lms_full_name: fullName,
          lms_phone: phone || "",
          lms_library_name: libraryName || "",
          lms_invite_code: dbRole === "admin" ? "" : String(inviteCode || "").trim().toUpperCase()
        }
      });
      if (updErr) return { success: false, message: updErr.message };
      if (updData?.user) authData.user = updData.user;
    } else {
      const { data: signData, error: signErr } = await sb.auth.signUp({
        email: String(email).trim().toLowerCase(),
        password,
        options: {
          data: {
            lms_role: dbRole,
            lms_full_name: fullName,
            lms_phone: phone || "",
            lms_library_name: libraryName || "",
            lms_invite_code: dbRole === "admin" ? "" : String(inviteCode || "").trim().toUpperCase()
          }
        }
      });
      if (signErr || !signData?.user) {
        return { success: false, message: signErr?.message || "Unable to register account." };
      }
      authData = signData;
    }

    // If Supabase email confirmation is enabled and no session yet
    if (!authData.session) {
      return {
        success: true,
        pendingEmailConfirmation: true,
        message: "Check your email to confirm your account before signing in."
      };
    }

    try {
      const alreadyExists = await this._loadProfileAndLibrary(authData.user.id);
      if (alreadyExists) {
        await sb.auth.signOut();
        return {
          success: false,
          message: "An account with this email already exists. Please use Sign In (or Login with OTP)."
        };
      }

      if (dbRole === "admin") {
        const { error: rpcErr } = await sb.rpc("signup_create_library_and_profile", {
          p_library_name: libraryName || `${fullName}'s Library`,
          p_full_name: fullName,
          p_phone: phone || "",
          p_email: email
        });
        if (rpcErr) throw rpcErr;
      } else {
        const { error: rpcErr } = await sb.rpc("signup_join_with_invite", {
          p_invite_code: String(inviteCode).trim().toUpperCase(),
          p_full_name: fullName,
          p_role: dbRole,
          p_phone: phone || "",
          p_email: email
        });
        if (rpcErr) throw rpcErr;

        // Staff accounts start as pending until Admin approves
        await sb.auth.signOut();
        return {
          success: true,
          pendingApproval: true,
          message: "Account created! Your Library Administrator must approve your account before your first login."
        };
      }

      await this._loadProfileAndLibrary(authData.user.id);
      await this.hydrateAllTables();
      return { success: true, session: this.toAppSession() };
    } catch (err) {
      await sb.auth.signOut();
      return { success: false, message: err.message || "Could not complete library setup." };
    }
  },

  async forgotPassword(email) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Cloud authentication not configured." };
    const { error } = await sb.auth.resetPasswordForEmail(String(email).trim().toLowerCase(), {
      redirectTo: window.location.origin
    });
    if (error) return { success: false, message: "Unable to send reset email right now." };
    return {
      success: true,
      message: "If an account exists for that email, a password reset link has been sent."
    };
  },

  async changePasswordWithOld(oldPassword, newPassword) {
    const sb = this.initClient();
    if (!sb) return { success: false, message: "Cloud authentication not configured." };
    if (!oldPassword) return { success: false, message: "Please enter your current / old password." };
    if (!newPassword || newPassword.length < 8) {
      return { success: false, message: "New password must be at least 8 characters long." };
    }
    const email = this.profile?.email || (await sb.auth.getUser())?.data?.user?.email;
    if (!email) return { success: false, message: "Active user email not found." };

    const { error: verifyErr } = await sb.auth.signInWithPassword({ email, password: oldPassword });
    if (verifyErr) {
      return { success: false, message: "Current / old password is incorrect." };
    }

    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return { success: false, message: error.message || "Unable to update password." };
    return { success: true, message: "Password updated! Use your new password on all devices." };
  },

  async logout(allDevices = false) {
    const sb = this.initClient();
    if (sb) {
      await sb.auth.signOut({ scope: allDevices ? "global" : "local" });
    }
    this.profile = null;
    this.library = null;
    this.invites = [];
    this.staffProfiles = [];
    this.loginHistory = [];
  },

  async hydrateAllTables() {
    const sb = this.initClient();
    if (!sb || !this.profile) return;
    const libId = this.profile.library_id;

    const [
      shiftsRes,
      studentsRes,
      stuShiftsRes,
      attRes,
      feesRes,
      booksRes,
      loansRes,
      waitRes
    ] = await Promise.all([
      sb.from("shifts").select("*").eq("library_id", libId).order("created_at", { ascending: true }),
      sb.from("students").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
      sb.from("student_shifts").select("*").eq("library_id", libId),
      sb.from("attendance").select("*").eq("library_id", libId),
      sb.from("fee_records").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
      sb.from("books").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
      sb.from("book_loans").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
      sb.from("waiting_list").select("*").eq("library_id", libId).order("created_at", { ascending: true })
    ]);

    const shiftMapByStu = {};
    (stuShiftsRes.data || []).forEach(row => {
      if (!shiftMapByStu[row.student_id]) shiftMapByStu[row.student_id] = [];
      shiftMapByStu[row.student_id].push(row.shift_id);
    });

    const shifts = (shiftsRes.data || []).map(r => ({
      id: r.id,
      name: r.name,
      startTime: r.start_time,
      endTime: r.end_time,
      durationHours: Number(r.duration_hours) || 6,
      fee: Number(r.fee) || 800,
      color: r.color || "#3b82f6"
    }));

    const students = (studentsRes.data || []).map(r => ({
      id: r.id,
      rollNo: r.roll_no,
      name: r.name,
      phone: r.phone || "",
      whatsapp: r.whatsapp || "",
      email: r.email || "",
      address: r.address || "",
      parentsName: r.parents_name || "",
      parentsPhone: r.parents_phone || "",
      enrolledDate: r.enrolled_date,
      admissionDate: r.enrolled_date,
      shiftIds: shiftMapByStu[r.id] || [],
      seatNumber: r.seat_number || "",
      feeAmount: Number(r.fee_amount) || 800,
      feeStatus: r.fee_status,
      dueDate: r.due_date,
      lastPaymentReceiptNo: r.last_payment_receipt_no || "",
      lastPaymentDate: r.last_payment_date,
      paymentMode: r.payment_mode || "",
      idProof: r.id_proof || "",
      status: r.status,
      avatarColor: r.avatar_color || "#171717"
    }));

    const attendanceByDate = {};
    (attRes.data || []).forEach(r => {
      if (!attendanceByDate[r.date]) attendanceByDate[r.date] = [];
      attendanceByDate[r.date].push({
        studentId: r.student_id,
        status: r.status,
        entryTime: r.entry_time || "",
        exitTime: r.exit_time || "",
        notes: r.notes || "",
        markedAt: r.marked_at
      });
    });

    const feeRecords = (feesRes.data || []).map(r => ({
      id: r.id,
      receiptNo: r.receipt_no,
      studentId: r.student_id,
      studentName: r.student_name,
      rollNo: r.roll_no,
      shiftName: r.shift_name,
      seatNumber: r.seat_number,
      amount: Number(r.amount) || 0,
      paymentMode: r.payment_mode,
      paymentDate: r.payment_date,
      nextDueDate: r.next_due_date,
      notes: r.notes || ""
    }));

    const books = (booksRes.data || []).map(r => ({
      id: r.id,
      bookCode: r.book_code,
      title: r.title,
      author: r.author,
      category: r.category || "General",
      isbn: r.isbn || "",
      shelfLocation: r.shelf_location,
      totalCopies: Number(r.total_copies) || 1,
      qrPayload: r.qr_payload || "",
      createdAt: r.created_at
    }));

    const bookIssues = (loansRes.data || []).map(r => ({
      id: r.id,
      bookId: r.book_id,
      bookCode: r.book_code,
      bookTitle: r.book_title,
      shelfLocation: r.shelf_location,
      studentId: r.student_id,
      studentName: r.student_name,
      studentPhone: r.student_phone,
      studentWhatsapp: r.student_whatsapp,
      issueDate: r.issue_date,
      durationDays: Number(r.duration_days) || 7,
      dueDate: r.due_date,
      returnDate: r.return_date,
      status: r.status,
      lateFinePaid: Number(r.late_fine_paid) || 0,
      overdueDaysAtReturn: Number(r.overdue_days_at_return) || 0,
      notes: r.notes || ""
    }));

    const bookWaitlist = (waitRes.data || []).map(r => ({
      id: r.id,
      bookId: r.book_id,
      bookCode: r.book_code,
      bookTitle: r.book_title,
      studentId: r.student_id,
      studentName: r.student_name,
      studentPhone: r.student_phone,
      studentWhatsapp: r.student_whatsapp,
      requestedDurationDays: Number(r.requested_duration_days) || 7,
      requestedAt: r.requested_at,
      expectedAvailableDate: r.expected_available_date,
      status: r.status,
      notifiedAt: r.notified_at,
      notes: r.notes || ""
    }));

    const settings = {
      libraryName: this.library?.name || "Rabindranath Tagore Library",
      totalSeats: Number(this.library?.seat_capacity) || 40,
      currency: this.library?.currency || "₹",
      upiId: this.library?.upi_id || "",
      contactPhone: this.library?.contact_phone || "",
      address: this.library?.address || "",
      lateFeeDays: Number(this.library?.late_fee_days) || 1,
      lateFeeAmount: Number(this.library?.late_fee_amount ?? 10)
    };

    if (typeof StorageService !== "undefined") {
      StorageService._hydrateFromCloud({
        shifts,
        students,
        attendanceByDate,
        feeRecords,
        books,
        bookIssues,
        bookWaitlist,
        settings
      });
    }

    // Admin extras: invites, staff approvals, login history
    if (this.profile.role === "admin") {
      const [invRes, staffRes, histRes] = await Promise.all([
        sb.from("invite_codes").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
        sb.from("profiles").select("*").eq("library_id", libId).order("created_at", { ascending: false }),
        sb.from("login_history").select("*").eq("library_id", libId).order("created_at", { ascending: false }).limit(50)
      ]);
      this.invites = invRes.data || [];
      this.staffProfiles = staffRes.data || [];
      this.loginHistory = histRes.data || [];
    }
  },

  async generateInviteCode() {
    const sb = this.initClient();
    const { data, error } = await sb.rpc("generate_library_invite");
    if (error) throw new Error(error.message);
    await this.hydrateAllTables();
    return Array.isArray(data) ? data[0] : data;
  },

  async revokeInviteCode(inviteId) {
    const sb = this.initClient();
    const { error } = await sb
      .from("invite_codes")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", inviteId);
    if (error) throw new Error(error.message);
    await this.hydrateAllTables();
  },

  async updateStaffApproval(profileId, status) {
    const sb = this.initClient();
    const { error } = await sb.from("profiles").update({ status }).eq("id", profileId);
    if (error) throw new Error(error.message);
    await this.hydrateAllTables();
  },

  async updateMyAssignedShifts(shiftIds) {
    const sb = this.initClient();
    if (!sb || !this.profile) return;
    const { error } = await sb
      .from("profiles")
      .update({ assigned_shift_ids: shiftIds })
      .eq("id", this.profile.id);
    if (error) throw new Error(error.message);
    this.profile.assigned_shift_ids = shiftIds;
  },

  // Upload legacy localStorage data into the current cloud library_id
  async importLegacyLocalStorageToCloud() {
    const sb = this.initClient();
    if (!sb || !this.profile) throw new Error("Not signed in to cloud.");
    const libId = this.profile.library_id;

    const legacyStudents = JSON.parse(localStorage.getItem("apex_students_v3") || "[]");
    const legacyShifts = JSON.parse(localStorage.getItem("apex_shifts_v3") || "[]");
    const legacyBooks = JSON.parse(localStorage.getItem("rtl_books_v1") || "[]");

    if (legacyStudents.length === 0 && legacyBooks.length === 0) {
      throw new Error("No legacy localStorage students or books found in this browser.");
    }

    const shiftIdMap = {};
    for (const sh of legacyShifts) {
      const { data } = await sb
        .from("shifts")
        .insert({
          library_id: libId,
          name: sh.name,
          start_time: sh.startTime,
          end_time: sh.endTime,
          duration_hours: sh.durationHours || 6,
          fee: sh.fee || 800,
          color: sh.color || "#3b82f6"
        })
        .select("id")
        .single();
      if (data?.id) shiftIdMap[sh.id] = data.id;
    }

    for (const s of legacyStudents) {
      const { data: stu } = await sb
        .from("students")
        .insert({
          library_id: libId,
          roll_no: s.rollNo || "IMP-01",
          name: s.name,
          phone: s.phone || "",
          whatsapp: s.whatsapp || "",
          email: s.email || "",
          address: s.address || "",
          parents_name: s.parentsName || "",
          parents_phone: s.parentsPhone || "",
          enrolled_date: s.enrolledDate || new Date().toISOString().split("T")[0],
          seat_number: s.seatNumber || "",
          fee_amount: s.feeAmount || 800,
          fee_status: s.feeStatus || "Unpaid",
          due_date: s.dueDate || null,
          last_payment_receipt_no: s.lastPaymentReceiptNo || "",
          status: s.status || "Active"
        })
        .select("id")
        .single();

      if (stu?.id && Array.isArray(s.shiftIds)) {
        const rows = s.shiftIds
          .map(oldId => shiftIdMap[oldId])
          .filter(Boolean)
          .map(newShiftId => ({ student_id: stu.id, shift_id: newShiftId, library_id: libId }));
        if (rows.length > 0) await sb.from("student_shifts").insert(rows);
      }
    }

    for (const b of legacyBooks) {
      await sb.from("books").insert({
        library_id: libId,
        book_code: b.bookCode || "RTL-IMP",
        title: b.title,
        author: b.author || "Unknown",
        category: b.category || "General",
        isbn: b.isbn || "",
        shelf_location: b.shelfLocation || "Shelf A-1",
        total_copies: b.totalCopies || 1,
        qr_payload: b.qrPayload || ""
      });
    }

    await this.hydrateAllTables();
    return { studentsImported: legacyStudents.length, booksImported: legacyBooks.length };
  }
};
