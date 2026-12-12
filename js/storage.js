// LocalStorage Data Access Layer for Rabindranath Tagore Library & Seat Management System

const STORAGE_KEYS = {
  STUDENTS: "apex_students_v3",
  SHIFTS: "apex_shifts_v3",
  ATTENDANCE: "apex_attendance_v3",
  FEE_RECORDS: "apex_fee_records_v3",
  SETTINGS: "apex_settings_v3",
  AUTH_SESSION: "apex_auth_session_v3",
  ACCOUNTS: "apex_admin_accounts_v3",
  BOOKS: "rtl_books_v1",
  BOOK_ISSUES: "rtl_book_issues_v1",
  BOOK_WAITLIST: "rtl_book_waitlist_v1"
};

const DEFAULT_ACCOUNTS = [
  {
    username: "admin",
    password: "admin123",
    name: "Tagore Library Admin",
    role: "Super Admin",
    email: "admin@tagorelibrary.com",
    libraryCode: "1001",
    workspaceOwner: "admin"
  }
];

const StorageService = {
  _suppressDbWrite: false,
  _demoMem: {},

  _isDemo() {
    return typeof window !== "undefined" && Boolean(window.__LMS_DEMO_MODE__);
  },

  _storeGet(key) {
    if (this._isDemo()) {
      return Object.prototype.hasOwnProperty.call(this._demoMem, key) ? this._demoMem[key] : null;
    }
    return localStorage.getItem(key);
  },

  _storeSet(key, val) {
    if (this._isDemo()) {
      this._demoMem[key] = String(val);
      return;
    }
    localStorage.setItem(key, val);
  },

  _storeRemove(key) {
    if (this._isDemo()) {
      delete this._demoMem[key];
      return;
    }
    localStorage.removeItem(key);
  },

  enterDemoMode(role = "Library Administrator") {
    if (typeof window !== "undefined") window.__LMS_DEMO_MODE__ = true;
    this._demoMem = {};
    const shifts = typeof DEFAULT_SHIFTS !== "undefined" ? DEFAULT_SHIFTS : [];
    const firstShift = shifts[0] || null;
    const isAdmin = this.isAdminRole(role);
    const isShift = role === "Shift Incharge";
    const demoSession = {
      id: `demo_${role.toLowerCase().replace(/[^a-z]/g, "_")}`,
      username: isAdmin ? "demo_admin" : (isShift ? "demo_incharge" : "demo_staff"),
      name: isAdmin ? "Demo Administrator" : (isShift ? "Demo Shift Incharge" : "Demo Hall Staff"),
      role,
      email: isAdmin ? "admin@demo.library" : (isShift ? "shift@demo.library" : "staff@demo.library"),
      phone: "+91 98765 00000",
      libraryCode: "DEMO",
      workspaceOwner: "demo",
      assignedShiftIds: isShift && firstShift ? [firstShift.id] : [],
      assignedShiftId: isShift && firstShift ? firstShift.id : null,
      assignedShiftName: isShift && firstShift ? firstShift.name : "",
      isDemo: true
    };
    this._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(demoSession));
    this.initUserWorkspace(demoSession);
    return demoSession;
  },

  _hasServerApi() {
    if (this._isDemo()) return false;
    return (
      typeof window !== "undefined" &&
      typeof XMLHttpRequest !== "undefined" &&
      window.location &&
      (window.location.protocol === "http:" || window.location.protocol === "https:")
    );
  },

  _apiSync(method, url, payload = null) {
    if (!this._hasServerApi()) return null;
    try {
      const xhr = new XMLHttpRequest();
      xhr.open(method, url, false);
      if (payload !== null) {
        xhr.setRequestHeader("Content-Type", "application/json");
      }
      xhr.send(payload !== null ? JSON.stringify(payload) : null);
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      return { ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data };
    } catch {
      return null;
    }
  },

  _apiAsync(method, url, payload = null) {
    if (!this._hasServerApi() || typeof fetch !== "function") return;
    try {
      const opts = { method, keepalive: true };
      if (payload !== null) {
        opts.headers = { "Content-Type": "application/json" };
        opts.body = JSON.stringify(payload);
      }
      fetch(url, opts).catch(() => {});
    } catch {
      // Fallback gracefully to localStorage when offline
    }
  },

  _syncAccountsFromServer() {
    const res = this._apiSync("GET", "/api/accounts");
    if (res && res.ok && res.data && Array.isArray(res.data.accounts)) {
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(res.data.accounts));
      return true;
    }
    return false;
  },

  getServerInfo() {
    const res = this._apiSync("GET", "/api/server-info");
    if (res && res.ok && res.data && res.data.lanUrl) {
      return res.data;
    }
    return null;
  },

  _hydrateWorkspaceFromServer(username) {
    const cleanUser = String(username || "admin").trim().toLowerCase() || "admin";
    const res = this._apiSync("GET", `/api/workspace?username=${encodeURIComponent(cleanUser)}`);
    if (res && res.ok && res.data && res.data.data) {
      const entries = res.data.data;
      this._suppressDbWrite = true;
      try {
        Object.keys(entries).forEach(baseKey => {
          StorageService._storeSet(this._keyForUser(cleanUser, baseKey), entries[baseKey]);
        });
      } finally {
        this._suppressDbWrite = false;
      }
      return true;
    }
    return false;
  },

  isAdminRole(role) {
    return role === "Library Administrator" || role === "Super Admin";
  },

  _generateUniqueLibraryCode(accounts) {
    const used = new Set((accounts || []).map(a => String(a.libraryCode || "")).filter(Boolean));
    for (let i = 0; i < 200; i++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!used.has(code)) return code;
    }
    return String(Math.floor(1000 + Math.random() * 9000));
  },

  init() {
    this._syncAccountsFromServer();
    if (!StorageService._storeGet(STORAGE_KEYS.ACCOUNTS)) {
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
    }
    this._ensureAdminCodesInAccounts();
    this._refreshActiveSessionFromAccounts();
    const session = this.getAuthSession();
    if (session && session.username) {
      this._hydrateWorkspaceFromServer(session.workspaceOwner || session.username);
    }
    this.initUserWorkspace(session);
  },

  _ensureAdminCodesInAccounts() {
    const accounts = this.getAccounts();
    let changed = false;
    accounts.forEach(acc => {
      if (this.isAdminRole(acc.role) && !acc.libraryCode) {
        acc.libraryCode = acc.username.toLowerCase() === "admin" ? "1001" : this._generateUniqueLibraryCode(accounts);
        acc.workspaceOwner = acc.workspaceOwner || acc.username.toLowerCase();
        changed = true;
      }
    });
    if (changed) {
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    }
  },

  _refreshActiveSessionFromAccounts() {
    const session = this.getAuthSession();
    if (!session || !session.username) return;
    const matched = this.getAccounts().find(
      a => a.username && a.username.toLowerCase() === session.username.toLowerCase()
    );
    if (matched) {
      let updated = false;
      if (matched.libraryCode && session.libraryCode !== matched.libraryCode) {
        session.libraryCode = matched.libraryCode;
        updated = true;
      }
      if (matched.workspaceOwner && session.workspaceOwner !== matched.workspaceOwner) {
        session.workspaceOwner = matched.workspaceOwner;
        updated = true;
      }
      const matchedIds = Array.isArray(matched.assignedShiftIds)
        ? matched.assignedShiftIds
        : (matched.assignedShiftId ? [matched.assignedShiftId] : []);
      const sessIds = Array.isArray(session.assignedShiftIds) ? session.assignedShiftIds : [];
      if (JSON.stringify(matchedIds) !== JSON.stringify(sessIds)) {
        session.assignedShiftIds = matchedIds;
        session.assignedShiftId = matchedIds[0] || "";
        session.assignedShiftName = matched.assignedShiftName || "";
        updated = true;
      }
      if (updated) {
        StorageService._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
      }
    }
  },

  getCurrentUsername() {
    const session = this.getAuthSession();
    if (session && session.workspaceOwner) {
      return String(session.workspaceOwner).trim().toLowerCase();
    }
    return session && session.username ? String(session.username).trim().toLowerCase() : "admin";
  },

  getLoggedInUsername() {
    const session = this.getAuthSession();
    return session && session.username ? String(session.username).trim().toLowerCase() : "admin";
  },

  getAssignedShiftIds() {
    const session = this.getAuthSession();
    if (session && session.role === "Shift Incharge") {
      if (Array.isArray(session.assignedShiftIds)) return session.assignedShiftIds;
      return session.assignedShiftId ? [session.assignedShiftId] : [];
    }
    return null;
  },

  studentInAssignedShifts(student, assignedShiftIds) {
    if (!assignedShiftIds) return true;
    return assignedShiftIds.some(shId => this.studentEnrolledInShift(student, shId));
  },

  updateShiftInchargeAssignments(shiftIds) {
    const session = this.getAuthSession();
    if (!session) return { success: false, message: "Not logged in." };
    const cleanIds = Array.isArray(shiftIds) ? shiftIds.map(s => String(s).trim()).filter(Boolean) : [];
    if (cleanIds.length === 0) {
      return { success: false, message: "Please select at least one shift." };
    }
    const allShifts = this.getShifts();
    const names = cleanIds
      .map(id => {
        const sh = allShifts.find(s => s.id === id);
        return sh ? sh.name : id;
      })
      .join(", ");

    if (this._isCloudMode()) {
      CloudService.updateMyAssignedShifts(cleanIds).catch(() => {});
      return { success: true, assignedShiftIds: cleanIds, assignedShiftName: names };
    }

    const cleanUser = session.username.toLowerCase();
    const apiRes = this._apiSync("POST", "/api/accounts/update-shifts", {
      username: cleanUser,
      assignedShiftIds: cleanIds,
      assignedShiftName: names
    });

    if (apiRes && apiRes.data) {
      if (!apiRes.ok || !apiRes.data.success) {
        return { success: false, message: apiRes.data.message || "Failed to update shifts." };
      }
      this._syncAccountsFromServer();
    } else {
      const accounts = this.getAccounts();
      accounts.forEach(acc => {
        if (acc.username.toLowerCase() === cleanUser) {
          acc.assignedShiftIds = cleanIds;
          acc.assignedShiftId = cleanIds[0] || "";
          acc.assignedShiftName = names;
        }
      });
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    }

    session.assignedShiftIds = cleanIds;
    session.assignedShiftId = cleanIds[0] || "";
    session.assignedShiftName = names;
    StorageService._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
    return { success: true, assignedShiftIds: cleanIds, assignedShiftName: names };
  },

  getShiftsByLibraryCode(code) {
    const cleanCode = String(code || "").trim();
    if (!/^\d{4}$/.test(cleanCode)) {
      return { success: false, shifts: [], libraryName: "" };
    }
    const apiRes = this._apiSync("GET", `/api/workspace/shifts-by-code?code=${encodeURIComponent(cleanCode)}`);
    if (apiRes && apiRes.data) {
      if (!apiRes.ok || !apiRes.data.success) {
        return { success: false, shifts: [], libraryName: "" };
      }
      const shifts = Array.isArray(apiRes.data.shifts) && apiRes.data.shifts.length > 0
        ? apiRes.data.shifts
        : DEFAULT_SHIFTS;
      return { success: true, shifts, libraryName: apiRes.data.libraryName || "" };
    }
    const adminMatch = this.getAccounts().find(
      acc => String(acc.libraryCode || "") === cleanCode && this.isAdminRole(acc.role)
    );
    if (!adminMatch) {
      return { success: false, shifts: [], libraryName: "" };
    }
    let shifts = DEFAULT_SHIFTS;
    try {
      const owner = adminMatch.username.toLowerCase();
      const raw = StorageService._storeGet(this._keyForUser(owner, STORAGE_KEYS.SHIFTS));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) shifts = parsed;
      }
    } catch {}
    return { success: true, shifts, libraryName: adminMatch.libraryName || "" };
  },

  _keyForUser(user, baseKey) {
    if (user === "admin") return baseKey;
    return `rtl_u_${user}__${baseKey}`;
  },

  _key(baseKey) {
    return this._keyForUser(this.getCurrentUsername(), baseKey);
  },

  _cloudCache: {},

  _isCloudMode() {
    return typeof CloudService !== "undefined" && CloudService.isConfigured();
  },

  _hydrateFromCloud(payload) {
    this._suppressDbWrite = true;
    try {
      const flatAttendance = [];
      Object.keys(payload.attendanceByDate || {}).forEach(date => {
        (payload.attendanceByDate[date] || []).forEach(r => {
          flatAttendance.push({
            id: `${r.studentId}_${date}`,
            date,
            studentId: r.studentId,
            status: r.status,
            checkInTime: r.entryTime || "--:--",
            checkOutTime: r.exitTime || "--:--",
            notes: r.notes || ""
          });
        });
      });

      this._cloudCache[STORAGE_KEYS.SHIFTS] = JSON.stringify(payload.shifts || []);
      this._cloudCache[STORAGE_KEYS.STUDENTS] = JSON.stringify(payload.students || []);
      this._cloudCache[STORAGE_KEYS.ATTENDANCE] = JSON.stringify(flatAttendance);
      this._cloudCache[STORAGE_KEYS.FEE_RECORDS] = JSON.stringify(payload.feeRecords || []);
      this._cloudCache[STORAGE_KEYS.BOOKS] = JSON.stringify(payload.books || []);
      this._cloudCache[STORAGE_KEYS.BOOK_ISSUES] = JSON.stringify(payload.bookIssues || []);
      this._cloudCache[STORAGE_KEYS.BOOK_WAITLIST] = JSON.stringify(payload.bookWaitlist || []);
      this._cloudCache[STORAGE_KEYS.SETTINGS] = JSON.stringify(payload.settings || DEFAULT_SETTINGS);
    } finally {
      this._suppressDbWrite = false;
    }
  },

  _syncKeyToSupabase(baseKey, rawValue) {
    if (!this._isCloudMode() || !CloudService.profile) return;
    const sb = CloudService.initClient();
    const libId = CloudService.profile.library_id;
    let parsed;
    try {
      parsed = JSON.parse(rawValue);
    } catch {
      return;
    }

    const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || ""));
    const ensureUuid = (obj) => {
      if (!isUuid(obj.id)) obj.id = crypto.randomUUID();
      return obj.id;
    };

    if (baseKey === STORAGE_KEYS.SETTINGS) {
      sb.from("libraries").update({
        name: parsed.libraryName,
        address: parsed.address || "",
        upi_id: parsed.upiId || "",
        contact_phone: parsed.contactPhone || "",
        seat_capacity: Number(parsed.totalSeats) || 40,
        currency: parsed.currency || "₹",
        late_fee_days: Number(parsed.lateFeeDays) || 1,
        late_fee_amount: Number(parsed.lateFeeAmount ?? 10)
      }).eq("id", libId).then(() => {});
    } else if (baseKey === STORAGE_KEYS.SHIFTS) {
      const rows = (parsed || []).map(sh => ({
        id: ensureUuid(sh),
        library_id: libId,
        name: sh.name,
        start_time: sh.startTime,
        end_time: sh.endTime,
        duration_hours: Number(sh.durationHours) || 6,
        fee: Number(sh.fee) || 800,
        color: sh.color || "#3b82f6"
      }));
      sb.from("shifts").upsert(rows, { onConflict: "id" }).then(() => {});
    } else if (baseKey === STORAGE_KEYS.STUDENTS) {
      const stuRows = (parsed || []).map(s => ({
        id: ensureUuid(s),
        library_id: libId,
        roll_no: s.rollNo,
        name: s.name,
        phone: s.phone || "",
        whatsapp: s.whatsapp || "",
        email: s.email || "",
        address: s.address || "",
        parents_name: s.parentsName || "",
        parents_phone: s.parentsPhone || "",
        enrolled_date: s.enrolledDate || new Date().toISOString().split("T")[0],
        seat_number: s.seatNumber || "",
        fee_amount: Number(s.feeAmount) || 800,
        fee_status: s.feeStatus || "Unpaid",
        due_date: s.dueDate || null,
        last_payment_receipt_no: s.lastPaymentReceiptNo || "",
        last_payment_date: s.lastPaymentDate || null,
        payment_mode: s.paymentMode || "",
        id_proof: s.idProof || "",
        status: s.status || "Active",
        avatar_color: s.avatarColor || "#171717"
      }));
      const ssRows = [];
      (parsed || []).forEach(s => {
        (s.shiftIds || []).forEach(shId => {
          if (isUuid(shId)) ssRows.push({ student_id: s.id, shift_id: shId, library_id: libId });
        });
      });
      sb.from("students").upsert(stuRows, { onConflict: "id" }).then(() => {
        if (ssRows.length > 0) sb.from("student_shifts").upsert(ssRows, { onConflict: "student_id,shift_id" }).then(() => {});
      });
    } else if (baseKey === STORAGE_KEYS.ATTENDANCE) {
      const rows = (parsed || []).filter(a => isUuid(a.studentId)).map(a => ({
        library_id: libId,
        student_id: a.studentId,
        date: a.date,
        status: a.status,
        entry_time: a.checkInTime || "",
        exit_time: a.checkOutTime || "",
        notes: a.notes || ""
      }));
      if (rows.length > 0) {
        sb.from("attendance").upsert(rows, { onConflict: "library_id,student_id,date" }).then(() => {});
      }
    } else if (baseKey === STORAGE_KEYS.FEE_RECORDS) {
      const rows = (parsed || []).map(f => ({
        id: ensureUuid(f),
        library_id: libId,
        receipt_no: f.receiptNo || "",
        student_id: isUuid(f.studentId) ? f.studentId : null,
        student_name: f.studentName || "",
        roll_no: f.rollNo || "",
        shift_name: f.shiftName || "",
        seat_number: f.seatNumber || "",
        amount: Number(f.amount) || 0,
        payment_mode: f.paymentMode || "Cash",
        payment_date: f.paymentDate || new Date().toISOString().split("T")[0],
        next_due_date: f.nextDueDate || null,
        notes: f.notes || ""
      }));
      if (rows.length > 0) sb.from("fee_records").upsert(rows, { onConflict: "id" }).then(() => {});
    } else if (baseKey === STORAGE_KEYS.BOOKS) {
      const rows = (parsed || []).map(b => ({
        id: ensureUuid(b),
        library_id: libId,
        book_code: b.bookCode,
        title: b.title,
        author: b.author || "Unknown",
        category: b.category || "General",
        isbn: b.isbn || "",
        shelf_location: b.shelfLocation || "Shelf A-1",
        total_copies: Number(b.totalCopies) || 1,
        qr_payload: b.qrPayload || ""
      }));
      if (rows.length > 0) sb.from("books").upsert(rows, { onConflict: "id" }).then(() => {});
    } else if (baseKey === STORAGE_KEYS.BOOK_ISSUES) {
      const rows = (parsed || []).filter(i => isUuid(i.bookId)).map(i => ({
        id: ensureUuid(i),
        library_id: libId,
        book_id: i.bookId,
        book_code: i.bookCode || "",
        book_title: i.bookTitle || "",
        shelf_location: i.shelfLocation || "",
        student_id: isUuid(i.studentId) ? i.studentId : null,
        student_name: i.studentName || "",
        student_phone: i.studentPhone || "",
        student_whatsapp: i.studentWhatsapp || "",
        issue_date: i.issueDate || new Date().toISOString().split("T")[0],
        duration_days: Number(i.durationDays) || 7,
        due_date: i.dueDate,
        return_date: i.returnDate || null,
        status: i.status || "Issued",
        late_fine_paid: Number(i.lateFinePaid) || 0,
        overdue_days_at_return: Number(i.overdueDaysAtReturn) || 0,
        notes: i.notes || ""
      }));
      if (rows.length > 0) sb.from("book_loans").upsert(rows, { onConflict: "id" }).then(() => {});
    } else if (baseKey === STORAGE_KEYS.BOOK_WAITLIST) {
      const rows = (parsed || []).filter(w => isUuid(w.bookId)).map(w => ({
        id: ensureUuid(w),
        library_id: libId,
        book_id: w.bookId,
        book_code: w.bookCode || "",
        book_title: w.bookTitle || "",
        student_id: isUuid(w.studentId) ? w.studentId : null,
        student_name: w.studentName || "",
        student_phone: w.studentPhone || "",
        student_whatsapp: w.studentWhatsapp || "",
        requested_duration_days: Number(w.requestedDurationDays) || 7,
        requested_at: w.requestedAt || new Date().toISOString().split("T")[0],
        expected_available_date: w.expectedAvailableDate || null,
        status: w.status || "Waiting",
        notified_at: w.notifiedAt || null,
        notes: w.notes || ""
      }));
      if (rows.length > 0) sb.from("waiting_list").upsert(rows, { onConflict: "id" }).then(() => {});
    }
  },

  _getItem(baseKey) {
    if (this._isCloudMode()) {
      return this._cloudCache[baseKey] !== undefined ? this._cloudCache[baseKey] : null;
    }
    return StorageService._storeGet(this._key(baseKey));
  },

  _setItem(baseKey, value) {
    if (this._isCloudMode()) {
      this._cloudCache[baseKey] = String(value);
      if (!this._suppressDbWrite) {
        this._syncKeyToSupabase(baseKey, String(value));
      }
      return;
    }
    StorageService._storeSet(this._key(baseKey), value);
    if (!this._suppressDbWrite) {
      this._apiAsync("POST", "/api/workspace/set", {
        username: this.getCurrentUsername(),
        key: baseKey,
        value: String(value)
      });
    }
  },

  _removeItem(baseKey) {
    if (this._isCloudMode()) {
      delete this._cloudCache[baseKey];
      return;
    }
    StorageService._storeRemove(this._key(baseKey));
    if (!this._suppressDbWrite) {
      const user = this.getCurrentUsername();
      this._apiAsync(
        "DELETE",
        `/api/workspace?username=${encodeURIComponent(user)}&key=${encodeURIComponent(baseKey)}`
      );
    }
  },

  initUserWorkspace(accountInfo = null) {
    const user = this.getCurrentUsername();
    const isAdmin = user === "admin" || this._isDemo();

    if (isAdmin) {
      if (!this._getItem(STORAGE_KEYS.STUDENTS)) {
        this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(DEFAULT_STUDENTS));
      }
      if (!this._getItem(STORAGE_KEYS.SHIFTS)) {
        this._setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(DEFAULT_SHIFTS));
      }
      if (!this._getItem(STORAGE_KEYS.ATTENDANCE)) {
        this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(DEFAULT_ATTENDANCE));
      }
      if (!this._getItem(STORAGE_KEYS.FEE_RECORDS)) {
        this._setItem(STORAGE_KEYS.FEE_RECORDS, JSON.stringify(DEFAULT_FEE_RECORDS));
      }
      if (!this._getItem(STORAGE_KEYS.SETTINGS)) {
        this._setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
      } else {
        try {
          const stored = JSON.parse(this._getItem(STORAGE_KEYS.SETTINGS));
          let changed = false;
          if (stored && stored.libraryName && stored.libraryName.includes("Apex")) {
            stored.libraryName = DEFAULT_SETTINGS.libraryName;
            if (!stored.upiId || stored.upiId.includes("apex")) stored.upiId = DEFAULT_SETTINGS.upiId;
            changed = true;
          }
          if (stored && stored.lateFeeDays === undefined) {
            stored.lateFeeDays = DEFAULT_SETTINGS.lateFeeDays;
            changed = true;
          }
          if (stored && stored.lateFeeAmount === undefined) {
            stored.lateFeeAmount = DEFAULT_SETTINGS.lateFeeAmount;
            changed = true;
          }
          if (changed) {
            this._setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(stored));
          }
        } catch (e) {}
      }
      if (!this._getItem(STORAGE_KEYS.BOOKS) && typeof DEFAULT_BOOKS !== "undefined") {
        this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify(DEFAULT_BOOKS));
      }
      if (!this._getItem(STORAGE_KEYS.BOOK_ISSUES) && typeof DEFAULT_BOOK_ISSUES !== "undefined") {
        this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(DEFAULT_BOOK_ISSUES));
      }
      if (!this._getItem(STORAGE_KEYS.BOOK_WAITLIST) && typeof DEFAULT_BOOK_WAITLIST !== "undefined") {
        this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(DEFAULT_BOOK_WAITLIST));
      }
    } else {
      // Isolated personal dashboard workspace for signed-up accounts
      if (!this._getItem(STORAGE_KEYS.STUDENTS)) {
        this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.SHIFTS)) {
        this._setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(DEFAULT_SHIFTS));
      }
      if (!this._getItem(STORAGE_KEYS.ATTENDANCE)) {
        this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.FEE_RECORDS)) {
        this._setItem(STORAGE_KEYS.FEE_RECORDS, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.BOOKS)) {
        this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.BOOK_ISSUES)) {
        this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.BOOK_WAITLIST)) {
        this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify([]));
      }
      if (!this._getItem(STORAGE_KEYS.SETTINGS)) {
        const customLibraryName = accountInfo && accountInfo.libraryName
          ? accountInfo.libraryName
          : `${(accountInfo && accountInfo.name) || user}'s Library`;
        const userSettings = {
          ...DEFAULT_SETTINGS,
          libraryName: customLibraryName,
          contactPhone: (accountInfo && accountInfo.phone) || "",
          contactEmail: (accountInfo && accountInfo.email) || "",
          upiId: "",
          address: ""
        };
        this._setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(userSettings));
      }
    }
    this.refreshFeeOverdueStatus();
  },

  // Authentication & Session Management
  getAccounts() {
    try {
      return JSON.parse(StorageService._storeGet(STORAGE_KEYS.ACCOUNTS)) || DEFAULT_ACCOUNTS;
    } catch {
      return DEFAULT_ACCOUNTS;
    }
  },

  getDemoCredentials() {
    return {
      username: "admin",
      password: "admin123",
      role: "Super Admin",
      name: "Tagore Library Admin"
    };
  },

  getAuthSession() {
    if (this._isCloudMode()) {
      return CloudService.toAppSession();
    }
    try {
      const session = StorageService._storeGet(STORAGE_KEYS.AUTH_SESSION);
      if (!session) return null;
      return JSON.parse(session);
    } catch {
      return null;
    }
  },

  login(identifier, password) {
    const rawId = String(identifier || "").trim();
    const cleanId = rawId.toLowerCase();
    const cleanDigits = rawId.replace(/\D/g, "");
    const cleanPass = String(password || "").trim();

    if (!cleanId || !cleanPass) {
      return { success: false, message: "Please enter your username/email/phone and password." };
    }

    let matchedAccount = null;

    const apiRes = this._apiSync("POST", "/api/accounts/login", {
      identifier: rawId,
      password: cleanPass
    });

    if (apiRes && apiRes.data) {
      if (!apiRes.ok || !apiRes.data.success) {
        return {
          success: false,
          message: apiRes.data.message || "Invalid credentials! Check your username, email, or phone & password, or use demo 'admin' / 'admin123'."
        };
      }
      matchedAccount = apiRes.data.account;
      this._syncAccountsFromServer();
    } else {
      const accounts = this.getAccounts();
      matchedAccount = accounts.find(acc => {
        if (acc.password !== cleanPass) return false;
        const matchUsername = acc.username && acc.username.toLowerCase() === cleanId;
        const matchEmail = acc.email && acc.email.toLowerCase() === cleanId;
        const accDigits = acc.phone ? String(acc.phone).replace(/\D/g, "") : "";
        const matchPhone = acc.phone && (acc.phone.trim() === rawId || (cleanDigits.length >= 6 && accDigits === cleanDigits));
        return matchUsername || matchEmail || matchPhone;
      });
    }

    if (matchedAccount) {
      const session = {
        username: matchedAccount.username,
        name: matchedAccount.name,
        role: matchedAccount.role,
        email: matchedAccount.email,
        phone: matchedAccount.phone || "",
        libraryName: matchedAccount.libraryName || "",
        libraryCode: matchedAccount.libraryCode || "",
        workspaceOwner: matchedAccount.workspaceOwner || matchedAccount.username.toLowerCase(),
        assignedShiftIds: Array.isArray(matchedAccount.assignedShiftIds)
          ? matchedAccount.assignedShiftIds
          : (matchedAccount.assignedShiftId ? [matchedAccount.assignedShiftId] : []),
        assignedShiftId: matchedAccount.assignedShiftId || "",
        assignedShiftName: matchedAccount.assignedShiftName || "",
        createdAt: matchedAccount.createdAt || "",
        loginAt: new Date().toISOString()
      };
      StorageService._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
      this._hydrateWorkspaceFromServer(session.workspaceOwner);
      this.initUserWorkspace(matchedAccount);
      return { success: true, session };
    }

    return {
      success: false,
      message: "Invalid credentials! Check your username, email, or phone & password, or use demo 'admin' / 'admin123'."
    };
  },

  register(userData) {
    const name = String(userData.name || "").trim();
    const username = String(userData.username || "").trim();
    const email = String(userData.email || "").trim();
    const phone = String(userData.phone || "").trim();
    const libraryName = String(userData.libraryName || "").trim();
    const libraryCode = String(userData.libraryCode || "").trim();
    const assignedShiftId = String(userData.assignedShiftId || "").trim();
    const assignedShiftName = String(userData.assignedShiftName || "").trim();
    const role = String(userData.role || "Library Administrator").trim();
    const password = String(userData.password || "").trim();
    const confirmPassword = String(userData.confirmPassword || "").trim();

    if (!name || !username || !password) {
      return { success: false, message: "Please fill in all required fields (Name, Username, Password)." };
    }

    if (username.length < 3) {
      return { success: false, message: "Username must be at least 3 characters long." };
    }

    if (password.length < 4) {
      return { success: false, message: "Password must be at least 4 characters long." };
    }

    if (confirmPassword && password !== confirmPassword) {
      return { success: false, message: "Passwords do not match. Please re-enter." };
    }

    if (!this.isAdminRole(role) && !/^\d{4}$/.test(libraryCode)) {
      return { success: false, message: "Please enter the 4-digit Library Connect Code from your Library Administrator." };
    }

    let newAccount = null;
    const createdAt = new Date().toISOString();
    const apiRes = this._apiSync("POST", "/api/accounts/register", {
      name,
      username,
      email,
      phone,
      libraryName,
      libraryCode,
      role,
      password,
      createdAt
    });

    if (apiRes && apiRes.data) {
      if (!apiRes.ok || !apiRes.data.success) {
        return { success: false, message: apiRes.data.message || "Registration failed." };
      }
      newAccount = apiRes.data.account;
      this._syncAccountsFromServer();
    } else {
      const accounts = this.getAccounts();
      const cleanUser = username.toLowerCase();
      const cleanEmail = email.toLowerCase();
      const cleanPhoneDigits = phone.replace(/\D/g, "");
      const exists = accounts.some(acc => acc.username.toLowerCase() === cleanUser);
      if (exists) {
        return { success: false, message: `Username "${username}" already exists. Please choose a different username.` };
      }
      if (cleanEmail && accounts.some(acc => acc.email && acc.email.toLowerCase() === cleanEmail)) {
        return { success: false, message: `Email "${email}" is already registered to another account.` };
      }
      if (cleanPhoneDigits.length >= 6 && accounts.some(acc => acc.phone && String(acc.phone).replace(/\D/g, "") === cleanPhoneDigits)) {
        return { success: false, message: `Phone "${phone}" is already registered to another account.` };
      }

      let finalCode = "";
      let workspaceOwner = cleanUser;
      let finalLibraryName = libraryName || `${name}'s Library`;

      if (this.isAdminRole(role)) {
        finalCode = this._generateUniqueLibraryCode(accounts);
      } else {
        const adminMatch = accounts.find(
          acc => String(acc.libraryCode || "") === libraryCode && this.isAdminRole(acc.role)
        );
        if (!adminMatch) {
          return { success: false, message: `Invalid 4-digit Library Connect Code "${libraryCode}". Please check with your Library Administrator.` };
        }
        finalCode = libraryCode;
        workspaceOwner = adminMatch.username.toLowerCase();
        finalLibraryName = adminMatch.libraryName || finalLibraryName;
      }

      newAccount = {
        username: username,
        password: password,
        name: name,
        role: role,
        email: email || `${cleanUser}@tagorelibrary.com`,
        phone: phone,
        libraryName: finalLibraryName,
        libraryCode: finalCode,
        workspaceOwner: workspaceOwner,
        assignedShiftId: role === "Shift Incharge" ? assignedShiftId : "",
        assignedShiftName: role === "Shift Incharge" ? assignedShiftName : "",
        createdAt: createdAt
      };

      accounts.push(newAccount);
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    }

    // Automatically create authenticated session and connect to workspace
    const session = {
      username: newAccount.username,
      name: newAccount.name,
      role: newAccount.role,
      email: newAccount.email,
      phone: newAccount.phone,
      libraryName: newAccount.libraryName,
      libraryCode: newAccount.libraryCode || "",
      workspaceOwner: newAccount.workspaceOwner || newAccount.username.toLowerCase(),
      assignedShiftIds: Array.isArray(newAccount.assignedShiftIds) ? newAccount.assignedShiftIds : [],
      assignedShiftId: newAccount.assignedShiftId || "",
      assignedShiftName: newAccount.assignedShiftName || "",
      createdAt: newAccount.createdAt,
      loginAt: new Date().toISOString()
    };
    StorageService._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
    this._hydrateWorkspaceFromServer(session.workspaceOwner);
    this.initUserWorkspace(newAccount);

    return { success: true, account: newAccount, session };
  },

  regenerateLibraryCode() {
    const session = this.getAuthSession();
    if (!session || !this.isAdminRole(session.role)) {
      return { success: false, message: "Only Library Administrators can regenerate the 4-digit library code." };
    }
    if (this._isCloudMode()) {
      CloudService.updateMyAssignedShifts(cleanIds).catch(() => {});
      return { success: true, assignedShiftIds: cleanIds, assignedShiftName: names };
    }

    const cleanUser = session.username.toLowerCase();
    let newCode = "";

    const apiRes = this._apiSync("POST", "/api/accounts/regenerate-code", { username: cleanUser });
    if (apiRes && apiRes.data) {
      if (!apiRes.ok || !apiRes.data.success) {
        return { success: false, message: apiRes.data.message || "Failed to regenerate code." };
      }
      newCode = apiRes.data.libraryCode;
      this._syncAccountsFromServer();
    } else {
      const accounts = this.getAccounts();
      newCode = this._generateUniqueLibraryCode(accounts);
      accounts.forEach(acc => {
        if (acc.username.toLowerCase() === cleanUser || (acc.workspaceOwner || "").toLowerCase() === cleanUser) {
          acc.libraryCode = newCode;
        }
      });
      StorageService._storeSet(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    }

    session.libraryCode = newCode;
    StorageService._storeSet(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
    return { success: true, libraryCode: newCode };
  },

  getConnectedStaff() {
    const session = this.getAuthSession();
    if (!session) return [];
    const owner = (session.workspaceOwner || session.username || "").toLowerCase();
    return this.getAccounts().filter(
      acc => (acc.workspaceOwner || "").toLowerCase() === owner && acc.username.toLowerCase() !== owner
    );
  },

  logout() {
    StorageService._storeRemove(STORAGE_KEYS.AUTH_SESSION);
    return true;
  },

  // Refresh overdue status
  refreshFeeOverdueStatus() {
    const students = this.getStudents();
    const today = new Date().toISOString().split("T")[0];
    let changed = false;

    students.forEach(std => {
      if (std.feeStatus !== "Paid") {
        if (std.dueDate && std.dueDate < today) {
          if (std.feeStatus !== "Overdue") {
            std.feeStatus = "Overdue";
            changed = true;
          }
        }
      }
    });

    if (changed) {
      this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    }
  },

  // Settings
  getSettings() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.SETTINGS)) || DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  updateSettings(newSettings) {
    const current = this.getSettings();
    const updated = { ...current, ...newSettings };
    this._setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
    return updated;
  },

  setTotalSeats(seatCount) {
    const count = parseInt(seatCount, 10);
    if (isNaN(count) || count < 1) throw new Error("Seat count must be at least 1.");
    return this.updateSettings({ totalSeats: count });
  },

  getLateFeeRule() {
    const settings = this.getSettings();
    return {
      days: Math.max(1, parseInt(settings.lateFeeDays, 10) || 1),
      amount: Math.max(0, parseFloat(settings.lateFeeAmount !== undefined ? settings.lateFeeAmount : 10) || 0),
      currency: settings.currency || "₹"
    };
  },

  setLateFeeRule(days, amount) {
    const parsedDays = parseInt(days, 10);
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedDays) || parsedDays < 1) {
      throw new Error("Late fee days must be at least 1 day.");
    }
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      throw new Error("Late fee amount cannot be negative.");
    }
    return this.updateSettings({ lateFeeDays: parsedDays, lateFeeAmount: parsedAmount });
  },

  // Shifts
  getShifts() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.SHIFTS)) || [];
    } catch {
      return [];
    }
  },

  getShiftById(id) {
    return this.getShifts().find(s => s.id === id);
  },

  addShift(shiftData) {
    const shifts = this.getShifts();
    const newId = "SH-" + String(shifts.length + 1).padStart(2, "0");
    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4"];
    const randomColor = colors[shifts.length % colors.length];

    const newShift = {
      id: newId,
      name: shiftData.name.trim(),
      startTime: shiftData.startTime.trim(),
      endTime: shiftData.endTime.trim(),
      durationHours: parseFloat(shiftData.durationHours) || 6,
      fee: parseFloat(shiftData.fee) || 800,
      color: shiftData.color || randomColor
    };

    shifts.push(newShift);
    this._setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(shifts));
    return newShift;
  },

  deleteShift(shiftId) {
    const students = this.getStudents().filter(s => this.studentEnrolledInShift(s, shiftId) && s.status === "Active");
    if (students.length > 0) {
      throw new Error(`Cannot delete shift: ${students.length} student(s) are currently enrolled in this shift.`);
    }

    const shifts = this.getShifts().filter(s => s.id !== shiftId);
    if (shifts.length === 0) {
      throw new Error("At least one shift must remain in the system.");
    }
    this._setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(shifts));
    if (this._isCloudMode()) CloudService.initClient().from("shifts").delete().eq("id", shiftId).then(() => {});
    return true;
  },

  // Students
  getStudents() {
    try {
      const raw = JSON.parse(this._getItem(STORAGE_KEYS.STUDENTS)) || [];
      // Normalize shiftIds array for backwards compatibility
      return raw.map(s => {
        let shiftIds = s.shiftIds;
        if (!Array.isArray(shiftIds)) {
          shiftIds = s.shiftId ? [s.shiftId] : [];
        }
        return {
          ...s,
          shiftIds: shiftIds
        };
      });
    } catch {
      return [];
    }
  },

  getStudentById(id) {
    return this.getStudents().find(s => s.id === id);
  },

  studentEnrolledInShift(student, shiftId) {
    if (!student || !student.shiftIds) return false;
    return student.shiftIds.includes(shiftId);
  },

  getShiftNamesForStudent(student) {
    const shifts = this.getShifts();
    const ids = student.shiftIds || (student.shiftId ? [student.shiftId] : []);
    const names = ids.map(id => {
      const sh = shifts.find(s => s.id === id);
      return sh ? sh.name : id;
    });
    return names.join(", ") || "No Shift";
  },

  _normalizeSeatKey(seatNumber) {
    const raw = String(seatNumber || "").trim().toLowerCase();
    if (!raw) return "";
    if (/^\d+$/.test(raw)) return String(parseInt(raw, 10));
    return raw;
  },

  _parseTimeToMinutes(timeStr) {
    const m = String(timeStr || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!m) return null;
    let hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    const mer = m[3] ? m[3].toUpperCase() : "";
    if (mer === "PM" && hh !== 12) hh += 12;
    if (mer === "AM" && hh === 12) hh = 0;
    return hh * 60 + mm;
  },

  _shiftsOverlap(shA, shB) {
    if (!shA || !shB) return false;
    if (shA.id === shB.id) return true;
    const sA = this._parseTimeToMinutes(shA.startTime);
    const eA = this._parseTimeToMinutes(shA.endTime);
    const sB = this._parseTimeToMinutes(shB.startTime);
    const eB = this._parseTimeToMinutes(shB.endTime);
    if (sA === null || eA === null || sB === null || eB === null) return false;
    const endA = eA <= sA ? eA + 1440 : eA;
    const endB = eB <= sB ? eB + 1440 : eB;
    return sA < endB && sB < endA;
  },

  findSeatConflict(seatNumber, shiftIds, excludeStudentId = null) {
    const cleanSeat = this._normalizeSeatKey(seatNumber);
    if (!cleanSeat) return null;
    const targetShiftIds = Array.isArray(shiftIds) ? shiftIds.filter(Boolean) : [];
    if (targetShiftIds.length === 0) return null;

    const allShifts = this.getShifts();
    const targetShifts = targetShiftIds.map(id => allShifts.find(x => x.id === id) || { id });
    const students = this.getStudents();

    for (const s of students) {
      if (excludeStudentId && s.id === excludeStudentId) continue;
      if (s.status !== "Active") continue;
      if (this._normalizeSeatKey(s.seatNumber) !== cleanSeat) continue;

      const sShiftIds = Array.isArray(s.shiftIds) && s.shiftIds.length > 0
        ? s.shiftIds
        : (s.shiftId ? [s.shiftId] : []);
      const sShifts = sShiftIds.map(id => allShifts.find(x => x.id === id) || { id });

      const overlappingNames = [];
      for (const tSh of targetShifts) {
        for (const eSh of sShifts) {
          if (this._shiftsOverlap(tSh, eSh)) {
            const label = tSh.id === eSh.id
              ? (tSh.name || tSh.id)
              : `${tSh.name || tSh.id} (overlaps ${eSh.name || eSh.id})`;
            if (!overlappingNames.includes(label)) overlappingNames.push(label);
          }
        }
      }

      if (overlappingNames.length > 0) {
        return { student: s, shiftNames: overlappingNames.join(", ") };
      }
    }
    return null;
  },

  addStudent(studentData) {
    const students = this.getStudents();
    const shifts = this.getShifts();
    const avatarColors = ["#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#f59e0b", "#06b6d4"];

    // Ensure shiftIds is an array
    let shiftIds = studentData.shiftIds;
    if (!Array.isArray(shiftIds)) {
      shiftIds = studentData.shiftId ? [studentData.shiftId] : [];
    }
    if (shiftIds.length === 0 && shifts.length > 0) {
      shiftIds = [shifts[0].id];
    }

    const cleanSeat = studentData.seatNumber !== undefined && studentData.seatNumber !== null ? String(studentData.seatNumber).trim() : "";
    const conflict = this.findSeatConflict(cleanSeat, shiftIds);
    if (conflict) {
      throw new Error(`Seat already assigned! Seat #${cleanSeat} is already assigned to ${conflict.student.name} (${conflict.student.rollNo}) in ${conflict.shiftNames}.`);
    }

    const newId = "STD-" + (100 + students.length + 1);
    const rollNo = studentData.rollNo ? studentData.rollNo.trim() : `APX-2026-${String(students.length + 1).padStart(2, "0")}`;
    const dueDate = studentData.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
    const enrolledDate = studentData.enrolledDate || studentData.admissionDate || new Date().toISOString().split("T")[0];

    // Receipt number: manual entry without forced auto-generation!
    const manualReceiptNo = studentData.lastPaymentReceiptNo ? studentData.lastPaymentReceiptNo.trim() : "";

    const newStudent = {
      id: newId,
      rollNo: rollNo,
      name: (studentData.name || "").trim(),
      phone: (studentData.phone || "").trim(),
      whatsapp: studentData.whatsapp ? studentData.whatsapp.trim().replace(/[^0-9+]/g, "") : (studentData.phone || "").replace(/[^0-9+]/g, ""),
      email: (studentData.email || "").trim(),
      address: (studentData.address || "").trim(),
      parentsName: (studentData.parentsName || "").trim(),
      parentsPhone: (studentData.parentsPhone || "").trim(),
      enrolledDate: enrolledDate,
      shiftIds: shiftIds,
      seatNumber: studentData.seatNumber !== undefined && studentData.seatNumber !== null ? String(studentData.seatNumber).trim() : "",
      feeAmount: parseFloat(studentData.feeAmount) || 800,
      feeStatus: studentData.feeStatus || "Unpaid",
      dueDate: dueDate,
      lastPaymentReceiptNo: manualReceiptNo,
      lastPaymentDate: studentData.feeStatus === "Paid" ? new Date().toISOString().split("T")[0] : null,
      paymentMode: studentData.paymentMode || (studentData.feeStatus === "Paid" ? "Cash" : ""),
      admissionDate: enrolledDate,
      idProof: studentData.idProof ? studentData.idProof.trim() : "",
      status: studentData.status || "Active",
      avatarColor: avatarColors[Math.floor(Math.random() * avatarColors.length)]
    };

    // If marked Paid and user entered a receipt number, record it in fee records
    if (newStudent.feeStatus === "Paid" && manualReceiptNo) {
      this.recordFeePaymentDirect({
        receiptNo: manualReceiptNo,
        studentId: newStudent.id,
        studentName: newStudent.name,
        rollNo: newStudent.rollNo,
        shiftName: this.getShiftNamesForStudent(newStudent),
        seatNumber: newStudent.seatNumber,
        amount: newStudent.feeAmount,
        paymentMode: newStudent.paymentMode || "Cash",
        paymentDate: newStudent.lastPaymentDate,
        nextDueDate: newStudent.dueDate,
        notes: "Admission fee"
      });
    }

    students.unshift(newStudent);
    this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    return newStudent;
  },

  updateStudent(id, studentData) {
    const students = this.getStudents();
    const index = students.findIndex(s => s.id === id);
    if (index === -1) return null;

    const old = students[index];

    let shiftIds = studentData.shiftIds;
    if (!Array.isArray(shiftIds)) {
      shiftIds = studentData.shiftId ? [studentData.shiftId] : old.shiftIds;
    }

    const nextSeat = studentData.seatNumber !== undefined ? String(studentData.seatNumber).trim() : old.seatNumber;
    const nextStatus = studentData.status || old.status || "Active";
    if (nextStatus === "Active") {
      const conflict = this.findSeatConflict(nextSeat, shiftIds, old.id);
      if (conflict) {
        throw new Error(`Seat already assigned! Seat #${nextSeat} is already assigned to ${conflict.student.name} (${conflict.student.rollNo}) in ${conflict.shiftNames}.`);
      }
    }

    students[index] = {
      ...old,
      ...studentData,
      id: old.id,
      shiftIds: shiftIds,
      seatNumber: nextSeat,
      feeAmount: parseFloat(studentData.feeAmount) || old.feeAmount,
      address: studentData.address !== undefined ? studentData.address.trim() : old.address,
      parentsName: studentData.parentsName !== undefined ? studentData.parentsName.trim() : old.parentsName,
      parentsPhone: studentData.parentsPhone !== undefined ? studentData.parentsPhone.trim() : old.parentsPhone,
      enrolledDate: studentData.enrolledDate || old.enrolledDate || old.admissionDate
    };

    this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    return students[index];
  },

  deleteStudent(id) {
    const students = this.getStudents().filter(s => s.id !== id);
    this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    if (this._isCloudMode()) CloudService.initClient().from("students").delete().eq("id", id).then(() => {});
    return true;
  },

  // Seat Allocation Matrix for a Shift
  getSeatAllocations(shiftId) {
    const settings = this.getSettings();
    const totalSeats = settings.totalSeats || 40;
    const students = this.getStudents().filter(s => this.studentEnrolledInShift(s, shiftId) && s.status === "Active");

    const seatMap = {};
    for (let i = 1; i <= totalSeats; i++) {
      seatMap[i] = null;
    }

    students.forEach(std => {
      const num = parseInt(std.seatNumber, 10);
      if (!isNaN(num) && num >= 1 && num <= totalSeats) {
        seatMap[num] = std;
      }
    });

    const occupiedCount = Object.values(seatMap).filter(Boolean).length;
    const vacantCount = Math.max(0, totalSeats - occupiedCount);

    return {
      totalSeats,
      seatMap,
      occupiedCount,
      vacantCount,
      occupancyPercentage: Math.round((occupiedCount / totalSeats) * 100)
    };
  },

  // Fee Management
  getFeeRecords() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.FEE_RECORDS)) || [];
    } catch {
      return [];
    }
  },

  recordFeePayment(studentId, paymentData) {
    const student = this.getStudentById(studentId);
    if (!student) throw new Error("Student not found.");

    // Manual receipt number entered by user
    const receiptNo = paymentData.receiptNo ? paymentData.receiptNo.trim() : `REC-${Math.floor(1000 + Math.random() * 9000)}`;
    const today = paymentData.paymentDate || new Date().toISOString().split("T")[0];
    const nextDue = paymentData.nextDueDate || new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

    const feeRecord = {
      receiptNo: receiptNo,
      studentId: student.id,
      studentName: student.name,
      rollNo: student.rollNo,
      shiftName: this.getShiftNamesForStudent(student),
      seatNumber: student.seatNumber || "Open",
      amount: parseFloat(paymentData.amount) || student.feeAmount,
      paymentMode: paymentData.paymentMode || "Cash",
      paymentDate: today,
      nextDueDate: nextDue,
      notes: paymentData.notes ? paymentData.notes.trim() : "Monthly fee renewal"
    };

    const records = this.getFeeRecords();
    records.unshift(feeRecord);
    this._setItem(STORAGE_KEYS.FEE_RECORDS, JSON.stringify(records));

    // Update student
    this.updateStudent(studentId, {
      feeStatus: "Paid",
      dueDate: nextDue,
      lastPaymentReceiptNo: receiptNo,
      lastPaymentDate: today,
      paymentMode: feeRecord.paymentMode
    });

    return feeRecord;
  },

  recordFeePaymentDirect(feeRecord) {
    const records = this.getFeeRecords();
    records.unshift(feeRecord);
    this._setItem(STORAGE_KEYS.FEE_RECORDS, JSON.stringify(records));
  },

  markFeeUnpaid(studentId) {
    return this.updateStudent(studentId, {
      feeStatus: "Unpaid"
    });
  },

  getReceiptByNumber(receiptNo) {
    return this.getFeeRecords().find(r => r.receiptNo === receiptNo);
  },

  // Attendance
  getAttendance(date) {
    const all = JSON.parse(this._getItem(STORAGE_KEYS.ATTENDANCE)) || [];
    return all.filter(a => a.date === date);
  },

  recordAttendance(studentId, date, status, checkInTime = null, checkOutTime = null) {
    const student = this.getStudentById(studentId);
    if (!student) return null;

    const all = JSON.parse(this._getItem(STORAGE_KEYS.ATTENDANCE)) || [];
    const existingIndex = all.findIndex(a => a.studentId === studentId && a.date === date);

    // Format current time if checkInTime not provided
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    let timeIn = checkInTime;
    if (!timeIn && (status === "Present" || status === "Late")) {
      timeIn = nowTime;
    }

    const record = {
      id: "ATT-" + Math.floor(1000 + Math.random() * 9000),
      date: date,
      studentId: student.id,
      studentName: student.name,
      shiftIds: student.shiftIds,
      status: status,
      checkInTime: timeIn || "--:--",
      checkOutTime: checkOutTime || "--:--"
    };

    if (existingIndex >= 0) {
      all[existingIndex] = {
        ...all[existingIndex],
        status: status,
        checkInTime: timeIn !== null ? timeIn : (all[existingIndex].checkInTime || "--:--"),
        checkOutTime: checkOutTime !== null ? checkOutTime : (all[existingIndex].checkOutTime || "--:--")
      };
    } else {
      all.push(record);
    }

    this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(all));
    return record;
  },

  recordExitTime(studentId, date, exitTimeStr = null) {
    const student = this.getStudentById(studentId);
    if (!student) return null;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    const finalExitTime = exitTimeStr || nowTime;

    const all = JSON.parse(this._getItem(STORAGE_KEYS.ATTENDANCE)) || [];
    const existingIndex = all.findIndex(a => a.studentId === studentId && a.date === date);

    if (existingIndex >= 0) {
      all[existingIndex].checkOutTime = finalExitTime;
      if (all[existingIndex].status === "Absent") {
        all[existingIndex].status = "Present";
      }
      this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(all));
      return all[existingIndex];
    } else {
      const newRec = {
        id: "ATT-" + Math.floor(1000 + Math.random() * 9000),
        date: date,
        studentId: student.id,
        studentName: student.name,
        shiftIds: student.shiftIds,
        status: "Present",
        checkInTime: "--:--",
        checkOutTime: finalExitTime
      };
      all.push(newRec);
      this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(all));
      return newRec;
    }
  },

  markAllPresent(date, shiftId = "All") {
    let students = this.getStudents().filter(s => s.status === "Active");
    if (shiftId !== "All") {
      students = students.filter(s => this.studentEnrolledInShift(s, shiftId));
    }

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    students.forEach(std => {
      this.recordAttendance(std.id, date, "Present", nowTime);
    });
  },

  getTodayAttendanceStats(date) {
    const today = date || new Date().toISOString().split("T")[0];
    const records = this.getAttendance(today);
    const activeStudents = this.getStudents().filter(s => s.status === "Active");

    const present = records.filter(r => r.status === "Present").length;
    const late = records.filter(r => r.status === "Late").length;
    const absent = records.filter(r => r.status === "Absent").length;

    return {
      date: today,
      totalStudents: activeStudents.length,
      present,
      late,
      absent,
      attendanceRate: activeStudents.length > 0 ? Math.round(((present + late) / activeStudents.length) * 100) : 0
    };
  },

  // WhatsApp & SMS Message Generator
  generateReminderMessage(studentId) {
    const student = this.getStudentById(studentId);
    if (!student) return null;
    const settings = this.getSettings();
    const shiftNames = this.getShiftNamesForStudent(student);
    const seatText = student.seatNumber ? `(Seat #${student.seatNumber})` : "";
    const currency = settings.currency || "₹";

    return `Dear ${student.name},\n\nThis is a friendly fee reminder from *${settings.libraryName}*.\n\nYour monthly library fee of *${currency}${student.feeAmount}* for *${shiftNames}* ${seatText} was due on *${student.dueDate}*.\n\nKindly clear your pending dues at the desk or pay via UPI:\nUPI ID: *${settings.upiId}*\n\nThank you!\n${settings.libraryName}\nContact: ${settings.contactPhone}`;
  },

  // =========================================================
  // BOOKS, SHELVES, QR PAYLOAD & CIRCULATION / LATE FINES
  // =========================================================
  _getRawBooks() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.BOOKS)) || [];
    } catch {
      return [];
    }
  },

  _getRawBookIssues() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.BOOK_ISSUES)) || [];
    } catch {
      return [];
    }
  },

  buildBookQRPayload(book) {
    const code = book.bookCode || book.id || "BOOK";
    const title = (book.title || "").slice(0, 60);
    const author = (book.author || "").slice(0, 35);
    const shelf = book.shelfLocation || "General Shelf";
    return `RTL|${code}|${title}|${author}|Shelf:${shelf}`;
  },

  getBooks() {
    const books = this._getRawBooks();
    const activeIssues = this._getRawBookIssues().filter(i => i.status !== "Returned");

    return books.map(book => {
      const bookActiveIssues = activeIssues.filter(i => i.bookId === book.id);
      const totalCopies = Math.max(1, parseInt(book.totalCopies, 10) || 1);
      const issuedCount = bookActiveIssues.length;
      const availableCopies = Math.max(0, totalCopies - issuedCount);
      return {
        ...book,
        totalCopies,
        issuedCount,
        availableCopies,
        activeIssues: bookActiveIssues,
        qrPayload: this.buildBookQRPayload(book)
      };
    });
  },

  getBookById(bookId) {
    return this.getBooks().find(b => b.id === bookId);
  },

  getUniqueShelves() {
    const books = this._getRawBooks();
    const set = new Set();
    books.forEach(b => {
      if (b.shelfLocation && b.shelfLocation.trim()) {
        set.add(b.shelfLocation.trim());
      }
    });
    return Array.from(set).sort();
  },

  addBook(bookData) {
    const books = this._getRawBooks();
    const title = String(bookData.title || "").trim();
    const author = String(bookData.author || "").trim();
    const shelfLocation = String(bookData.shelfLocation || "").trim();

    if (!title) throw new Error("Book title is required.");
    if (!shelfLocation) throw new Error("Shelf / rack location is required.");

    const numSuffix = 101 + books.length + Math.floor(Math.random() * 20);
    let newId = "BK-" + numSuffix;
    while (books.some(b => b.id === newId)) {
      newId = "BK-" + Math.floor(100 + Math.random() * 900);
    }

    const bookCode = String(bookData.bookCode || "").trim() || `RTL-${newId}`;
    const newBook = {
      id: newId,
      bookCode,
      title,
      author: author || "Unknown Author",
      isbn: String(bookData.isbn || "").trim(),
      category: String(bookData.category || "General").trim(),
      shelfLocation,
      totalCopies: Math.max(1, parseInt(bookData.totalCopies, 10) || 1),
      addedDate: new Date().toISOString().split("T")[0],
      notes: String(bookData.notes || "").trim()
    };

    books.unshift(newBook);
    this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
    return this.getBookById(newBook.id);
  },

  updateBook(bookId, updates) {
    const books = this._getRawBooks();
    const idx = books.findIndex(b => b.id === bookId);
    if (idx === -1) throw new Error("Book not found.");

    const updated = {
      ...books[idx],
      bookCode: String(updates.bookCode ?? books[idx].bookCode).trim() || books[idx].bookCode,
      title: String(updates.title ?? books[idx].title).trim() || books[idx].title,
      author: String(updates.author ?? books[idx].author).trim() || books[idx].author,
      isbn: String(updates.isbn ?? books[idx].isbn ?? "").trim(),
      category: String(updates.category ?? books[idx].category ?? "General").trim(),
      shelfLocation: String(updates.shelfLocation ?? books[idx].shelfLocation).trim() || books[idx].shelfLocation,
      totalCopies: Math.max(1, parseInt(updates.totalCopies ?? books[idx].totalCopies, 10) || 1),
      notes: String(updates.notes ?? books[idx].notes ?? "").trim()
    };

    // Guard: totalCopies cannot go below currently active issues
    const activeCount = this._getRawBookIssues().filter(i => i.bookId === bookId && i.status !== "Returned").length;
    if (updated.totalCopies < activeCount) {
      throw new Error(`Cannot reduce copies below ${activeCount} (currently issued to students).`);
    }

    books[idx] = updated;
    this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));

    // Sync metadata on active issue logs
    const issues = this._getRawBookIssues();
    let issueChanged = false;
    issues.forEach(iss => {
      if (iss.bookId === bookId) {
        iss.bookTitle = updated.title;
        iss.bookCode = updated.bookCode;
        iss.shelfLocation = updated.shelfLocation;
        issueChanged = true;
      }
    });
    if (issueChanged) {
      this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(issues));
    }

    return this.getBookById(bookId);
  },

  deleteBook(bookId) {
    const activeIssues = this._getRawBookIssues().filter(i => i.bookId === bookId && i.status !== "Returned");
    if (activeIssues.length > 0) {
      throw new Error(`Cannot delete this book while ${activeIssues.length} copy/copies are issued to students. Receive the book first.`);
    }
    const books = this._getRawBooks().filter(b => b.id !== bookId);
    this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
    if (this._isCloudMode()) CloudService.initClient().from("books").delete().eq("id", bookId).then(() => {});
    return true;
  },

  addDaysToDate(dateStr, days) {
    const base = dateStr ? new Date(dateStr + "T00:00:00Z") : new Date();
    base.setUTCDate(base.getUTCDate() + (parseInt(days, 10) || 0));
    return base.toISOString().split("T")[0];
  },

  calculateBookLateFine(dueDateStr, checkDateStr = null) {
    const todayStr = checkDateStr || new Date().toISOString().split("T")[0];
    const rule = this.getLateFeeRule();

    if (!dueDateStr || todayStr <= dueDateStr) {
      const dueMs = dueDateStr ? Date.parse(dueDateStr + "T00:00:00Z") : 0;
      const curMs = Date.parse(todayStr + "T00:00:00Z");
      const remainingDays = dueDateStr ? Math.max(0, Math.round((dueMs - curMs) / (1000 * 60 * 60 * 24))) : 0;
      return {
        isOverdue: false,
        overdueDays: 0,
        remainingDays,
        periods: 0,
        fine: 0,
        intervalDays: rule.days,
        pricePerInterval: rule.amount,
        currency: rule.currency
      };
    }

    const d1 = Date.parse(dueDateStr + "T00:00:00Z");
    const d2 = Date.parse(todayStr + "T00:00:00Z");
    const overdueDays = Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
    const periods = overdueDays > 0 ? Math.ceil(overdueDays / rule.days) : 0;
    const fine = Number((periods * rule.amount).toFixed(2));

    return {
      isOverdue: overdueDays > 0,
      overdueDays,
      remainingDays: 0,
      periods,
      fine,
      intervalDays: rule.days,
      pricePerInterval: rule.amount,
      currency: rule.currency
    };
  },

  getBookIssues() {
    const issues = this._getRawBookIssues();
    return issues.map(iss => {
      if (iss.status === "Returned") {
        return {
          ...iss,
          isOverdue: false,
          overdueDays: 0,
          remainingDays: 0,
          calculatedFine: iss.lateFinePaid || 0,
          displayStatus: "Returned"
        };
      }
      const fineInfo = this.calculateBookLateFine(iss.dueDate);
      return {
        ...iss,
        isOverdue: fineInfo.isOverdue,
        overdueDays: fineInfo.overdueDays,
        remainingDays: fineInfo.remainingDays,
        periods: fineInfo.periods,
        calculatedFine: fineInfo.fine,
        intervalDays: fineInfo.intervalDays,
        pricePerInterval: fineInfo.pricePerInterval,
        displayStatus: fineInfo.isOverdue ? "Overdue" : "Issued"
      };
    });
  },

  getBookIssueById(issueId) {
    return this.getBookIssues().find(i => i.id === issueId);
  },

  issueBook(issueData) {
    const book = this.getBookById(issueData.bookId);
    if (!book) throw new Error("Selected book not found.");
    if (book.availableCopies <= 0) {
      throw new Error(`No available copies of "${book.title}". All ${book.totalCopies} copy/copies are currently issued.`);
    }

    const student = this.getStudentById(issueData.studentId);
    if (!student) throw new Error("Selected student not found.");

    const issueDate = issueData.issueDate || new Date().toISOString().split("T")[0];
    const durationDays = Math.max(1, parseInt(issueData.durationDays, 10) || 7);
    const dueDate = issueData.dueDate || this.addDaysToDate(issueDate, durationDays);

    const issues = this._getRawBookIssues();
    const newIssue = {
      id: "ISS-" + Math.floor(1000 + Math.random() * 9000),
      bookId: book.id,
      bookTitle: book.title,
      bookCode: book.bookCode,
      shelfLocation: book.shelfLocation,
      studentId: student.id,
      studentName: student.name,
      studentRollNo: student.rollNo,
      studentPhone: student.whatsapp || student.phone,
      issueDate,
      durationDays,
      dueDate,
      returnDate: null,
      status: "Issued",
      lateFinePaid: 0,
      lateFineWaived: false,
      paymentMode: "",
      receiptNo: "",
      notes: String(issueData.notes || "").trim()
    };

    issues.unshift(newIssue);
    this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(issues));
    return this.getBookIssueById(newIssue.id);
  },

  returnBook(issueId, settlement = {}) {
    const issues = this._getRawBookIssues();
    const idx = issues.findIndex(i => i.id === issueId);
    if (idx === -1) throw new Error("Issue record not found.");
    if (issues[idx].status === "Returned") throw new Error("Book has already been returned.");

    const returnDate = settlement.returnDate || new Date().toISOString().split("T")[0];
    const waived = !!settlement.fineWaived;
    const fineAmount = waived ? 0 : Math.max(0, parseFloat(settlement.finePaid) || 0);

    issues[idx] = {
      ...issues[idx],
      status: "Returned",
      returnDate,
      lateFinePaid: fineAmount,
      lateFineWaived: waived,
      paymentMode: fineAmount > 0 ? (settlement.paymentMode || "Cash") : "",
      receiptNo: fineAmount > 0 ? String(settlement.receiptNo || "").trim() : "",
      notes: settlement.notes ? String(settlement.notes).trim() : issues[idx].notes
    };

    this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(issues));
    return this.getBookIssueById(issueId);
  },

  deleteBookIssue(issueId) {
    const issues = this._getRawBookIssues().filter(i => i.id !== issueId);
    this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(issues));
    if (this._isCloudMode()) CloudService.initClient().from("book_loans").delete().eq("id", issueId).then(() => {});
    return true;
  },

  markIssueReminded(issueId) {
    const issues = this._getRawBookIssues();
    const idx = issues.findIndex(i => i.id === issueId);
    if (idx !== -1) {
      issues[idx].lastRemindedAt = new Date().toISOString().split("T")[0];
      this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(issues));
    }
  },

  findBookByQR(scannedText) {
    const raw = String(scannedText || "").trim();
    if (!raw) return null;

    const books = this.getBooks();
    // 1. Parse pipe-delimited QR payload: RTL|CODE|Title|Author|Shelf:...
    const parts = raw.split("|").map(p => p.trim());
    const candidates = [raw];
    if (parts.length >= 2 && parts[1]) candidates.unshift(parts[1]);

    for (const candidate of candidates) {
      const q = candidate.toLowerCase();
      const exactMatch = books.find(
        b => b.bookCode.toLowerCase() === q ||
          b.id.toLowerCase() === q ||
          (b.isbn && b.isbn.toLowerCase() === q) ||
          b.qrPayload.toLowerCase() === q
      );
      if (exactMatch) return exactMatch;
    }

    // 2. Fallback: exact or partial title match
    const q = raw.toLowerCase();
    return books.find(b => b.title.toLowerCase().includes(q)) || null;
  },

  // =========================================================
  // BOOK WAITING LIST QUEUE & NOTIFICATIONS
  // =========================================================
  _getRawBookWaitlist() {
    try {
      return JSON.parse(this._getItem(STORAGE_KEYS.BOOK_WAITLIST)) || [];
    } catch {
      return [];
    }
  },

  getBookWaitlist(bookId = null) {
    const list = this._getRawBookWaitlist();
    const books = this.getBooks();
    const activeIssues = this.getBookIssues().filter(i => i.status !== "Returned");
    const todayStr = new Date().toISOString().split("T")[0];

    // Compute per-book queue position among Waiting/Notified items
    const queueCounters = {};

    return list
      .filter(w => !bookId || w.bookId === bookId)
      .map(w => {
        const book = books.find(b => b.id === w.bookId);
        const holders = activeIssues
          .filter(i => i.bookId === w.bookId)
          .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
        const earliestDue = holders.length > 0 ? holders[0].dueDate : null;

        let isActiveWait = w.status === "Waiting" || w.status === "Notified";
        let queuePos = null;
        if (isActiveWait) {
          queueCounters[w.bookId] = (queueCounters[w.bookId] || 0) + 1;
          queuePos = queueCounters[w.bookId];
        }

        let waitDaysEstimate = 0;
        if (earliestDue && earliestDue > todayStr) {
          waitDaysEstimate = Math.max(0, Math.round((Date.parse(earliestDue + "T00:00:00Z") - Date.parse(todayStr + "T00:00:00Z")) / 86400000));
        }

        return {
          ...w,
          bookAvailableCopies: book ? book.availableCopies : 0,
          bookNowAvailable: !!(book && book.availableCopies > 0),
          currentHolders: holders,
          expectedAvailableDate: earliestDue,
          waitDaysEstimate,
          queuePosition: queuePos
        };
      });
  },

  addToBookWaitlist(waitData) {
    const book = this.getBookById(waitData.bookId);
    if (!book) throw new Error("Book not found.");

    const student = this.getStudentById(waitData.studentId);
    if (!student) throw new Error("Student not found.");

    // Prevent student who currently holds an unreturned copy of this book from joining waitlist
    if (book.activeIssues && book.activeIssues.some(i => i.studentId === student.id)) {
      throw new Error(`${student.name} already holds a copy of "${book.title}".`);
    }

    const list = this._getRawBookWaitlist();
    const alreadyWaiting = list.some(
      w => w.bookId === book.id && w.studentId === student.id && (w.status === "Waiting" || w.status === "Notified")
    );
    if (alreadyWaiting) {
      throw new Error(`${student.name} is already on the waiting list for "${book.title}".`);
    }

    const entry = {
      id: "WL-" + Math.floor(1000 + Math.random() * 9000),
      bookId: book.id,
      bookTitle: book.title,
      bookCode: book.bookCode,
      shelfLocation: book.shelfLocation,
      studentId: student.id,
      studentName: student.name,
      studentRollNo: student.rollNo,
      studentPhone: student.whatsapp || student.phone,
      requestedDate: new Date().toISOString().split("T")[0],
      requestedDurationDays: Math.max(1, parseInt(waitData.requestedDurationDays, 10) || 7),
      status: "Waiting",
      lastRemindedAt: null,
      notes: String(waitData.notes || "").trim()
    };

    list.push(entry);
    this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(list));
    return this.getBookWaitlist(book.id).find(w => w.id === entry.id);
  },

  markWaitlistReminded(waitlistId) {
    const list = this._getRawBookWaitlist();
    const idx = list.findIndex(w => w.id === waitlistId);
    if (idx !== -1) {
      if (list[idx].status === "Waiting") list[idx].status = "Notified";
      list[idx].lastRemindedAt = new Date().toISOString().split("T")[0];
      this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(list));
    }
  },

  removeFromWaitlist(waitlistId) {
    const list = this._getRawBookWaitlist().filter(w => w.id !== waitlistId);
    this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(list));
    return true;
  },

  assignFromWaitlist(waitlistId, issueDate = null, customDuration = null) {
    const waitItem = this.getBookWaitlist().find(w => w.id === waitlistId);
    if (!waitItem) throw new Error("Waiting list record not found.");

    const issued = this.issueBook({
      bookId: waitItem.bookId,
      studentId: waitItem.studentId,
      issueDate: issueDate || new Date().toISOString().split("T")[0],
      durationDays: customDuration || waitItem.requestedDurationDays || 7,
      notes: waitItem.notes ? `From Waiting List: ${waitItem.notes}` : "Issued from Waiting List"
    });

    const list = this._getRawBookWaitlist();
    const idx = list.findIndex(w => w.id === waitlistId);
    if (idx !== -1) {
      list[idx].status = "Fulfilled";
      this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(list));
    }

    return issued;
  },

  generateWaitlistReminderMessage(waitlistId) {
    const item = this.getBookWaitlist().find(w => w.id === waitlistId);
    if (!item) return null;
    const settings = this.getSettings();

    if (item.bookNowAvailable) {
      return `Dear ${item.studentName},\n\nGood news from *${settings.libraryName}*! The book from your Waiting List is now *AVAILABLE* for pickup:\n\n📖 Book: *${item.bookTitle}* (${item.bookCode})\n🗄️ Shelf: ${item.shelfLocation}\n📅 Requested Loan Duration: *${item.requestedDurationDays} day(s)*\n\nPlease collect the book from the library desk today before it is assigned to the next student in queue.\n\nThank you!\n${settings.libraryName}\nContact: ${settings.contactPhone}`;
    }

    const holder = item.currentHolders && item.currentHolders[0];
    const expectedLine = item.expectedAvailableDate
      ? `⏳ Waiting Period Ends (Est. Available): *${item.expectedAvailableDate}* (${item.waitDaysEstimate > 0 ? item.waitDaysEstimate + " day(s) left" : "Due now"})`
      : `⏳ Waiting Status: In Queue`;

    return `Dear ${item.studentName},\n\nWaiting List update from *${settings.libraryName}*:\n\n📖 Book: *${item.bookTitle}* (${item.bookCode})\n🗄️ Shelf: ${item.shelfLocation}\n🔢 Your Queue Position: *#${item.queuePosition || 1}*\n${expectedLine}\n${holder ? `👤 Currently Held Until: ${holder.dueDate}\n` : ""}📅 Requested Duration: *${item.requestedDurationDays} day(s)*\n\nWe will send you another message as soon as the book is returned to the desk.\n\nThank you!\n${settings.libraryName}\nContact: ${settings.contactPhone}`;
  },

  generateBookReminderMessage(issueId) {
    const issue = this.getBookIssueById(issueId);
    if (!issue) return null;
    const settings = this.getSettings();
    const currency = settings.currency || "₹";
    const rule = this.getLateFeeRule();

    if (issue.isOverdue) {
      return `Dear ${issue.studentName},\n\nUrgent Return Reminder from *${settings.libraryName}*:\n\nYour borrowing duration has *ENDED* and the book has not been returned yet:\n📖 Book: *${issue.bookTitle}* (${issue.bookCode})\n🗄️ Shelf: ${issue.shelfLocation}\n📅 Due Date Ended: *${issue.dueDate}* (${issue.overdueDays} day(s) overdue)\n💰 Accrued Late Fine: *${currency}${issue.calculatedFine}* (Rule: ${currency}${rule.amount} per ${rule.days} day(s))\n\nKindly return the book at the library desk immediately and clear the late fine.\nUPI ID: *${settings.upiId}*\n\nThank you!\n${settings.libraryName}\nContact: ${settings.contactPhone}`;
    }

    return `Dear ${issue.studentName},\n\nFriendly reminder from *${settings.libraryName}*:\n\n📖 Book: *${issue.bookTitle}* (${issue.bookCode})\n📅 Return Due Date: *${issue.dueDate}* (${issue.remainingDays} day(s) left)\n\nPlease return the book on or before the due date to avoid late fines (${currency}${rule.amount} per ${rule.days} day(s)).\n\nThank you!\n${settings.libraryName}`;
  },

  getBookStats() {
    const books = this.getBooks();
    const issues = this.getBookIssues();
    const waitlist = this.getBookWaitlist().filter(w => w.status === "Waiting" || w.status === "Notified");
    const activeIssues = issues.filter(i => i.status !== "Returned");
    const overdueIssues = activeIssues.filter(i => i.isOverdue);
    const returnedIssues = issues.filter(i => i.status === "Returned");

    const totalTitles = books.length;
    const totalCopies = books.reduce((sum, b) => sum + b.totalCopies, 0);
    const issuedCount = activeIssues.length;
    const availableCount = books.reduce((sum, b) => sum + b.availableCopies, 0);
    const overdueCount = overdueIssues.length;
    const pendingLateFines = overdueIssues.reduce((sum, i) => sum + (i.calculatedFine || 0), 0);
    const collectedLateFines = returnedIssues.reduce((sum, i) => sum + (i.lateFinePaid || 0), 0);

    return {
      totalTitles,
      totalCopies,
      issuedCount,
      availableCount,
      overdueCount,
      waitlistCount: waitlist.length,
      pendingLateFines,
      collectedLateFines,
      shelvesCount: this.getUniqueShelves().length
    };
  },

  // Dashboard Summary
  getDashboardStats() {
    this.refreshFeeOverdueStatus();
    const assignedShiftIds = this.getAssignedShiftIds();
    const allActive = this.getStudents().filter(s => s.status === "Active");
    const students = assignedShiftIds
      ? allActive.filter(s => this.studentInAssignedShifts(s, assignedShiftIds))
      : allActive;
    const allShifts = this.getShifts();
    const shifts = assignedShiftIds
      ? allShifts.filter(sh => assignedShiftIds.includes(sh.id))
      : allShifts;
    const settings = this.getSettings();
    const totalSeats = settings.totalSeats || 40;

    const paidStudents = students.filter(s => s.feeStatus === "Paid");
    const unpaidStudents = students.filter(s => s.feeStatus === "Unpaid" || s.feeStatus === "Overdue");

    const totalFeesCollected = paidStudents.reduce((acc, s) => acc + (s.feeAmount || 0), 0);
    const totalFeesPending = unpaidStudents.reduce((acc, s) => acc + (s.feeAmount || 0), 0);

    const shiftStats = shifts.map(sh => {
      const shiftStudents = students.filter(s => this.studentEnrolledInShift(s, sh.id));
      return {
        id: sh.id,
        name: sh.name,
        color: sh.color,
        timing: `${sh.startTime} - ${sh.endTime}`,
        fee: sh.fee,
        count: shiftStudents.length,
        capacity: totalSeats,
        occupancy: Math.round((shiftStudents.length / totalSeats) * 100)
      };
    });

    const todayDate = new Date().toISOString().split("T")[0];
    let attendanceToday = this.getTodayAttendanceStats(todayDate);
    if (assignedShiftIds) {
      const records = this.getAttendance(todayDate);
      const allowedIds = new Set(students.map(s => s.id));
      const scopedRecords = records.filter(r => allowedIds.has(r.studentId));
      const present = scopedRecords.filter(r => r.status === "Present").length;
      const late = scopedRecords.filter(r => r.status === "Late").length;
      const absent = scopedRecords.filter(r => r.status === "Absent").length;
      const markedIds = new Set(scopedRecords.map(r => r.studentId));
      const unmarked = students.filter(s => !markedIds.has(s.id)).length;
      const total = students.length;
      attendanceToday = {
        totalActive: total,
        present,
        late,
        absent,
        unmarked,
        attendanceRate: total > 0 ? Math.round(((present + late) / total) * 100) : 0
      };
    }
    const bookStats = this.getBookStats();

    return {
      totalStudents: students.length,
      totalSeats: totalSeats,
      paidCount: paidStudents.length,
      unpaidCount: unpaidStudents.length,
      totalFeesCollected,
      totalFeesPending,
      shiftStats,
      attendanceToday,
      bookStats
    };
  },

  // Backup & CSV
  exportDatabaseJSON() {
    const data = {
      version: "3.1",
      exportDate: new Date().toISOString(),
      students: this.getStudents(),
      shifts: this.getShifts(),
      attendance: JSON.parse(this._getItem(STORAGE_KEYS.ATTENDANCE)) || [],
      feeRecords: this.getFeeRecords(),
      books: this._getRawBooks(),
      bookIssues: this._getRawBookIssues(),
      bookWaitlist: this._getRawBookWaitlist(),
      settings: this.getSettings()
    };
    return JSON.stringify(data, null, 2);
  },

  importDatabaseJSON(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (!data.students || !data.shifts) {
        throw new Error("Invalid backup format.");
      }
      this._setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(data.students));
      this._setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(data.shifts));
      if (data.attendance) this._setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(data.attendance));
      if (data.feeRecords) this._setItem(STORAGE_KEYS.FEE_RECORDS, JSON.stringify(data.feeRecords));
      if (data.books) this._setItem(STORAGE_KEYS.BOOKS, JSON.stringify(data.books));
      if (data.bookIssues) this._setItem(STORAGE_KEYS.BOOK_ISSUES, JSON.stringify(data.bookIssues));
      if (data.bookWaitlist) this._setItem(STORAGE_KEYS.BOOK_WAITLIST, JSON.stringify(data.bookWaitlist));
      if (data.settings) this._setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(data.settings));
      this.refreshFeeOverdueStatus();
      return true;
    } catch (err) {
      throw new Error("Failed to restore: " + err.message);
    }
  },

  resetToDefault() {
    this._removeItem(STORAGE_KEYS.STUDENTS);
    this._removeItem(STORAGE_KEYS.SHIFTS);
    this._removeItem(STORAGE_KEYS.ATTENDANCE);
    this._removeItem(STORAGE_KEYS.FEE_RECORDS);
    this._removeItem(STORAGE_KEYS.BOOKS);
    this._removeItem(STORAGE_KEYS.BOOK_ISSUES);
    this._removeItem(STORAGE_KEYS.BOOK_WAITLIST);
    this._removeItem(STORAGE_KEYS.SETTINGS);
    this.init();
  },

  exportStudentsCSV() {
    const students = this.getStudents();
    const headers = [
      "Roll No", "Name", "Enrolled Shifts", "Seat Number", "Phone", "WhatsApp", "Email",
      "Address", "Parent Name", "Parent Phone", "Enrolled Date", "Monthly Fee", "Fee Status", "Due Date", "Receipt Number"
    ];
    const rows = students.map(s => [
      `"${s.rollNo}"`,
      `"${s.name}"`,
      `"${this.getShiftNamesForStudent(s)}"`,
      `"${s.seatNumber || 'Open'}"`,
      `"${s.phone}"`,
      `"${s.whatsapp}"`,
      `"${s.email}"`,
      `"${(s.address || '').replace(/"/g, '""')}"`,
      `"${(s.parentsName || '').replace(/"/g, '""')}"`,
      `"${s.parentsPhone || ''}"`,
      `"${s.enrolledDate || s.admissionDate || ''}"`,
      s.feeAmount,
      `"${s.feeStatus}"`,
      `"${s.dueDate}"`,
      `"${s.lastPaymentReceiptNo || ''}"`
    ]);
    return [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  }
};
