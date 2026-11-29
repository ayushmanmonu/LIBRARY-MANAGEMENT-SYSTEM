# 🪑 RABINDRANATH TAGORE LIBRARY — Seat & Student Management System

A modern, responsive web application purpose-built for study libraries, reading halls, and self-study coworking centers to manage shift-based seat allocations, daily student attendance with exact entry and exit times, monthly fee tracking with manual receipt numbers, 1-click WhatsApp/SMS fee reminders, and a secure administration login portal.

---

## 🔑 Demo Account Credentials & Sign Up

When visiting the application, you will be greeted by the **Library Administrator Portal**. You can either sign in with the instant pre-configured demo account or create a brand new administrator/staff account using the **Sign Up** tab:

### 1. Instant Demo Login
| Role | Username | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Library Administrator** | `admin` | `admin123` | Full Access (Dashboard, Seats, Attendance, Fees, Shifts, Settings) |

> 💡 **Quick Test**: On the login screen, click the **"⚡ 1-Click Fill"** button to automatically populate both fields, then click **"Sign In to System"** to access the dashboard!

### 2. Sign Up / Register New Account (Separate Dashboard Per Account)
- Click the **"Sign Up / Register"** tab on the authentication screen.
- Fill in:
  - **Full Name** (e.g., `Ramesh Kumar`)
  - **Username / Admin ID** (e.g., `ramesh_lib`)
  - **Role** (`Library Administrator`, `Hall Staff / Assistant`, or `Shift Incharge`)
  - **Email Address** (e.g., `ramesh@library.com`)
  - **Phone Number** (e.g., `9876543210`)
  - **Library / Branch Name** (e.g., `RABINDRANATH TAGORE LIBRARY - East Wing`)
  - **Password & Confirm Password** (with show/hide visibility toggles)
- Click **"Create Account & Sign In"** to register and immediately launch your own isolated dashboard!
- **Per-Account Isolated Dashboards**: Every login credential has its own separate dashboard and saved workspace data (students, shifts, seat map, attendance, fees, books, waiting list, and settings). All sign-up details are persisted in local storage and shown in **Library Settings → Saved Account Profile & Sign-Up Details** whenever you log back in with those credentials.

> 🔒 **Sign Out**: Click the **"Logout"** button anytime from either the top header or the sidebar footer to return to the portal.

---

## 🌟 Key Features & Capabilities

### 1. 🔐 Authentication, Sign In & Sign Up Portal
- Tabbed authentication switcher between **Sign In** and **Sign Up / Register**.
- Pre-configured demo account with 1-click auto-fill.
- New account registration with username uniqueness checks and password confirmation matching.
- Password show/hide reveal toggles on all password inputs.
- Active administrator name and role badge dynamically displayed across top header and sidebar.
- One-click **Sign Out / Logout** option in both top header and sidebar footer.

### 2. 👥 Multi-Shift Enrollment (1 or More Shifts per Student)
- Students can enroll in **one or more shifts** (e.g. *Morning Shift + Evening Shift* or *Afternoon + Night*).
- Checkboxes in the Add/Edit Student modal allow choosing any combination of shifts.
- The system automatically calculates the combined monthly fee while allowing custom package fee adjustments.
- Enrolled shifts are shown as distinct color badges across the directory, attendance, and fee tracking.

### 3. 📝 Comprehensive Student & Parent Details
The Add/Edit Student modal records complete student records:
- **Student Full Name** & **Roll Number / Student ID**
- **Student Phone** & **WhatsApp Number** (for 1-click fee reminders)
- **Parent / Guardian Full Name**
- **Parent Contact Number**
- **Residential / Hostel / PG Address**
- **Enrolled Date** (Date of joining)
- **ID Proof** (Aadhar / College ID / Govt ID)

### 4. 🪑 Dynamic Total Seats Capacity (No Fixed Seat Restrictions)
- **Configurable Hall Capacity**: You can set however many seats your study hall has anytime (e.g. 40, 50, 60, 80, 100+).
- **Inline Quick Capacity Setter**: Right on the Seats page header, adjust total seats with an input field: `Total Seats: [ 40 ] [ Update Capacity ]`.
- **Flexible Seat Allocation**: Students are **not forced into a rigid fixed dropdown**. You can type any seat number (e.g. `14`, `Desk-A`, `B-4`) or leave it empty for open seating / floating desks.

### 5. 🧾 Manual Receipt Number Entry (No Forced Auto-Generation)
- The system does **not force automated receipt numbers**.
- Both when enrolling a student (with initial fee paid) and when recording monthly fee renewals, an explicit **Manual Receipt Number** text input lets you enter your actual physical receipt voucher number (e.g. `1042`, `REC-88`, `BILL-09`).
- Generate official printable verification receipts featuring the library header, student details, parent contact, enrolled shifts, seat number, amount, payment mode, and authorized signature line.

### 6. ⏱️ Student Entry & Exit Time Logger
- **Log Exact Time When Student Enters & Leaves**: In the Daily Attendance table, each student row features both **Entry Time (In)** and **Exit Time (Out)** fields.
- **"⏱️ In" & "🚪 Out" Stamp Buttons**: 
  - Click **"⏱️ In"** to instantly log the entry time when the student arrives and mark them `Present`.
  - Click **"🚪 Out"** to stamp the exact departure time when the student leaves the study hall.
- **Automatic Study Duration**: Calculates and displays total study hours spent in the reading hall (e.g. `⏱️ 5h 35m in hall`).
- **"+ Quick Entry Check-in" Modal**: Fast check-in dialog allowing the administrator to record arrival date, entry time, and exit time.

### 7. ⏰ Add & Remove Shifts
- **"+ Add Shift" Option**: Prominently placed in the top navigation bar, Dashboard quick actions, Seats view, and Shifts view.
- **Configure Custom Shifts**: Set Shift Name, Start Time, End Time, Duration, and Monthly Fee (e.g. *Night Owl Shift 11:00 PM – 06:00 AM, ₹900*).
- **Remove Shifts**: Delete shifts with built-in validation preventing deletion of shifts with active enrolled students.

### 8. 📲 1-Click WhatsApp & SMS Fee Reminders
- Send personalized WhatsApp reminders in one click to students with unpaid or overdue fees.
- Includes pre-formatted message with student name, enrolled shifts, seat number, pending amount, due date, and library UPI ID for direct online payment.
- Editable preview modal to adjust text before opening WhatsApp or SMS.

### 9. 📚 Books Catalog, Shelf Mapping, QR Codes & Automatic Late Fines
- **Add Books & Shelf / Rack Locations**: Record book title, code, author, category, ISBN, copies, and exact **Shelf / Rack Kept On** (e.g., `Shelf A-1 (Top Rack)`), with a visual **Shelf / Rack Map** grouping books by shelf.
- **Instant Offline QR Code Generation**: Live QR code generated right as you enter book details (embedding Book Code, Title, Author & Shelf), with 1-click **Download QR (PNG)** and **Print QR Label**.
- **QR Book Scanner (Issue or Waiting List)**: Click **📷 Scan Book QR** to scan via live webcam (`BarcodeDetector`), QR image upload, USB handheld QR scanner, or 1-click test scan. If available, immediately assign which student is taking the book and for how many days; if already assigned, add another student directly to the **Waiting List**!
- **Book Waiting List & WhatsApp/SMS Reminders**: Dedicated Waiting List queue tracking queue position, estimated waiting period end date, and 1-click WhatsApp/SMS alerts for waiting list periods or instant pickup availability.
- **Duration End Return Alerts & Configurable Late Fine Rule**: Configure **"How many days for how much price"** (e.g., `₹10 per 1 day` or `₹25 per 3 days`) right at the top of the Books section or in Settings. When a book's duration ends and it is not received, it automatically switches to **Overdue**, calculates the live late fine, and supports 1-click **WhatsApp / SMS Return Reminders** and **Receive Book & Fine Settlement**.

---

## 🚀 How to Run the Website

### Option 1: Via Python Local Server (Recommended)
From the project folder, run:
```bash
python3 server.py
```
*This opens `http://localhost:8080` in your default browser automatically.*

### Option 2: Open Directly in Browser
You can open `index.html` directly:
```bash
open index.html
```

---

## 📂 Project Structure

```
library-management-system/
├── index.html        # Main application layout, sidebar navigation, desk grid, attendance, books, modals
├── css/
│   └── styles.css    # Responsive styles, QR panels, shelf cards, desk grid, print receipts & labels
├── js/
│   ├── data.js       # Seed dataset: shifts, students, attendance, fee records, books, issues & late fee config
│   ├── qrcode.js     # Self-contained offline ISO 18004 QR code generator (SVG + PNG export)
│   ├── storage.js    # LocalStorage DAL: shifts, seats, fees, attendance, books, shelves, issues & late fines
│   └── app.js        # UI controllers, QR previews, issue/return flows, toast notifications
├── server.py         # Zero-dependency Python 3 local web server
├── package.json      # Metadata and scripts
└── README.md         # Documentation
```
