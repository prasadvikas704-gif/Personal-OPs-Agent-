// intelligenceEngine.js
// The "Brain" of the Chief of Staff app

class IntelligenceEngine {
    constructor(rawData) {
        this.data = rawData;
        this.currentLog = "System idle.";
        this.onLogUpdate = null;
        this.analyzedActions = [];
    }

    setLogCallback(callback) {
        this.onLogUpdate = callback;
    }

    log(message) {
        this.currentLog = message;
        console.log(`[AI Engine] ${message}`);
        if (this.onLogUpdate) {
            this.onLogUpdate(message);
        }
    }

    // Process raw inputs to generate actionable items
    processInputs() {
        this.log("Parsing incoming communications...");
        this.analyzedActions = [];
        let urgentCount = 0;

        // Process Emails
        this.data.rawEmails.forEach(email => {
            if (email.subject.includes("Lease Renewal")) {
                this.analyzedActions.push({
                    id: `act_${email.id}`,
                    icon: "file-signature",
                    title: "Sign 2026 Lease Agreement",
                    source: "Email (Property Mgmt)",
                    category: "Housing",
                    due: "Today, 5:00 PM",
                    status: "Action Needed",
                    statusColor: "danger",
                    action: "Sign via DocuSign",
                    isUrgent: true,
                    desc: "Property Management sent the 2026 lease. Rate secured if signed today."
                });
                urgentCount++;
            } else if (email.subject.includes("subscription price")) {
                this.analyzedActions.push({
                    id: `act_${email.id}`,
                    icon: "alert-triangle",
                    title: "Netflix Subscription Increase",
                    source: "Billing Notice",
                    category: "Subscriptions",
                    due: "Oct 24",
                    status: "Pending",
                    statusColor: "warning",
                    action: "1-Click Cancel",
                    isUrgent: true,
                    desc: "Your monthly rate is increasing from $19.99 to $22.99 next month."
                });
                urgentCount++;
            } else if (email.subject.includes("RSVP")) {
                this.analyzedActions.push({
                    id: `act_${email.id}`,
                    icon: "users",
                    title: "RSVP to Sarah's Wedding",
                    source: "Email (Sarah)",
                    category: "Personal",
                    due: "Oct 12",
                    status: "Pending",
                    statusColor: "warning",
                    action: "Auto-Fill RSVP",
                    isUrgent: false
                });
            }
        });

        // Process Documents for actions
        this.data.rawDocuments.forEach(doc => {
            if (doc.requiresAction && doc.actionableType === "form_fill") {
                this.analyzedActions.push({
                    id: `act_${doc.id}`,
                    icon: "file-text",
                    title: "Complete Health Questionnaire",
                    source: "Document Vault",
                    category: "Medical",
                    due: "Prior to Appointment",
                    status: "Not Started",
                    statusColor: "neutral",
                    action: "Auto-Fill Form",
                    isUrgent: false
                });
            }
        });
        
        return urgentCount;
    }

    getBriefing() {
        this.log("Compiling Daily Briefing...");
        const urgentCount = this.processInputs();
        
        const urgentItems = this.analyzedActions.filter(a => a.isUrgent);
        
        // Format upcoming meetings
        const upcoming = this.data.rawCalendar.map(cal => {
            const time = new Date(cal.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            return {
                icon: cal.title.includes("Dentist") ? "stethoscope" : "users",
                title: cal.title,
                time: time,
                location: cal.location
            };
        });

        let aiInsights = [];
        const nextMeeting = this.data.rawCalendar[0];
        if (nextMeeting && nextMeeting.title.includes("Q3 Planning")) {
            aiInsights.push("John mentioned the Q3 marketing budget in an email yesterday; I've attached it to the meeting context.");
        }
        
        // Detect utility anomaly
        const conedBill = this.data.rawTransactions.find(t => t.merchant === "ConEd");
        if (conedBill && conedBill.amount > 130) {
            aiInsights.push(`Your recent ConEd bill ($${conedBill.amount}) is 15% higher than your trailing average.`);
        }

        return {
            greeting: `Good morning, ${this.data.user.name.split(' ')[0]}. Here is the synthesized overview of your day.`,
            overview: `You have ${urgentCount} urgent items requiring attention today. Your Q3 planning meeting has been moved up by 30 minutes. Your electricity bill is higher than normal.`,
            urgentItems: urgentItems,
            upcoming: upcoming,
            aiInsights: aiInsights
        };
    }

    getActionCenter() {
        if (this.analyzedActions.length === 0) {
            this.processInputs();
        }
        return this.analyzedActions;
    }

    getFinancials() {
        return this.data.financesSummary;
    }

    getFullCalendar() {
        // Return all calendar events sorted by date
        const events = [...this.data.rawCalendar].sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
        
        return events.map(evt => {
            const start = new Date(evt.startTime);
            const end = new Date(evt.endTime);
            
            // Format time e.g., "10:30 AM"
            const timeString = `${start.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - ${end.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            
            // Format date e.g., "Oct 12"
            const dateString = start.toLocaleDateString([], {month: 'short', day: 'numeric'});

            return {
                id: evt.id,
                title: evt.title,
                time: timeString,
                date: dateString,
                location: evt.location,
                attendees: evt.attendees.length
            };
        });
    }

    getEventsForDate(dateString) {
        // dateString should be YYYY-MM-DD
        const targetDate = new Date(dateString);
        return this.data.rawCalendar.filter(evt => {
            const evtDate = new Date(evt.startTime);
            return evtDate.getFullYear() === targetDate.getFullYear() &&
                   evtDate.getMonth() === targetDate.getMonth() &&
                   evtDate.getDate() === targetDate.getDate();
        });
    }

    getUpcomingTimeline() {
        // Merge subscriptions and upcoming bills
        let timeline = [];
        const finances = this.data.financesSummary;
        
        finances.subscriptions.forEach(sub => {
            timeline.push({
                id: sub.id,
                icon: sub.icon,
                title: sub.name,
                date: sub.nextDate,
                amount: sub.cost,
                type: 'Subscription',
                isFlagged: sub.status === 'Flagged'
            });
        });
        
        if (finances.upcomingBills) {
            finances.upcomingBills.forEach(bill => {
                timeline.push({
                    id: bill.id,
                    icon: bill.icon,
                    title: bill.name,
                    date: bill.date,
                    amount: bill.amount,
                    type: bill.type,
                    isFlagged: false
                });
            });
        }
        
        // Sort by date closest first
        timeline.sort((a, b) => new Date(a.date) - new Date(b.date));
        return timeline;
    }

    getRecentTransactions() {
        // Sort by date, most recent first
        const sorted = [...this.data.rawTransactions].sort((a, b) => new Date(b.date) - new Date(a.date));
        return sorted.slice(0, 5); // Return top 5
    }

    getDocuments() {
        return this.data.rawDocuments.map(doc => {
            // Format size
            const sizeKB = doc.sizeBytes / 1024;
            const sizeStr = sizeKB > 1024 ? `${(sizeKB/1024).toFixed(1)} MB` : `${sizeKB.toFixed(0)} KB`;
            return {
                id: doc.id,
                icon: doc.name.includes("pdf") ? "file-text" : "file",
                name: doc.name,
                tags: doc.tags.join(", "),
                date: new Date(doc.dateAdded).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                dueDate: doc.dueDate ? new Date(doc.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No Expiry',
                rawDueDate: doc.dueDate || '',
                size: sizeStr,
                action: doc.requiresAction ? doc.actionableType : "View"
            };
        });
    }
}

// Expose globally
window.IntelligenceEngine = IntelligenceEngine;
