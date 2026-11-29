// Seed Data for Rabindranath Tagore Library & Seat Management System

const DEFAULT_SETTINGS = {
  libraryName: "RABINDRANATH TAGORE LIBRARY",
  totalSeats: 40, // Can be changed anytime by owner to any number
  currency: "₹",
  upiId: "tagorelibrary@upi",
  contactPhone: "+91 98765 43210",
  address: "Plot 42, Knowledge Park, Central Avenue",
  standardGraceDays: 5,
  lateFeeDays: 1, // Set how many days per late fee cycle
  lateFeeAmount: 10 // Price for late fee per cycle
};

const DEFAULT_SHIFTS = [
  {
    id: "SH-01",
    name: "Morning Shift",
    startTime: "06:00 AM",
    endTime: "12:00 PM",
    durationHours: 6,
    fee: 800,
    color: "#3b82f6" // blue
  },
  {
    id: "SH-02",
    name: "Afternoon Shift",
    startTime: "12:00 PM",
    endTime: "06:00 PM",
    durationHours: 6,
    fee: 800,
    color: "#f59e0b" // amber
  },
  {
    id: "SH-03",
    name: "Evening Shift",
    startTime: "06:00 PM",
    endTime: "11:00 PM",
    durationHours: 5,
    fee: 700,
    color: "#8b5cf6" // purple
  },
  {
    id: "SH-04",
    name: "Full Day Shift",
    startTime: "06:00 AM",
    endTime: "11:00 PM",
    durationHours: 17,
    fee: 1500,
    color: "#10b981" // emerald
  }
];

function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

const DEFAULT_STUDENTS = [
  {
    id: "STD-101",
    rollNo: "APX-2026-01",
    name: "Aman Sharma",
    phone: "+91 98765 11001",
    whatsapp: "+919876511001",
    email: "aman.sharma@gmail.com",
    address: "H.No 14, Green Park Colony, Sector 4",
    parentsName: "Rajesh Sharma",
    parentsPhone: "+91 98765 99001",
    enrolledDate: "2026-08-01",
    shiftIds: ["SH-01", "SH-03"], // Enrolled in Morning + Evening shifts!
    seatNumber: "4",
    feeAmount: 1500,
    feeStatus: "Paid",
    dueDate: getDateOffset(20),
    lastPaymentReceiptNo: "REC-1041",
    lastPaymentDate: getDateOffset(-10),
    paymentMode: "UPI",
    admissionDate: "2026-08-01",
    idProof: "Aadhar 8923-XXXX-1123",
    status: "Active",
    avatarColor: "#3b82f6"
  },
  {
    id: "STD-102",
    rollNo: "APX-2026-02",
    name: "Pooja Verma",
    phone: "+91 98765 11002",
    whatsapp: "+919876511002",
    email: "pooja.verma@gmail.com",
    address: "Flat 202, Surya Apartments, MG Road",
    parentsName: "Sunil Verma",
    parentsPhone: "+91 98765 99002",
    enrolledDate: "2026-07-15",
    shiftIds: ["SH-01"], // Morning Shift
    seatNumber: "12",
    feeAmount: 800,
    feeStatus: "Unpaid",
    dueDate: getDateOffset(-3), // 3 days overdue!
    lastPaymentReceiptNo: "REC-0982",
    lastPaymentDate: getDateOffset(-33),
    paymentMode: "Cash",
    admissionDate: "2026-07-15",
    idProof: "College ID 2024-CS-09",
    status: "Active",
    avatarColor: "#ec4899"
  },
  {
    id: "STD-103",
    rollNo: "APX-2026-03",
    name: "Rohan Kulkarni",
    phone: "+91 98765 11003",
    whatsapp: "+919876511003",
    email: "rohan.k@outlook.com",
    address: "B-12, Anand Vihar, Old City",
    parentsName: "Prakash Kulkarni",
    parentsPhone: "+91 98765 99003",
    enrolledDate: "2026-05-10",
    shiftIds: ["SH-04"], // Full Day
    seatNumber: "7",
    feeAmount: 1500,
    feeStatus: "Paid",
    dueDate: getDateOffset(15),
    lastPaymentReceiptNo: "REC-1055",
    lastPaymentDate: getDateOffset(-15),
    paymentMode: "UPI",
    admissionDate: "2026-05-10",
    idProof: "Aadhar 4512-XXXX-7890",
    status: "Active",
    avatarColor: "#10b981"
  },
  {
    id: "STD-104",
    rollNo: "APX-2026-04",
    name: "Ananya Patel",
    phone: "+91 98765 11004",
    whatsapp: "+919876511004",
    email: "ananya.patel@gmail.com",
    address: "Plot 88, Sunrise Enclave, Knowledge Park",
    parentsName: "Dinesh Patel",
    parentsPhone: "+91 98765 99004",
    enrolledDate: "2026-06-20",
    shiftIds: ["SH-02"], // Afternoon
    seatNumber: "15",
    feeAmount: 800,
    feeStatus: "Paid",
    dueDate: getDateOffset(18),
    lastPaymentReceiptNo: "REC-1060",
    lastPaymentDate: getDateOffset(-12),
    paymentMode: "UPI",
    admissionDate: "2026-06-20",
    idProof: "Driving License DL-04-XX",
    status: "Active",
    avatarColor: "#8b5cf6"
  },
  {
    id: "STD-105",
    rollNo: "APX-2026-05",
    name: "Vikram Malhotra",
    phone: "+91 98765 11005",
    whatsapp: "+919876511005",
    email: "vikram.m@gmail.com",
    address: "C-44, Model Town, Phase 2",
    parentsName: "Harish Malhotra",
    parentsPhone: "+91 98765 99005",
    enrolledDate: "2026-09-01",
    shiftIds: ["SH-03"], // Evening
    seatNumber: "19",
    feeAmount: 700,
    feeStatus: "Unpaid",
    dueDate: getDateOffset(-6), // 6 days overdue!
    lastPaymentReceiptNo: "REC-0940",
    lastPaymentDate: getDateOffset(-36),
    paymentMode: "Cash",
    admissionDate: "2026-09-01",
    idProof: "Aadhar 3311-XXXX-4567",
    status: "Active",
    avatarColor: "#f59e0b"
  },
  {
    id: "STD-106",
    rollNo: "APX-2026-06",
    name: "Sneha Reddy",
    phone: "+91 98765 11006",
    whatsapp: "+919876511006",
    email: "sneha.reddy@gmail.com",
    address: "Villa 9, Palm Meadows, Outer Ring Road",
    parentsName: "Venkat Reddy",
    parentsPhone: "+91 98765 99006",
    enrolledDate: "2026-04-12",
    shiftIds: ["SH-01", "SH-02"], // Morning + Afternoon
    seatNumber: "22",
    feeAmount: 1600,
    feeStatus: "Paid",
    dueDate: getDateOffset(25),
    lastPaymentReceiptNo: "REC-1088",
    lastPaymentDate: getDateOffset(-5),
    paymentMode: "UPI",
    admissionDate: "2026-04-12",
    idProof: "Voter ID VTR-88231",
    status: "Active",
    avatarColor: "#06b6d4"
  },
  {
    id: "STD-107",
    rollNo: "APX-2026-07",
    name: "Arjun Nair",
    phone: "+91 98765 11007",
    whatsapp: "+919876511007",
    email: "arjun.nair@yahoo.com",
    address: "Qtr 105, Railway Officers Colony",
    parentsName: "Rajan Nair",
    parentsPhone: "+91 98765 99007",
    enrolledDate: "2026-08-15",
    shiftIds: ["SH-01"], // Morning
    seatNumber: "28",
    feeAmount: 800,
    feeStatus: "Paid",
    dueDate: getDateOffset(12),
    lastPaymentReceiptNo: "REC-1033",
    lastPaymentDate: getDateOffset(-18),
    paymentMode: "Cash",
    admissionDate: "2026-08-15",
    idProof: "Aadhar 9901-XXXX-2244",
    status: "Active",
    avatarColor: "#3b82f6"
  },
  {
    id: "STD-108",
    rollNo: "APX-2026-08",
    name: "Kavita Rao",
    phone: "+91 98765 11008",
    whatsapp: "+919876511008",
    email: "kavita.rao@gmail.com",
    address: "Door 5-11, Shanti Nagar, University Road",
    parentsName: "Srinivas Rao",
    parentsPhone: "+91 98765 99008",
    enrolledDate: "2026-07-01",
    shiftIds: ["SH-02", "SH-03"], // Afternoon + Evening
    seatNumber: "31",
    feeAmount: 1500,
    feeStatus: "Unpaid",
    dueDate: getDateOffset(-2), // 2 days overdue
    lastPaymentReceiptNo: "REC-0995",
    lastPaymentDate: getDateOffset(-32),
    paymentMode: "UPI",
    admissionDate: "2026-07-01",
    idProof: "College ID CS-2025-44",
    status: "Active",
    avatarColor: "#ec4899"
  }
];

const DEFAULT_ATTENDANCE = [
  {
    id: "ATT-101",
    date: getDateOffset(0), // Today
    studentId: "STD-101",
    studentName: "Aman Sharma",
    shiftId: "SH-01",
    status: "Present",
    checkInTime: "06:15 AM",
    checkOutTime: "11:50 AM"
  },
  {
    id: "ATT-102",
    date: getDateOffset(0),
    studentId: "STD-102",
    studentName: "Pooja Verma",
    shiftId: "SH-01",
    status: "Present",
    checkInTime: "06:30 AM",
    checkOutTime: "12:00 PM"
  },
  {
    id: "ATT-103",
    date: getDateOffset(0),
    studentId: "STD-103",
    studentName: "Rohan Kulkarni",
    shiftId: "SH-04",
    status: "Present",
    checkInTime: "06:10 AM",
    checkOutTime: null
  },
  {
    id: "ATT-104",
    date: getDateOffset(0),
    studentId: "STD-104",
    studentName: "Ananya Patel",
    shiftId: "SH-02",
    status: "Present",
    checkInTime: "12:15 PM",
    checkOutTime: null
  },
  {
    id: "ATT-105",
    date: getDateOffset(0),
    studentId: "STD-105",
    studentName: "Vikram Malhotra",
    shiftId: "SH-03",
    status: "Absent",
    checkInTime: "--:--",
    checkOutTime: null
  },
  {
    id: "ATT-106",
    date: getDateOffset(0),
    studentId: "STD-106",
    studentName: "Sneha Reddy",
    shiftId: "SH-01",
    status: "Present",
    checkInTime: "07:00 AM",
    checkOutTime: null
  },
  {
    id: "ATT-107",
    date: getDateOffset(0),
    studentId: "STD-107",
    studentName: "Arjun Nair",
    shiftId: "SH-01",
    status: "Late",
    checkInTime: "07:45 AM",
    checkOutTime: "12:00 PM"
  },
  {
    id: "ATT-108",
    date: getDateOffset(0),
    studentId: "STD-108",
    studentName: "Kavita Rao",
    shiftId: "SH-02",
    status: "Present",
    checkInTime: "12:05 PM",
    checkOutTime: null
  }
];

const DEFAULT_FEE_RECORDS = [
  {
    receiptNo: "REC-1088",
    studentId: "STD-106",
    studentName: "Sneha Reddy",
    rollNo: "APX-2026-06",
    shiftName: "Morning Shift, Afternoon Shift",
    seatNumber: "22",
    amount: 1600,
    paymentMode: "UPI",
    paymentDate: getDateOffset(-5),
    nextDueDate: getDateOffset(25),
    notes: "Monthly fee"
  },
  {
    receiptNo: "REC-1060",
    studentId: "STD-104",
    studentName: "Ananya Patel",
    rollNo: "APX-2026-04",
    shiftName: "Afternoon Shift",
    seatNumber: "15",
    amount: 800,
    paymentMode: "UPI",
    paymentDate: getDateOffset(-12),
    nextDueDate: getDateOffset(18),
    notes: "Monthly fee"
  },
  {
    receiptNo: "REC-1055",
    studentId: "STD-103",
    studentName: "Rohan Kulkarni",
    rollNo: "APX-2026-03",
    shiftName: "Full Day Shift",
    seatNumber: "7",
    amount: 1500,
    paymentMode: "UPI",
    paymentDate: getDateOffset(-15),
    nextDueDate: getDateOffset(15),
    notes: "Full Day seat booking"
  },
  {
    receiptNo: "REC-1041",
    studentId: "STD-101",
    studentName: "Aman Sharma",
    rollNo: "APX-2026-01",
    shiftName: "Morning Shift, Evening Shift",
    seatNumber: "4",
    amount: 1500,
    paymentMode: "UPI",
    paymentDate: getDateOffset(-10),
    nextDueDate: getDateOffset(20),
    notes: "Two shifts package"
  }
];

const DEFAULT_BOOKS = [
  {
    id: "BK-101",
    bookCode: "RTL-BK-101",
    title: "Indian Polity (7th Edition)",
    author: "M. Laxmikanth",
    isbn: "978-9355325396",
    category: "UPSC / Competitive",
    shelfLocation: "Shelf A-1 (Top Rack)",
    totalCopies: 3,
    addedDate: getDateOffset(-45),
    notes: "Latest edition for Civil Services preparation"
  },
  {
    id: "BK-102",
    bookCode: "RTL-BK-102",
    title: "Objective NCERT Physics",
    author: "MTG Editorial Board",
    isbn: "978-9355551207",
    category: "Science & Math",
    shelfLocation: "Shelf B-2 (Middle Rack)",
    totalCopies: 2,
    addedDate: getDateOffset(-30),
    notes: "JEE / NEET practice bank"
  },
  {
    id: "BK-103",
    bookCode: "RTL-BK-103",
    title: "Quantitative Aptitude",
    author: "Dr. R.S. Aggarwal",
    isbn: "978-9352534029",
    category: "Aptitude & Reasoning",
    shelfLocation: "Shelf A-2 (Lower Rack)",
    totalCopies: 3,
    addedDate: getDateOffset(-40),
    notes: "SSC / Banking reference"
  },
  {
    id: "BK-104",
    bookCode: "RTL-BK-104",
    title: "History of Modern India",
    author: "Bipan Chandra",
    isbn: "978-8125036845",
    category: "History & Culture",
    shelfLocation: "Shelf C-1 (Reference)",
    totalCopies: 2,
    addedDate: getDateOffset(-60),
    notes: "Standard reference copy"
  },
  {
    id: "BK-105",
    bookCode: "RTL-BK-105",
    title: "Gitanjali (Centenary Edition)",
    author: "Rabindranath Tagore",
    isbn: "978-0143423225",
    category: "Literature",
    shelfLocation: "Shelf R-1 (Tagore Corner)",
    totalCopies: 2,
    addedDate: getDateOffset(-90),
    notes: "Special Heritage Collection"
  },
  {
    id: "BK-106",
    bookCode: "RTL-BK-106",
    title: "Introduction to Algorithms",
    author: "Thomas H. Cormen",
    isbn: "978-0262046305",
    category: "Computer Science",
    shelfLocation: "Shelf D-1 (Tech Rack)",
    totalCopies: 1,
    addedDate: getDateOffset(-20),
    notes: "4th Edition Hardcover"
  }
];

const DEFAULT_BOOK_ISSUES = [
  {
    id: "ISS-1001",
    bookId: "BK-101",
    bookTitle: "Indian Polity (7th Edition)",
    bookCode: "RTL-BK-101",
    shelfLocation: "Shelf A-1 (Top Rack)",
    studentId: "STD-102",
    studentName: "Pooja Verma",
    studentRollNo: "APX-2026-02",
    studentPhone: "+91 98765 11002",
    issueDate: getDateOffset(-11),
    durationDays: 7,
    dueDate: getDateOffset(-4), // 4 days overdue -> auto late fine!
    returnDate: null,
    status: "Issued",
    lateFinePaid: 0,
    lateFineWaived: false,
    paymentMode: "",
    receiptNo: "",
    notes: "7-day UPSC Prelims study loan"
  },
  {
    id: "ISS-1002",
    bookId: "BK-103",
    bookTitle: "Quantitative Aptitude",
    bookCode: "RTL-BK-103",
    shelfLocation: "Shelf A-2 (Lower Rack)",
    studentId: "STD-101",
    studentName: "Aman Sharma",
    studentRollNo: "APX-2026-01",
    studentPhone: "+91 98765 11001",
    issueDate: getDateOffset(-2),
    durationDays: 7,
    dueDate: getDateOffset(5), // 5 days remaining
    returnDate: null,
    status: "Issued",
    lateFinePaid: 0,
    lateFineWaived: false,
    paymentMode: "",
    receiptNo: "",
    notes: "Evening shift practice"
  },
  {
    id: "ISS-1003",
    bookId: "BK-104",
    bookTitle: "History of Modern India",
    bookCode: "RTL-BK-104",
    shelfLocation: "Shelf C-1 (Reference)",
    studentId: "STD-104",
    studentName: "Ananya Patel",
    studentRollNo: "APX-2026-04",
    studentPhone: "+91 98765 11004",
    issueDate: getDateOffset(-16),
    durationDays: 10,
    dueDate: getDateOffset(-6),
    returnDate: getDateOffset(-7),
    status: "Returned",
    lateFinePaid: 0,
    lateFineWaived: false,
    paymentMode: "",
    receiptNo: "",
    notes: "Returned on time"
  },
  {
    id: "ISS-1004",
    bookId: "BK-106",
    bookTitle: "Introduction to Algorithms",
    bookCode: "RTL-BK-106",
    shelfLocation: "Shelf D-1 (Tech Rack)",
    studentId: "STD-107",
    studentName: "Arjun Nair",
    studentRollNo: "APX-2026-07",
    studentPhone: "+91 98765 11007",
    issueDate: getDateOffset(-4),
    durationDays: 7,
    dueDate: getDateOffset(3), // 1/1 copy assigned -> ready for waiting list!
    returnDate: null,
    status: "Issued",
    lateFinePaid: 0,
    lateFineWaived: false,
    paymentMode: "",
    receiptNo: "",
    notes: "DSA Coding Interview Prep"
  }
];

const DEFAULT_BOOK_WAITLIST = [
  {
    id: "WL-1001",
    bookId: "BK-106",
    bookTitle: "Introduction to Algorithms",
    bookCode: "RTL-BK-106",
    shelfLocation: "Shelf D-1 (Tech Rack)",
    studentId: "STD-103",
    studentName: "Rohan Kulkarni",
    studentRollNo: "APX-2026-03",
    studentPhone: "+91 98765 11003",
    requestedDate: getDateOffset(-1),
    requestedDurationDays: 7,
    status: "Waiting",
    lastRemindedAt: null,
    notes: "Waiting for Arjun's return due in 3 days"
  }
];
