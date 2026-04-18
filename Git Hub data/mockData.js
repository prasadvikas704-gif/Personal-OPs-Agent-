// mockData.js
// Provides raw system inputs for the Intelligence Engine to process.

const MOCK_DATA = {
    user: {
        name: "Alex Vance",
        role: "Primary User",
        avatar: "https://i.pravatar.cc/150?u=a042581f4e29026704d"
    },
    rawEmails: [
        {
            id: "e1",
            from: "Property Management <admin@luxurylofts.com>",
            subject: "Action Required: 2026 Lease Renewal Options",
            body: "Hi Alex, Your current lease expires in 60 days. Attached is the 2026 renewal agreement. Please sign by Friday to secure the current rate. If not signed, it will default to month-to-month at a 15% premium.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
            read: false,
            attachments: ["2026_Lease_Agreement.pdf"]
        },
        {
            id: "e2",
            from: "Netflix <billing@netflix.com>",
            subject: "Update to your subscription price",
            body: "We're updating our prices to bring you more great entertainment. Your monthly Premium plan will increase from $19.99 to $22.99 starting on your next billing date, October 24.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
            read: true,
            attachments: []
        },
        {
            id: "e3",
            from: "Sarah Jenkins <sarah.j@example.com>",
            subject: "Wedding RSVP Reminder!",
            body: "Hey everyone! Just a quick reminder that RSVPs for the wedding are due by Oct 12th. Please fill out the form on our website.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), // 2 days ago
            read: true,
            attachments: []
        },
        {
            id: "e4",
            from: "John Davis <jdavis@company.com>",
            subject: "Re: Q3 Marketing Budget",
            body: "Attached the revised numbers for Q3 marketing. Let's discuss in the planning meeting today. We need to finalize the vendor selection for the campaign.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
            read: true,
            attachments: ["Q3_Budget_v2.xlsx"]
        }
    ],
    rawCalendar: [
        {
            id: "c1",
            title: "Q3 Planning Meeting",
            startTime: new Date(new Date().setHours(10, 30, 0, 0)).toISOString(), // Today 10:30 AM
            endTime: new Date(new Date().setHours(12, 0, 0, 0)).toISOString(),
            location: "Zoom",
            attendees: ["jdavis@company.com", "m.smith@company.com"]
        },
        {
            id: "c2",
            title: "Dentist Appointment",
            startTime: new Date(new Date().setHours(14, 0, 0, 0)).toISOString(), // Today 2:00 PM
            endTime: new Date(new Date().setHours(15, 0, 0, 0)).toISOString(),
            location: "Dr. Smith's Clinic, 123 Main St",
            attendees: []
        }
    ],
    rawTransactions: [
        { id: "t1", date: "2026-10-01", merchant: "ConEd", category: "Utilities", amount: 145.20, type: "debit" },
        { id: "t2", date: "2026-10-02", merchant: "Whole Foods", category: "Food & Dining", amount: 185.50, type: "debit" },
        { id: "t3", date: "2026-10-03", merchant: "Netflix", category: "Subscriptions", amount: 19.99, type: "debit" },
        { id: "t4", date: "2026-10-05", merchant: "Equinox", category: "Subscriptions", amount: 230.00, type: "debit" },
        { id: "t5", date: "2026-10-08", merchant: "Amazon", category: "Shopping", amount: 45.99, type: "debit" },
        { id: "t6", date: "2026-10-09", merchant: "Uber", category: "Transport", amount: 24.50, type: "debit" },
        { id: "t7", date: "2026-10-11", merchant: "Sweetgreen", category: "Food & Dining", amount: 16.20, type: "debit" },
        { id: "t8", date: "2026-10-12", merchant: "Chase Direct Deposit", category: "Income", amount: 4500.00, type: "credit" }
    ],
    rawDocuments: [],
    financesSummary: {
        monthlyBurn: "$3,450.00",
        subscriptions: [
            { id: "sub_1", icon: "film", name: "Netflix Premium", cycle: "Monthly", nextDate: "2026-10-24", cost: 22.99, status: "Flagged" }, // Price increase
            { id: "sub_2", icon: "music", name: "Spotify Duo", cycle: "Monthly", nextDate: "2026-10-18", cost: 14.99, status: "Active" },
            { id: "sub_3", icon: "dumbbell", name: "Equinox", cycle: "Monthly", nextDate: "2026-11-01", cost: 230.00, status: "Active" },
            { id: "sub_4", icon: "cloud", name: "Google One", cycle: "Yearly", nextDate: "2027-01-12", cost: 99.99, status: "Active" }
        ],
        upcomingBills: [
            { id: "bill_1", icon: "zap", name: "ConEd Electricity", date: "2026-10-21", amount: 156.40, type: "Utility" },
            { id: "bill_2", icon: "home", name: "Apartment Rent", date: "2026-11-01", amount: 2400.00, type: "Housing" },
            { id: "bill_3", icon: "credit-card", name: "Chase Sapphire", date: "2026-10-28", amount: 1245.80, type: "Credit Card" },
            { id: "bill_4", icon: "music", name: "Spotify", date: "2026-10-18", amount: 14.99, type: "Entertainment" },
            { id: "bill_5", icon: "video", name: "Prime Video", date: "2026-10-20", amount: 8.99, type: "Entertainment" },
            { id: "bill_6", icon: "coffee", name: "Zomato", date: "2026-10-15", amount: 25.50, type: "Food Delivery" },
            { id: "bill_7", icon: "coffee", name: "Swiggy", date: "2026-10-16", amount: 18.20, type: "Food Delivery" },
            { id: "bill_8", icon: "film", name: "PVR Cinemas", date: "2026-10-19", amount: 15.00, type: "Entertainment" }
        ],
        chartData: {
            labels: ["Housing", "Food & Dining", "Subscriptions", "Utilities", "Misc"],
            data: [2100, 650, 367.97, 145.20, 186.83]
        }
    },
    systemLogs: [
        "Scanning inbox for actionable items...",
        "Cross-referencing calendar constraints...",
        "Analyzing subscription usage data...",
        "Categorizing newly downloaded documents...",
        "System optimized. Awaiting commands."
    ]
};

window.MOCK_DATA = MOCK_DATA;
