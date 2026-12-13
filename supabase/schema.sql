-- ============================================================================
-- RABINDRANATH TAGORE LIBRARY — Supabase (PostgreSQL + Auth + RLS) Schema
-- Run this entire script in the Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. LIBRARIES (Multi-Tenant Root + Settings)
CREATE TABLE IF NOT EXISTS public.libraries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT DEFAULT '',
  upi_id TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  seat_capacity INTEGER NOT NULL DEFAULT 40 CHECK (seat_capacity >= 1),
  currency TEXT NOT NULL DEFAULT '₹',
  late_fee_days INTEGER NOT NULL DEFAULT 1 CHECK (late_fee_days >= 1),
  late_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 10 CHECK (late_fee_amount >= 0),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PROFILES (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'shift_incharge', 'hall_staff')),
  phone TEXT DEFAULT '',
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  assigned_shift_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INVITE CODES (8-char, 48-hour expiry, revocable)
CREATE TABLE IF NOT EXISTS public.invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  code CHAR(8) NOT NULL UNIQUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SHIFTS
CREATE TABLE IF NOT EXISTS public.shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  duration_hours NUMERIC(5, 2) NOT NULL DEFAULT 6,
  fee NUMERIC(10, 2) NOT NULL DEFAULT 800,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. STUDENTS
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  roll_no TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  parents_name TEXT DEFAULT '',
  parents_phone TEXT DEFAULT '',
  enrolled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  seat_number TEXT DEFAULT '',
  fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 800,
  fee_status TEXT NOT NULL DEFAULT 'Unpaid' CHECK (fee_status IN ('Paid', 'Unpaid', 'Overdue')),
  due_date DATE,
  last_payment_receipt_no TEXT DEFAULT '',
  last_payment_date DATE,
  payment_mode TEXT DEFAULT '',
  id_proof TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  avatar_color TEXT DEFAULT '#171717',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. STUDENT_SHIFTS (Many-to-Many)
CREATE TABLE IF NOT EXISTS public.student_shifts (
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  PRIMARY KEY (student_id, shift_id)
);

-- 7. ATTENDANCE
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Late')),
  entry_time TEXT DEFAULT '',
  exit_time TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (library_id, student_id, date)
);

-- 8. FEES / PAYMENTS
CREATE TABLE IF NOT EXISTS public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  receipt_no TEXT NOT NULL,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  student_name TEXT NOT NULL,
  roll_no TEXT DEFAULT '',
  shift_name TEXT DEFAULT '',
  seat_number TEXT DEFAULT '',
  amount NUMERIC(10, 2) NOT NULL,
  payment_mode TEXT NOT NULL DEFAULT 'Cash',
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  next_due_date DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. BOOKS
CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  book_code TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  isbn TEXT DEFAULT '',
  shelf_location TEXT NOT NULL,
  total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 1),
  qr_payload TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. BOOK LOANS
CREATE TABLE IF NOT EXISTS public.book_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  book_code TEXT NOT NULL,
  book_title TEXT NOT NULL,
  shelf_location TEXT DEFAULT '',
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  student_name TEXT NOT NULL,
  student_phone TEXT DEFAULT '',
  student_whatsapp TEXT DEFAULT '',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  duration_days INTEGER NOT NULL DEFAULT 7,
  due_date DATE NOT NULL,
  return_date DATE,
  status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Returned')),
  late_fine_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
  overdue_days_at_return INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. WAITING LIST
CREATE TABLE IF NOT EXISTS public.waiting_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES public.libraries(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  book_code TEXT NOT NULL,
  book_title TEXT NOT NULL,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  student_name TEXT NOT NULL,
  student_phone TEXT DEFAULT '',
  student_whatsapp TEXT DEFAULT '',
  requested_duration_days INTEGER NOT NULL DEFAULT 7,
  requested_at DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_available_date DATE,
  status TEXT NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'Notified', 'Assigned', 'Cancelled')),
  notified_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. RATE LIMITING & LOGIN HISTORY
CREATE TABLE IF NOT EXISTS public.login_attempts (
  identifier TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.login_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID REFERENCES public.libraries(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  identifier TEXT NOT NULL,
  event_type TEXT NOT NULL,
  device_info TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_library ON public.profiles(library_id);
CREATE INDEX IF NOT EXISTS idx_students_library ON public.students(library_id);
CREATE INDEX IF NOT EXISTS idx_student_shifts_library ON public.student_shifts(library_id, shift_id);
CREATE INDEX IF NOT EXISTS idx_attendance_library_date ON public.attendance(library_id, date);
CREATE INDEX IF NOT EXISTS idx_fee_records_library ON public.fee_records(library_id);
CREATE INDEX IF NOT EXISTS idx_books_library ON public.books(library_id);
CREATE INDEX IF NOT EXISTS idx_book_loans_library ON public.book_loans(library_id, status);
CREATE INDEX IF NOT EXISTS idx_waiting_list_library ON public.waiting_list(library_id, status);
CREATE INDEX IF NOT EXISTS idx_login_history_library ON public.login_history(library_id, created_at DESC);

-- ============================================================================
-- RLS HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_library_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT library_id FROM public.profiles WHERE id = auth.uid() AND status = 'approved' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND status = 'approved' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_assigned_shift_ids()
RETURNS UUID[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(assigned_shift_ids, '{}') FROM public.profiles WHERE id = auth.uid() AND status = 'approved' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.student_in_assigned_shifts(p_student_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.student_shifts ss
    WHERE ss.student_id = p_student_id
      AND ss.shift_id = ANY(public.current_assigned_shift_ids())
  );
$$;

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY & POLICIES
-- ============================================================================
ALTER TABLE public.libraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waiting_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;

-- LIBRARIES
CREATE POLICY "libraries_read_own" ON public.libraries
  FOR SELECT USING (id = public.current_library_id());
CREATE POLICY "libraries_admin_update" ON public.libraries
  FOR UPDATE USING (id = public.current_library_id() AND public.current_user_role() = 'admin');

-- PROFILES (users can always read own profile; admins can read/update all in library)
CREATE POLICY "profiles_read_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR (library_id = public.current_library_id() AND public.current_user_role() = 'admin'));
CREATE POLICY "profiles_update_own_shifts_or_admin" ON public.profiles
  FOR UPDATE USING (
    (id = auth.uid() AND public.current_user_role() = 'shift_incharge')
    OR (library_id = public.current_library_id() AND public.current_user_role() = 'admin')
  );

-- INVITE CODES (Admin only)
CREATE POLICY "invites_admin_all" ON public.invite_codes
  FOR ALL USING (library_id = public.current_library_id() AND public.current_user_role() = 'admin');

-- SHIFTS (Admin & Hall Staff write; all approved staff read)
CREATE POLICY "shifts_read" ON public.shifts
  FOR SELECT USING (library_id = public.current_library_id());
CREATE POLICY "shifts_admin_write" ON public.shifts
  FOR ALL USING (
    library_id = public.current_library_id()
    AND public.current_user_role() IN ('admin', 'hall_staff')
  );

-- STUDENTS (Admin & Hall Staff all; Shift Incharge only assigned shifts)
CREATE POLICY "students_select" ON public.students
  FOR SELECT USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND public.student_in_assigned_shifts(id))
    )
  );
CREATE POLICY "students_write" ON public.students
  FOR ALL USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND public.student_in_assigned_shifts(id))
    )
  );

-- STUDENT_SHIFTS (Admin & Hall Staff all; Shift Incharge only assigned shifts)
CREATE POLICY "student_shifts_select" ON public.student_shifts
  FOR SELECT USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND shift_id = ANY(public.current_assigned_shift_ids()))
    )
  );
CREATE POLICY "student_shifts_write" ON public.student_shifts
  FOR ALL USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND shift_id = ANY(public.current_assigned_shift_ids()))
    )
  );

-- ATTENDANCE (Admin & Hall Staff full library; Shift Incharge assigned shifts)
CREATE POLICY "attendance_all" ON public.attendance
  FOR ALL USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND public.student_in_assigned_shifts(student_id))
    )
  );

-- FEE RECORDS (Admin & Hall Staff full library; Shift Incharge assigned shifts)
CREATE POLICY "fees_all" ON public.fee_records
  FOR ALL USING (
    library_id = public.current_library_id()
    AND (
      public.current_user_role() IN ('admin', 'hall_staff')
      OR (public.current_user_role() = 'shift_incharge' AND public.student_in_assigned_shifts(student_id))
    )
  );

-- BOOKS, BOOK LOANS, WAITING LIST (Full access for Admin, Shift Incharge, and Hall Staff)
CREATE POLICY "books_all" ON public.books
  FOR ALL USING (library_id = public.current_library_id());
CREATE POLICY "book_loans_all" ON public.book_loans
  FOR ALL USING (library_id = public.current_library_id());
CREATE POLICY "waiting_list_all" ON public.waiting_list
  FOR ALL USING (library_id = public.current_library_id());

-- LOGIN HISTORY (Admin reads own library; users read own)
CREATE POLICY "login_history_read" ON public.login_history
  FOR SELECT USING (
    user_id = auth.uid()
    OR (library_id = public.current_library_id() AND public.current_user_role() = 'admin')
  );

-- ============================================================================
-- RPCs FOR SIGNUP, 8-CHAR INVITES, RATE LIMITING & LOGIN RESOLUTION
-- ============================================================================

-- Generate 8-character random invite code (48h expiry)
CREATE OR REPLACE FUNCTION public.generate_library_invite()
RETURNS TABLE(id UUID, code CHAR(8), expires_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_lib UUID;
  v_code TEXT;
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i INTEGER;
BEGIN
  v_lib := public.current_library_id();
  IF v_lib IS NULL OR public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'Only Library Administrators can generate invite codes.';
  END IF;

  v_code := '';
  FOR i IN 1..8 LOOP
    v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
  END LOOP;

  RETURN QUERY
  INSERT INTO public.invite_codes (library_id, code, created_by, expires_at)
  VALUES (v_lib, v_code, auth.uid(), NOW() + INTERVAL '48 hours')
  RETURNING invite_codes.id, invite_codes.code, invite_codes.expires_at;
END;
$$;

-- Administrator Sign-Up: creates library + approved admin profile + default 4 shifts
CREATE OR REPLACE FUNCTION public.signup_create_library_and_profile(
  p_library_name TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_email TEXT
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lib_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  INSERT INTO public.libraries (name, contact_phone, created_by)
  VALUES (COALESCE(NULLIF(trim(p_library_name), ''), p_full_name || '''s Library'), COALESCE(p_phone, ''), v_uid)
  RETURNING id INTO v_lib_id;

  INSERT INTO public.profiles (id, library_id, full_name, role, phone, email, status)
  VALUES (v_uid, v_lib_id, trim(p_full_name), 'admin', COALESCE(trim(p_phone), ''), lower(trim(p_email)), 'approved');

  INSERT INTO public.shifts (library_id, name, start_time, end_time, duration_hours, fee, color) VALUES
    (v_lib_id, 'Morning Shift', '06:00 AM', '12:00 PM', 6, 800, '#3b82f6'),
    (v_lib_id, 'Afternoon Shift', '12:00 PM', '06:00 PM', 6, 800, '#f59e0b'),
    (v_lib_id, 'Evening Shift', '06:00 PM', '11:00 PM', 5, 700, '#8b5cf6'),
    (v_lib_id, 'Full Day Shift', '06:00 AM', '11:00 PM', 17, 1500, '#10b981');

  RETURN v_lib_id;
END;
$$;

-- Staff Sign-Up: validates 8-char invite code (not revoked, not expired), creates pending profile
CREATE OR REPLACE FUNCTION public.signup_join_with_invite(
  p_invite_code TEXT,
  p_full_name TEXT,
  p_role TEXT,
  p_phone TEXT,
  p_email TEXT
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_inv RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;
  IF p_role NOT IN ('shift_incharge', 'hall_staff') THEN
    RAISE EXCEPTION 'Invalid staff role.';
  END IF;

  SELECT * INTO v_inv
  FROM public.invite_codes
  WHERE UPPER(code) = UPPER(trim(p_invite_code))
    AND revoked_at IS NULL
    AND expires_at > NOW()
  LIMIT 1;

  IF v_inv IS NULL THEN
    RAISE EXCEPTION 'Invalid, expired, or revoked 8-character invite code.';
  END IF;

  INSERT INTO public.profiles (id, library_id, full_name, role, phone, email, status)
  VALUES (v_uid, v_inv.library_id, trim(p_full_name), p_role, COALESCE(trim(p_phone), ''), lower(trim(p_email)), 'pending');

  RETURN v_inv.library_id;
END;
$$;

-- Rate limit check (5 failed attempts -> 15 min lockout)
CREATE OR REPLACE FUNCTION public.check_login_rate_limit(p_identifier TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rec RECORD;
BEGIN
  SELECT * INTO v_rec FROM public.login_attempts WHERE identifier = lower(trim(p_identifier));
  IF v_rec IS NOT NULL AND v_rec.locked_until IS NOT NULL AND v_rec.locked_until > NOW() THEN
    RETURN jsonb_build_object('locked', true, 'locked_until', v_rec.locked_until);
  END IF;
  RETURN jsonb_build_object('locked', false);
END;
$$;

-- Record login attempt & audit log
CREATE OR REPLACE FUNCTION public.record_login_attempt(
  p_identifier TEXT,
  p_success BOOLEAN,
  p_device_info TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clean TEXT := lower(trim(p_identifier));
  v_uid UUID := auth.uid();
  v_lib UUID;
  v_attempts INTEGER := 0;
BEGIN
  IF p_success THEN
    DELETE FROM public.login_attempts WHERE identifier = v_clean;
    SELECT library_id INTO v_lib FROM public.profiles WHERE id = v_uid LIMIT 1;
    INSERT INTO public.login_history (library_id, user_id, identifier, event_type, device_info)
    VALUES (v_lib, v_uid, v_clean, 'login_success', p_device_info);
  ELSE
    INSERT INTO public.login_attempts (identifier, failed_count, last_attempt_at)
    VALUES (v_clean, 1, NOW())
    ON CONFLICT (identifier) DO UPDATE
      SET failed_count = public.login_attempts.failed_count + 1,
          locked_until = CASE
            WHEN public.login_attempts.failed_count + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
            ELSE public.login_attempts.locked_until
          END,
          last_attempt_at = NOW()
    RETURNING failed_count INTO v_attempts;

    INSERT INTO public.login_history (library_id, user_id, identifier, event_type, device_info)
    VALUES (NULL, NULL, v_clean, CASE WHEN v_attempts >= 5 THEN 'account_locked' ELSE 'login_failed' END, p_device_info);
  END IF;
END;
$$;

-- Resolve email from phone number for login (never exposed to unauthenticated table queries)
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clean TEXT := trim(p_identifier);
  v_digits TEXT := regexp_replace(v_clean, '\D', '', 'g');
  v_email TEXT;
BEGIN
  IF position('@' IN v_clean) > 0 THEN
    RETURN lower(v_clean);
  END IF;
  SELECT email INTO v_email
  FROM public.profiles
  WHERE regexp_replace(phone, '\D', '', 'g') = v_digits
    AND length(v_digits) >= 6
  LIMIT 1;
  RETURN v_email;
END;
$$;

-- Ensure Data API roles can access tables & RPCs (RLS policies still enforce tenant isolation)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;
