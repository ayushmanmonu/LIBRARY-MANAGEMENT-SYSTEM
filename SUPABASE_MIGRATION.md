# Supabase Cloud Migration & Vercel Deployment Guide

## 1. Create Supabase Project & Apply SQL Schema
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of `supabase/schema.sql`, and click **Run**.
3. In **Authentication → Providers → Email**, keep **Email** enabled (toggle "Confirm email" on for production email verification, or off for instant sign-up testing).
4. In **Authentication → URL Configuration**:
   - Set **Site URL** to `https://librarymanagementsystem-gules-eight.vercel.app`
   - Add `https://librarymanagementsystem-gules-eight.vercel.app` and `http://localhost:8080` to **Redirect URLs** (for password reset links).

---

## 2. Configure Vercel Environment Variables (Zero Hardcoded Secrets)
1. In Supabase, go to **Project Settings → API** and copy:
   - **Project URL** (`https://<ref>.supabase.co`)
   - **anon public key**
2. In your Vercel project (**Settings → Environment Variables**), add:
   - `SUPABASE_URL` = `https://<ref>.supabase.co`
   - `SUPABASE_ANON_KEY` = `<your-anon-key>`
3. `vercel.json` automatically runs `node scripts/build-env.mjs` during deployment to generate `js/env.js` (which is gitignored).
4. For local testing, copy `js/env.example.js` to `js/env.js` and fill in your credentials.

---

## 3. Importing Old Browser Data
1. Log in on the computer/browser that holds your old `localStorage` data.
2. Go to **Library Settings → Database Backup & Reset**.
3. Click **"Import my old local data"** to upload your existing students, shifts, and books into your cloud `library_id`.

---

## 4. Cross-Device & Role Verification Checklist
- [ ] **Device A (Admin Sign-Up)**: Sign up as `Library Administrator` with your library name, email, phone, and password -> verify a new library and default 4 shifts are created.
- [ ] **Device A (Invite Code)**: Open **Library Settings → 8-Character Staff Invite Codes** -> click **+ Generate Invite Code** -> confirm an 8-character code with a 48h expiry is created.
- [ ] **Device A (Add Data)**: Add 1 student, 1 shift seat assignment, mark attendance, and add 1 book.
- [ ] **Device B (Admin Cross-Device Login)**: Open `https://librarymanagementsystem-gules-eight.vercel.app` on your phone (mobile data or another network) -> log in with the same email or phone + password -> confirm the exact same students, attendance, and books load.
- [ ] **Device B (Staff Sign-Up & Approval Gate)**: Sign up as `Shift Incharge` or `Hall Staff` using the 8-character invite code -> attempt to log in -> confirm login is blocked with *"pending approval"*.
- [ ] **Device A (Approve Staff)**: In **Library Settings → Staff Approvals**, click **Approve** on the pending staff account.
- [ ] **Device B (Role Scoping & RLS)**:
  - Log in as `Shift Incharge` -> select assigned shift(s) -> confirm only assigned-shift students/attendance/fees are visible, plus full Book access.
  - Log in as `Hall Staff` -> confirm attendance and book issue/return work, while Admin settings/fee edits are restricted by RLS.
- [ ] **Security Checks**:
  - Enter 5 wrong passwords -> confirm 15-minute lockout + generic error message.
  - Click **Forgot password?** -> confirm reset email arrives.
  - Click **Sign out from all devices** -> confirm Device A and Device B sessions are both revoked.
  - Check **Recent Login History** in Admin Settings.
