// Initialize
lucide.createIcons();

// DOM Elements
const viewsContainer = document.getElementById('views-container');
const navItems = document.querySelectorAll('.nav-item');
const viewTitle = document.getElementById('view-title');
const viewSubtitle = document.getElementById('view-subtitle');
const monitorText = document.getElementById('monitor-text');

// State
let currentView = 'briefing';
let financeChartInstance = null;
let engine = null;

async function initApp() {
    try {
        // Fetch data from backend
        updateMonitorText("Connecting to backend...");
        const res = await fetch('http://localhost:5000/api/data');
        if (!res.ok) throw new Error("Backend not reachable");
        const data = await res.json();
        
        window.MOCK_DATA = data;
        
        // Check for real Gmail Auth (if implemented)
        if (window.gmailService && window.gmailService.isAuthenticated()) {
            try {
                updateMonitorText("Fetching actual emails from Gmail API...");
                const realEmails = await window.gmailService.fetchRecentEmails(10);
                if (realEmails.length > 0) {
                    window.MOCK_DATA.rawEmails = realEmails;
                    window.MOCK_DATA.systemLogs.push(`Successfully fetched ${realEmails.length} recent emails.`);
                }
            } catch (e) {
                console.error(e);
                window.MOCK_DATA.systemLogs.push("Failed to fetch real emails. Falling back to simulated data.");
            }
        }

        // Initialize Intelligence Engine
        engine = new IntelligenceEngine(window.MOCK_DATA);
        
        // Set User Profile
        document.getElementById('user-name').textContent = engine.data.user.name;
        document.getElementById('user-role').textContent = engine.data.user.role;
        document.getElementById('user-avatar').src = engine.data.user.avatar;
        
        // Initial data processing
        engine.processInputs();
        updateActionBadge();

        // Setup File Upload Listener
        const docUploadInput = document.getElementById('document-upload');
        if (docUploadInput) {
            docUploadInput.addEventListener('change', handleFileUpload);
        }

        setupSearch();
        renderViews();
        setupNavigation();
        startBackgroundMonitor();
        generateNotifications();
        
        // Default View
        switchView('briefing');
        
    } catch (err) {
        console.error("Failed to load initial data from backend.", err);
        showToast("Failed to connect to backend server. Make sure Python server is running.", "x-circle");
    }
}

function updateActionBadge() {
    const badge = document.getElementById('action-badge');
    badge.textContent = '0';
    badge.style.display = 'none';
}

function setupNavigation() {
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            navItems.forEach(n => n.classList.remove('active'));
            const target = e.currentTarget;
            target.classList.add('active');
            
            const viewId = target.getAttribute('data-view');
            switchView(viewId);
        });
    });
}

function switchView(viewId) {
    currentView = viewId;
    
    // Hide all
    document.querySelectorAll('.view-section').forEach(view => {
        view.classList.remove('active');
    });
    
    // Show active
    const targetView = document.getElementById(`view-${viewId}`);
    if(targetView) targetView.classList.add('active');
    
    const briefingData = engine.getBriefing();
    
    // Update Header
    switch(viewId) {
        case 'briefing':
            viewTitle.textContent = "Daily Briefing";
            viewSubtitle.textContent = briefingData.greeting;
            break;
        case 'calendar':
            viewTitle.textContent = "Calendar";
            viewSubtitle.textContent = "Your full schedule — navigate across 20 years of dates.";
            break;
        case 'action-center':
            viewTitle.textContent = "Life Credits";
            viewSubtitle.textContent = "Tasks, approvals, and communications requiring your attention.";
            break;
        case 'financial-map':
            viewTitle.textContent = "Financial Map";
            viewSubtitle.textContent = "Your cash flow, active subscriptions, and commitments.";
            setTimeout(renderChart, 100); // slight delay to ensure DOM is visible
            break;
        case 'documents':
            viewTitle.textContent = "Document Vault";
            viewSubtitle.textContent = "Secure, automatically categorized storage for your important files.";
            break;
        case 'settings':
            viewTitle.textContent = "Configuration";
            viewSubtitle.textContent = "System preferences and connected external integrations.";
            break;
    }
}

function renderViews() {
    viewsContainer.innerHTML = `
        ${renderBriefingView()}
        ${renderCalendarView()}
        ${renderActionCenterView()}
        ${renderFinancialMapView()}
        ${renderDocumentsView()}
        <div id="view-settings" class="view-section">
            ${renderSettingsView()}
        </div>
    `;
    lucide.createIcons();
    attachActionListeners();
}

function renderSettingsView() {
    const bank = (window.MOCK_DATA && window.MOCK_DATA.bankDetails) || {};
    
    return `
        <!-- Bank Details Card -->
        <div class="card" style="margin-bottom: 24px;">
            <div class="card-header" style="margin-bottom: 20px;">
                <div class="card-title"><i data-lucide="landmark" class="card-icon"></i> Bank Details</div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 16px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Bank Name</label>
                        <input type="text" id="bank-name" value="${bank.bankName || ''}" placeholder="e.g. Chase, HDFC Bank" class="profile-input">
                    </div>
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Account Holder</label>
                        <input type="text" id="bank-holder" value="${bank.accountHolder || ''}" placeholder="Full name on account" class="profile-input">
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Account Number</label>
                        <input type="text" id="bank-account" value="${bank.accountNumber || ''}" placeholder="XXXX XXXX XXXX" class="profile-input" style="font-family: 'Outfit', monospace; letter-spacing: 1px;">
                    </div>
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">IFSC / Routing Code</label>
                        <input type="text" id="bank-ifsc" value="${bank.ifscCode || ''}" placeholder="e.g. HDFC0001234" class="profile-input" style="font-family: 'Outfit', monospace; letter-spacing: 1px;">
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Branch</label>
                        <input type="text" id="bank-branch" value="${bank.branch || ''}" placeholder="e.g. Main Street Branch" class="profile-input">
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px;">
                    <button class="btn btn-primary" onclick="saveBankDetails()" style="padding: 8px 20px;">
                        <i data-lucide="save" style="width: 14px; height: 14px;"></i> Save Bank Details
                    </button>
                </div>
            </div>
        </div>

        <!-- Payment PIN Card -->
        <div class="card" style="margin-bottom: 24px;">
            <div class="card-header" style="margin-bottom: 20px;">
                <div class="card-title"><i data-lucide="lock" class="card-icon"></i> Payment PIN</div>
                <span class="status-badge ${(window.MOCK_DATA && window.MOCK_DATA.paymentPin) ? 'status-success' : 'status-warning'}" style="font-size: 10px;">
                    ${(window.MOCK_DATA && window.MOCK_DATA.paymentPin) ? '🔒 Active' : '⚠️ Not Set'}
                </span>
            </div>
            <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">
                Set a 4-digit PIN to secure bill approvals. You'll be asked to enter it before any payment is processed.
            </p>
            <div style="display: flex; flex-direction: column; gap: 14px;">
                ${(window.MOCK_DATA && window.MOCK_DATA.paymentPin) ? `
                <div>
                    <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Current PIN</label>
                    <input type="password" id="settings-old-pin" maxlength="4" placeholder="••••" class="profile-input" style="max-width: 140px; text-align: center; font-size: 18px; letter-spacing: 8px;">
                </div>
                ` : ''}
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">${(window.MOCK_DATA && window.MOCK_DATA.paymentPin) ? 'New PIN' : 'Set PIN'}</label>
                        <input type="password" id="settings-new-pin" maxlength="4" placeholder="••••" class="profile-input" style="text-align: center; font-size: 18px; letter-spacing: 8px;">
                    </div>
                    <div>
                        <label style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; display: block;">Confirm PIN</label>
                        <input type="password" id="settings-confirm-pin" maxlength="4" placeholder="••••" class="profile-input" style="text-align: center; font-size: 18px; letter-spacing: 8px;">
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px;">
                    <button class="btn btn-primary" onclick="savePaymentPin()" style="padding: 8px 20px;">
                        <i data-lucide="shield-check" style="width: 14px; height: 14px;"></i> ${(window.MOCK_DATA && window.MOCK_DATA.paymentPin) ? 'Update PIN' : 'Set PIN'}
                    </button>
                </div>
            </div>
        </div>

        <!-- Connected Accounts -->
        <div class="card">
            <div class="card-header">
                <div class="card-title"><i data-lucide="plug" class="card-icon"></i> Connected Accounts</div>
            </div>
            <div class="item-list">
                <div class="list-item">
                    <div class="item-icon-box"><i data-lucide="mail"></i></div>
                    <div class="item-content">
                        <div class="item-title">Gmail</div>
                        <div class="item-desc">Synced 2 mins ago</div>
                    </div>
                    <span class="status-badge status-success" style="font-size: 10px;">Connected</span>
                </div>
                <div class="list-item">
                    <div class="item-icon-box"><i data-lucide="landmark"></i></div>
                    <div class="item-content">
                        <div class="item-title">${bank.bankName || 'Bank Account'}</div>
                        <div class="item-desc">${bank.accountNumber ? 'Account ending ****' + bank.accountNumber.slice(-4) : 'Not configured'}</div>
                    </div>
                    <span class="status-badge ${bank.accountNumber ? 'status-success' : 'status-warning'}" style="font-size: 10px;">${bank.accountNumber ? 'Connected' : 'Setup Required'}</span>
                </div>
            </div>
        </div>
    `;
}

let currentCalendarMonth = new Date().getMonth();
let currentCalendarYear = new Date().getFullYear();

function renderCalendarView() {
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    
    // Generate Year Options (-10 to +10 years)
    const currentYearReal = new Date().getFullYear();
    let yearOptionsHTML = '';
    for (let y = currentYearReal - 10; y <= currentYearReal + 10; y++) {
        yearOptionsHTML += `<option value="${y}" ${y === currentCalendarYear ? 'selected' : ''}>${y}</option>`;
    }

    let monthOptionsHTML = '';
    monthNames.forEach((m, idx) => {
        monthOptionsHTML += `<option value="${idx}" ${idx === currentCalendarMonth ? 'selected' : ''}>${m}</option>`;
    });

    // Days Header
    const daysHeaderHTML = dayNames.map(day => `<div class="calendar-day-name">${day}</div>`).join('');

    // Calendar Grid Logic
    const firstDay = new Date(currentCalendarYear, currentCalendarMonth, 1).getDay();
    const daysInMonth = new Date(currentCalendarYear, currentCalendarMonth + 1, 0).getDate();
    
    // Get previous month's days to fill leading empty cells
    const prevMonthDays = new Date(currentCalendarYear, currentCalendarMonth, 0).getDate();
    
    let gridHTML = '';
    
    // Fill leading cells with previous month's dates (grayed out)
    for (let i = 0; i < firstDay; i++) {
        const prevDay = prevMonthDays - firstDay + 1 + i;
        gridHTML += `<div class="calendar-cell other-month"><div class="calendar-date-number">${prevDay}</div></div>`;
    }

    // Days of the current month
    const today = new Date();
    const calendarNotes = (window.MOCK_DATA && window.MOCK_DATA.calendarNotes) || {};
    
    for (let day = 1; day <= daysInMonth; day++) {
        const isToday = day === today.getDate() && currentCalendarMonth === today.getMonth() && currentCalendarYear === today.getFullYear();
        const isSunday = new Date(currentCalendarYear, currentCalendarMonth, day).getDay() === 0;
        const dateStr = `${currentCalendarYear}-${String(currentCalendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const events = engine.getEventsForDate(dateStr);
        let eventsHTML = '';
        if (events.length > 0) {
            eventsHTML = events.map(e => `
                <div class="calendar-event" title="${e.title} at ${e.location}">
                    ${new Date(e.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - ${e.title}
                </div>
            `).join('');
        }

        // Check for notes on this date
        const dateNotes = calendarNotes[dateStr] || [];
        let notesHTML = '';
        if (dateNotes.length > 0) {
            notesHTML = dateNotes.slice(0, 2).map(n => {
                const emoji = n.type === 'appointment' ? '📅' : n.type === 'task' ? '✅' : '📌';
                const typeClass = n.type === 'appointment' ? 'cal-note-appointment' : n.type === 'task' ? 'cal-note-task' : 'cal-note-reminder';
                const timeStr = n.time ? `<span class="cal-note-time">${n.time}</span> ` : '';
                return `<div class="cal-note-item ${typeClass}" title="${n.text}">${emoji} ${timeStr}${n.text}</div>`;
            }).join('');
            if (dateNotes.length > 2) {
                notesHTML += `<div class="cal-note-more">+${dateNotes.length - 2} more</div>`;
            }
        }

        const hasNotes = dateNotes.length > 0 ? 'has-notes' : '';

        gridHTML += `
            <div class="calendar-cell ${isToday ? 'today' : ''} ${isSunday ? 'sunday' : ''} ${hasNotes}" onclick="openNotesModal('${dateStr}')" style="cursor: pointer;">
                <div class="calendar-date-number">${day}${dateNotes.length > 0 ? `<span class="cal-note-dot"></span>` : ''}</div>
                ${eventsHTML}
                ${notesHTML}
            </div>
        `;
    }

    // Fill trailing cells with next month's dates (grayed out)
    const totalCells = firstDay + daysInMonth;
    const trailingCells = (7 - (totalCells % 7)) % 7;
    for (let i = 1; i <= trailingCells; i++) {
        gridHTML += `<div class="calendar-cell other-month"><div class="calendar-date-number">${i}</div></div>`;
    }

    return `
        <div id="view-calendar" class="view-section">
            <div class="card calendar-container">
                <div class="calendar-header-controls" style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 16px;">
                    <button class="nav-btn" onclick="navigateCalendar(-1)" title="Previous Month"><i data-lucide="chevron-left"></i></button>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <select id="calendar-month-select" style="background: var(--surface-200); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 12px; font-size: 14px; cursor: pointer; outline: none;" onchange="jumpCalendarMonth(this.value)">
                            ${monthOptionsHTML}
                        </select>
                        <select id="calendar-year-select" style="background: var(--surface-200); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 12px; font-size: 14px; cursor: pointer; outline: none;" onchange="jumpCalendarDate(this.value)">
                            ${yearOptionsHTML}
                        </select>
                        <button class="btn btn-secondary" style="padding: 6px 14px; font-size: 12px;" onclick="jumpToToday()">Today</button>
                    </div>
                    <button class="nav-btn" onclick="navigateCalendar(1)" title="Next Month"><i data-lucide="chevron-right"></i></button>
                </div>
                
                <div class="calendar-grid">
                    ${daysHeaderHTML}
                    ${gridHTML}
                </div>
            </div>
        </div>
    `;
}

// Navigation Functions
window.navigateCalendar = function(direction) {
    currentCalendarMonth += direction;
    if (currentCalendarMonth < 0) {
        currentCalendarMonth = 11;
        currentCalendarYear--;
    } else if (currentCalendarMonth > 11) {
        currentCalendarMonth = 0;
        currentCalendarYear++;
    }
    
    // Re-render only the calendar view, but since renderViews wipes everything, we do this:
    renderViews();
    switchView('calendar');
};

window.jumpCalendarDate = function(yearStr) {
    const newYear = parseInt(yearStr);
    currentCalendarYear = newYear;
    renderViews();
    switchView('calendar');
};

window.jumpCalendarMonth = function(monthStr) {
    const newMonth = parseInt(monthStr);
    currentCalendarMonth = newMonth;
    renderViews();
    switchView('calendar');
};

window.jumpToToday = function() {
    const now = new Date();
    currentCalendarMonth = now.getMonth();
    currentCalendarYear = now.getFullYear();
    renderViews();
    switchView('calendar');
};

// Calendar Notes Functions
window._currentNoteDate = null;

window.openNotesModal = async function(dateStr) {
    window._currentNoteDate = dateStr;
    
    // Format the date nicely for the title
    const dateParts = dateStr.split('-');
    const dateObj = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
    const formatted = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    document.getElementById('notes-modal-title').textContent = formatted;
    
    // Fetch latest notes from backend
    try {
        const res = await fetch(`/api/notes/${dateStr}`);
        const data = await res.json();
        
        // Update local state
        if (!window.MOCK_DATA.calendarNotes) window.MOCK_DATA.calendarNotes = {};
        window.MOCK_DATA.calendarNotes[dateStr] = data.notes;
        
        renderNotesList(data.notes, dateStr);
    } catch(e) {
        const localNotes = (window.MOCK_DATA.calendarNotes || {})[dateStr] || [];
        renderNotesList(localNotes, dateStr);
    }
    
    document.getElementById('notes-modal').style.display = 'flex';
    document.getElementById('note-text-input').value = '';
    document.getElementById('note-text-input').focus();
    lucide.createIcons();
};

function renderNotesList(notes, dateStr) {
    const listEl = document.getElementById('notes-list');
    
    if (!notes || notes.length === 0) {
        listEl.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--text-muted);">
                <i data-lucide="sticky-note" style="width: 24px; height: 24px; margin-bottom: 8px; opacity: 0.4;"></i>
                <p style="font-size: 13px;">No notes for this day. Add one below!</p>
            </div>`;
        lucide.createIcons();
        return;
    }
    
    listEl.innerHTML = notes.map(note => {
        const emoji = note.type === 'appointment' ? '📅' : note.type === 'task' ? '✅' : '📌';
        const typeLabel = note.type.charAt(0).toUpperCase() + note.type.slice(1);
        const createdTime = new Date(note.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const scheduledTime = note.time ? `<span style="font-weight: 600; color: var(--accent-primary);">⏰ ${note.time}</span> • ` : '';
        
        return `
            <div class="note-item" style="display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; background: var(--surface-200); border-radius: 8px; margin-bottom: 8px;">
                <span style="font-size: 16px; margin-top: 1px;">${emoji}</span>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-size: 13px; font-weight: 500; color: var(--text-primary); word-break: break-word;">${note.text}</div>
                    <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">${scheduledTime}${typeLabel} • Added at ${createdTime}</div>
                </div>
                <button class="btn btn-secondary" style="padding: 4px 6px; min-width: unset; color: var(--danger);" onclick="deleteCalendarNote('${dateStr}', '${note.id}')" title="Delete">
                    <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
                </button>
            </div>
        `;
    }).join('');
    lucide.createIcons();
}

window.saveCalendarNote = async function() {
    const textInput = document.getElementById('note-text-input');
    const typeSelect = document.getElementById('note-type-select');
    const timeInput = document.getElementById('note-time-input');
    const text = textInput.value.trim();
    const noteType = typeSelect.value;
    const noteTime = timeInput.value || '';
    
    if (!text) {
        showToast("Please enter a note.", "alert-circle");
        return;
    }
    
    try {
        const res = await fetch('/api/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: window._currentNoteDate,
                text: text,
                type: noteType,
                time: noteTime
            })
        });
        const data = await res.json();
        
        if (data.success) {
            // Update local state
            if (!window.MOCK_DATA.calendarNotes) window.MOCK_DATA.calendarNotes = {};
            if (!window.MOCK_DATA.calendarNotes[window._currentNoteDate]) {
                window.MOCK_DATA.calendarNotes[window._currentNoteDate] = [];
            }
            window.MOCK_DATA.calendarNotes[window._currentNoteDate].push(data.note);
            
            // Re-render notes list
            renderNotesList(window.MOCK_DATA.calendarNotes[window._currentNoteDate], window._currentNoteDate);
            
            // Clear input
            textInput.value = '';
            timeInput.value = '';
            textInput.focus();
            
            // Re-render calendar to show indicator
            renderViews();
            switchView('calendar');
            
            // Re-open modal (since renderViews recreates DOM)
            document.getElementById('notes-modal').style.display = 'flex';
            renderNotesList(window.MOCK_DATA.calendarNotes[window._currentNoteDate], window._currentNoteDate);
            document.getElementById('notes-modal-title').textContent = new Date(window._currentNoteDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
            lucide.createIcons();
            
            showToast("Note added!", "check-circle");
        }
    } catch(e) {
        console.error("Failed to save note", e);
        showToast("Failed to save note.", "x-circle");
    }
};

window.deleteCalendarNote = async function(dateStr, noteId) {
    try {
        const res = await fetch(`/api/notes/${dateStr}/${noteId}`, { method: 'DELETE' });
        const data = await res.json();
        
        if (data.success) {
            // Update local state
            const notes = window.MOCK_DATA.calendarNotes[dateStr] || [];
            window.MOCK_DATA.calendarNotes[dateStr] = notes.filter(n => n.id !== noteId);
            if (window.MOCK_DATA.calendarNotes[dateStr].length === 0) {
                delete window.MOCK_DATA.calendarNotes[dateStr];
            }
            
            // Re-render
            renderNotesList(window.MOCK_DATA.calendarNotes[dateStr] || [], dateStr);
            renderViews();
            switchView('calendar');
            
            // Keep modal open
            document.getElementById('notes-modal').style.display = 'flex';
            renderNotesList(window.MOCK_DATA.calendarNotes[dateStr] || [], dateStr);
            document.getElementById('notes-modal-title').textContent = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
            lucide.createIcons();
            
            showToast("Note deleted.", "trash-2");
        }
    } catch(e) {
        console.error("Failed to delete note", e);
    }
};

function renderBriefingView() {
    const briefingData = engine.getBriefing();
    
    const urgentHTML = briefingData.urgentItems.map(item => `
        <div class="list-item ${item.statusColor}" id="briefing-item-${item.id}">
            <div class="item-icon-box"><i data-lucide="${item.icon}"></i></div>
            <div class="item-content">
                <div class="item-title">${item.title}</div>
                <div class="item-desc">${item.desc}</div>
            </div>
            <button class="btn btn-primary action-trigger" data-id="${item.id}" data-action="${item.action}">
                ${item.action}
            </button>
        </div>
    `).join('') || '<div class="item-desc">No urgent items.</div>';

    const upcomingHTML = briefingData.upcoming.map(item => `
        <div class="list-item">
            <div class="item-icon-box"><i data-lucide="${item.icon}"></i></div>
            <div class="item-content">
                <div class="item-title">${item.title}</div>
                <div class="item-desc">${item.time} • ${item.location}</div>
            </div>
        </div>
    `).join('') || '<div class="item-desc">No upcoming events today.</div>';

    const insightsHTML = briefingData.aiInsights.map(insight => `
        <div style="display: flex; gap: 8px; align-items: flex-start; margin-bottom: 8px;">
            <i data-lucide="sparkles" style="width: 16px; color: var(--accent-primary); margin-top: 4px;"></i>
            <div class="ai-insight-text">${insight}</div>
        </div>
    `).join('');

    return `
        <div id="view-briefing" class="view-section">
            <div class="hero-card">
                <div class="ai-insight-title">
                    <i data-lucide="bot"></i> AI Summary
                </div>
                <div class="ai-insight-text" style="margin-bottom: 20px;">
                    ${briefingData.overview}
                </div>
                ${insightsHTML}
            </div>
            
            <div class="dashboard-grid">
                <div class="card">
                    <div class="card-header">
                        <div class="card-title">
                            <i data-lucide="zap" class="card-icon" style="color: var(--danger)"></i> Immediate Action
                        </div>
                    </div>
                    <div class="item-list">
                        ${urgentHTML}
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <div class="card-title">
                            <i data-lucide="calendar-clock" class="card-icon"></i> Schedule & Upcoming
                        </div>
                    </div>
                    <div class="item-list">
                        ${upcomingHTML}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderActionCenterView() {
    const lc = (window.MOCK_DATA && window.MOCK_DATA.lifeCredits) || { totalPoints: 0, tier: 'Bronze', pointsHistory: [], rewards: [] };
    const points = lc.totalPoints || 0;
    const tier = lc.tier || 'Bronze';
    
    // Tier progress
    const tiers = [
        { name: 'Bronze', min: 0, icon: '🥉' },
        { name: 'Silver', min: 1000, icon: '🥈' },
        { name: 'Gold', min: 2500, icon: '🥇' },
        { name: 'Platinum', min: 5000, icon: '💎' },
        { name: 'Diamond', min: 10000, icon: '👑' }
    ];
    const currentTierIdx = tiers.findIndex(t => t.name === tier);
    const nextTier = tiers[currentTierIdx + 1];
    const currentTierMin = tiers[currentTierIdx]?.min || 0;
    const nextTierMin = nextTier ? nextTier.min : currentTierMin;
    const progress = nextTier ? Math.min(100, ((points - currentTierMin) / (nextTierMin - currentTierMin)) * 100) : 100;
    
    // Points history — show ALL entries
    const history = (lc.pointsHistory || []).sort((a, b) => new Date(b.date) - new Date(a.date));
    const totalEarned = history.filter(h => h.type === 'earn').reduce((s, h) => s + h.points, 0);
    const totalSpent = history.filter(h => h.type === 'redeem').reduce((s, h) => s + Math.abs(h.points), 0);
    
    const buildHistoryItem = (h) => `
        <div class="list-item lc-history-item" data-lc-type="${h.type}" style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle);">
            <div class="item-icon-box" style="width: 32px; height: 32px; background: ${h.type === 'earn' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'}; color: ${h.type === 'earn' ? 'var(--success)' : 'var(--danger)'};">
                <i data-lucide="${h.icon}" style="width: 14px; height: 14px;"></i>
            </div>
            <div class="item-content" style="flex: 1;">
                <div class="item-title" style="font-size: 13px;">${h.desc}</div>
                <div class="item-desc">${new Date(h.date).toLocaleDateString('en-US', {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'})}</div>
            </div>
            <div style="font-weight: 700; font-size: 14px; color: ${h.type === 'earn' ? 'var(--success)' : 'var(--danger)'};">
                ${h.type === 'earn' ? '+' : ''}${h.points}
            </div>
        </div>
    `;
    const historyHTML = history.map(buildHistoryItem).join('');
    
    // Rewards catalog
    const rewardsHTML = (lc.rewards || []).map(r => {
        const canAfford = points >= r.cost;
        return `
        <div class="card lc-reward-card" style="padding: 16px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                <div class="item-icon-box" style="width: 36px; height: 36px; background: rgba(245,230,200,0.1); color: var(--accent-primary);">
                    <i data-lucide="${r.icon}" style="width: 16px; height: 16px;"></i>
                </div>
                <div>
                    <div style="font-weight: 600; font-size: 13px;">${r.name}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${r.desc}</div>
                </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: 700; font-size: 14px; color: var(--accent-primary);">${r.cost} pts</span>
                <button class="btn ${canAfford ? 'btn-primary' : 'btn-secondary'}" style="padding: 5px 14px; font-size: 11px; ${canAfford ? '' : 'opacity: 0.5; cursor: not-allowed;'}" ${canAfford ? `onclick="redeemReward('${r.id}')"` : 'disabled'}>
                    <i data-lucide="gift" style="width: 12px; height: 12px;"></i> ${canAfford ? 'Redeem' : 'Need ' + (r.cost - points) + ' more'}
                </button>
            </div>
        </div>`;
    }).join('');

    return `
        <div id="view-action-center" class="view-section">
            <!-- Points Balance Hero -->
            <div class="card lc-hero" style="padding: 28px 32px; margin-bottom: 24px; background: linear-gradient(135deg, rgba(245,230,200,0.08), rgba(59,130,246,0.05)); border: 1px solid rgba(245,230,200,0.15);">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
                    <div>
                        <div style="font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px;">Your Life Credits</div>
                        <div style="display: flex; align-items: baseline; gap: 8px;">
                            <span style="font-family: var(--font-display); font-size: 42px; font-weight: 800; color: var(--accent-primary);">${points.toLocaleString()}</span>
                            <span style="font-size: 16px; color: var(--text-muted);">points</span>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 28px; margin-bottom: 2px;">${tiers[currentTierIdx]?.icon || '🥉'}</div>
                        <span class="status-badge status-success" style="font-size: 11px; font-weight: 700;">${tier} Tier</span>
                    </div>
                </div>
                <!-- Quick stats -->
                <div style="display: flex; gap: 20px; margin-top: 16px;">
                    <div style="font-size: 12px; color: var(--success);"><strong>▲ ${totalEarned.toLocaleString()}</strong> <span style="color: var(--text-muted);">earned</span></div>
                    <div style="font-size: 12px; color: var(--danger);"><strong>▼ ${totalSpent.toLocaleString()}</strong> <span style="color: var(--text-muted);">redeemed</span></div>
                    <div style="font-size: 12px; color: var(--text-muted);"><strong>${history.length}</strong> transactions</div>
                </div>
                ${nextTier ? `
                <div style="margin-top: 12px;">
                    <div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted); margin-bottom: 4px;">
                        <span>${tier}</span>
                        <span>${nextTier.icon} ${nextTier.name} — ${nextTierMin - points} pts to go</span>
                    </div>
                    <div style="height: 6px; border-radius: 3px; background: rgba(255,255,255,0.06); overflow: hidden;">
                        <div style="height: 100%; width: ${progress}%; border-radius: 3px; background: linear-gradient(90deg, var(--accent-primary), var(--accent-secondary)); transition: width 0.5s ease;"></div>
                    </div>
                </div>` : `
                <div style="margin-top: 12px; font-size: 12px; color: var(--accent-primary);">🎉 You've reached the highest tier!</div>
                `}
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                <!-- Points History -->
                <div class="card" style="padding: 0;">
                    <div class="card-header" style="padding: 16px 20px; flex-wrap: wrap; gap: 8px;">
                        <div class="card-title"><i data-lucide="history" class="card-icon"></i> Points History</div>
                        <div style="display: flex; gap: 6px;">
                            <button class="btn btn-primary lc-filter-btn" data-filter="all" onclick="filterLcHistory('all')" style="padding: 3px 10px; font-size: 10px;">All</button>
                            <button class="btn btn-secondary lc-filter-btn" data-filter="earn" onclick="filterLcHistory('earn')" style="padding: 3px 10px; font-size: 10px;">Earned</button>
                            <button class="btn btn-secondary lc-filter-btn" data-filter="redeem" onclick="filterLcHistory('redeem')" style="padding: 3px 10px; font-size: 10px;">Redeemed</button>
                        </div>
                    </div>
                    <div id="lc-history-list" style="padding: 0 20px 16px; max-height: 420px; overflow-y: auto;">
                        ${historyHTML || '<p style="color: var(--text-muted); text-align: center; padding: 20px;">No activity yet.</p>'}
                    </div>
                </div>
                
                <!-- Rewards Catalog -->
                <div>
                    <div class="card-header" style="margin-bottom: 12px;">
                        <div class="card-title"><i data-lucide="gift" class="card-icon"></i> Redeem Rewards</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        ${rewardsHTML}
                    </div>
                </div>
            </div>

            <!-- How to Earn -->
            <div class="card" style="margin-top: 24px; padding: 20px;">
                <div class="card-title" style="margin-bottom: 14px;"><i data-lucide="sparkles" class="card-icon"></i> How to Earn Points</div>
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
                    <div style="text-align: center; padding: 12px; background: rgba(255,255,255,0.02); border-radius: 10px; border: 1px solid var(--border-subtle);">
                        <i data-lucide="credit-card" style="width: 20px; height: 20px; color: var(--accent-primary); margin-bottom: 6px;"></i>
                        <div style="font-size: 11px; font-weight: 600;">Pay Bills</div>
                        <div style="font-size: 10px; color: var(--success);">+25–500 pts</div>
                    </div>
                    <div style="text-align: center; padding: 12px; background: rgba(255,255,255,0.02); border-radius: 10px; border: 1px solid var(--border-subtle);">
                        <i data-lucide="log-in" style="width: 20px; height: 20px; color: var(--accent-primary); margin-bottom: 6px;"></i>
                        <div style="font-size: 11px; font-weight: 600;">Daily Login</div>
                        <div style="font-size: 10px; color: var(--success);">+50 pts</div>
                    </div>
                    <div style="text-align: center; padding: 12px; background: rgba(255,255,255,0.02); border-radius: 10px; border: 1px solid var(--border-subtle);">
                        <i data-lucide="flame" style="width: 20px; height: 20px; color: var(--accent-primary); margin-bottom: 6px;"></i>
                        <div style="font-size: 11px; font-weight: 600;">Login Streak</div>
                        <div style="font-size: 10px; color: var(--success);">+500 pts / 7 days</div>
                    </div>
                    <div style="text-align: center; padding: 12px; background: rgba(255,255,255,0.02); border-radius: 10px; border: 1px solid var(--border-subtle);">
                        <i data-lucide="upload" style="width: 20px; height: 20px; color: var(--accent-primary); margin-bottom: 6px;"></i>
                        <div style="font-size: 11px; font-weight: 600;">Upload Docs</div>
                        <div style="font-size: 10px; color: var(--success);">+75 pts</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderFinancialMapView() {
    const finances = engine.getFinancials();
    const subsHTML = finances.subscriptions.map(sub => {
        const isFlagged = sub.status === "Flagged";
        const badgeClass = isFlagged ? "status-warning" : "status-success";
        return `
        <div class="list-item ${isFlagged ? 'warning' : ''}" id="sub-item-${sub.id}">
            <div class="item-icon-box"><i data-lucide="${sub.icon}"></i></div>
            <div class="item-content">
                <div class="item-title">${sub.name}</div>
                <div class="item-desc">${sub.cycle} • Next: ${new Date(sub.nextDate).toLocaleDateString('en-US', {month:'short', day:'numeric'})}</div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                <div style="font-weight: 600; color: var(--text-100);">$${sub.cost.toFixed(2)}</div>
                <span class="status-badge ${badgeClass}" style="font-size: 0.6rem; padding: 2px 6px;">${sub.status}</span>
            </div>
            ${isFlagged ? `<button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px; margin-left: 8px;" onclick="openPaymentModal('subscription', '${sub.id}', ${sub.cost})">Update</button>` : ''}
        </div>
    `}).join('');

    let billsHTML = finances.upcomingBills.map(bill => `
        <div class="list-item">
            <div class="item-icon-box"><i data-lucide="${bill.icon}"></i></div>
            <div class="item-content">
                <div class="item-title">${bill.name}</div>
                <div class="item-desc">Due: ${new Date(bill.date).toLocaleDateString('en-US', {month:'short', day:'numeric'})}</div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                <div style="font-weight: 600; color: var(--text-primary);">$${bill.amount.toFixed(2)}</div>
            </div>
            <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px; margin-left: 8px;" onclick="approveBill('${bill.id}', ${bill.amount}, '${bill.name.replace(/'/g, "\\'")}')" >
                <i data-lucide="check" style="width: 12px; height: 12px;"></i> Approve
            </button>
        </div>
    `).join('');

    if (finances.upcomingBills.length === 0) {
        billsHTML = `<div class="item-desc" style="padding: 16px; text-align: center;">No upcoming bills. You're all caught up!</div>`;
    }

    const payButtonHTML = finances.upcomingBills.length > 0 ? 
        `<button class="btn btn-primary" style="width: 100%; justify-content: center; margin-top: 16px;" onclick="approveAllBills()">
            <i data-lucide="check-check" style="width: 16px; height: 16px;"></i> Approve All Bills
         </button>` : '';

    const walletBalance = finances.walletBalance || 0;

    return `
        <div id="view-financial-map" class="view-section">
            <!-- Wallet Card -->
            <div class="card wallet-card" style="margin-bottom: 24px;">
                <div class="card-header" style="margin-bottom: 16px;">
                    <div class="card-title"><i data-lucide="wallet" class="card-icon" style="color: var(--accent-primary);"></i> My Wallet</div>
                </div>
                <div style="display: flex; align-items: center; gap: 32px; flex-wrap: wrap;">
                    <div style="flex: 1; min-width: 200px;">
                        <div style="font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px;">Available Balance</div>
                        <div id="wallet-balance-display" style="font-size: 36px; font-weight: 700; font-family: 'Outfit', sans-serif; background: linear-gradient(135deg, #8b5cf6, #3b82f6); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">$${walletBalance.toFixed(2)}</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 12px; flex: 1; min-width: 280px;">
                        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                            <button class="btn btn-secondary wallet-quick-btn" onclick="addMoneyToWallet(50)" style="padding: 6px 14px; font-size: 12px;">+$50</button>
                            <button class="btn btn-secondary wallet-quick-btn" onclick="addMoneyToWallet(100)" style="padding: 6px 14px; font-size: 12px;">+$100</button>
                            <button class="btn btn-secondary wallet-quick-btn" onclick="addMoneyToWallet(500)" style="padding: 6px 14px; font-size: 12px;">+$500</button>
                            <button class="btn btn-secondary wallet-quick-btn" onclick="addMoneyToWallet(1000)" style="padding: 6px 14px; font-size: 12px;">+$1,000</button>
                        </div>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            <input type="number" id="wallet-custom-amount" placeholder="Custom amount" min="1" step="0.01"
                                style="flex: 1; padding: 8px 12px; background: var(--surface-200); border: 1px solid var(--border-color); border-radius: 6px; color: var(--text-primary); font-size: 14px; outline: none;">
                            <button class="btn btn-primary" onclick="addCustomMoneyToWallet()" style="padding: 8px 16px; font-size: 13px; white-space: nowrap;">
                                <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="dashboard-grid">
                <div class="card">
                    <div class="card-header" style="margin-bottom: 16px;">
                        <div class="card-title"><i data-lucide="pie-chart" class="card-icon"></i> Cash Flow Overview</div>
                    </div>
                    <div class="finance-stats">
                        <div class="stat-group">
                            <span class="stat-label">Monthly Burn Rate</span>
                            <span class="stat-value">${finances.monthlyBurn}</span>
                        </div>
                    </div>
                    <div class="chart-wrapper">
                        <canvas id="financeChart"></canvas>
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 24px;">
                    <div class="card">
                        <div class="card-header" style="margin-bottom: 16px;">
                            <div class="card-title"><i data-lucide="file-text" class="card-icon"></i> Upcoming Bills</div>
                        </div>
                        <div class="item-list">
                            ${billsHTML}
                        </div>
                        ${payButtonHTML}
                    </div>
                    <div class="card">
                        <div class="card-header" style="margin-bottom: 16px;">
                            <div class="card-title"><i data-lucide="repeat" class="card-icon"></i> Subscriptions</div>
                        </div>
                        <div class="item-list">
                            ${subsHTML}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Transaction History -->
            <div class="card" style="margin-top: 24px;">
                <div class="card-header" style="margin-bottom: 16px;">
                    <div class="card-title"><i data-lucide="history" class="card-icon"></i> Recent Transactions</div>
                </div>
                ${renderTransactionHistory()}
            </div>
        </div>
    `;
}

function renderTransactionHistory() {
    const history = (window.MOCK_DATA && window.MOCK_DATA.transactionHistory) || [];
    
    if (history.length === 0) {
        return `<div class="item-desc" style="padding: 24px; text-align: center; color: var(--text-muted);">
            <i data-lucide="receipt" style="width: 32px; height: 32px; margin-bottom: 8px; opacity: 0.4;"></i>
            <p>No transactions yet. Your payment history will appear here.</p>
        </div>`;
    }

    const recentTxns = history.slice(0, 15);
    
    const rows = recentTxns.map(txn => {
        const date = new Date(txn.date);
        const timeAgo = getTimeAgo(date);
        const dateFormatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const timeFormatted = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        
        const isCredit = txn.type === 'credit';
        const amountColor = isCredit ? 'var(--success)' : 'var(--text-primary)';
        const amountPrefix = isCredit ? '+' : '-';
        const icon = isCredit ? 'arrow-down-left' : 'arrow-up-right';
        const iconBg = isCredit ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';
        const iconColor = isCredit ? 'var(--success)' : 'var(--danger)';
        
        const methodBadge = txn.method === 'wallet' ? 
            '<span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(139,92,246,0.15); color: var(--accent-primary);">Wallet</span>' :
            txn.method === 'card' ?
            '<span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(59,130,246,0.15); color: #3b82f6;">Card</span>' :
            '<span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(16,185,129,0.15); color: var(--success);">Bank</span>';

        return `
            <div class="list-item txn-row" style="padding: 12px 16px;">
                <div class="item-icon-box" style="background: ${iconBg};">
                    <i data-lucide="${icon}" style="color: ${iconColor};"></i>
                </div>
                <div class="item-content" style="flex: 1;">
                    <div class="item-title" style="font-size: 13px;">${txn.description}</div>
                    <div class="item-desc" style="font-size: 11px; display: flex; align-items: center; gap: 6px;">
                        ${dateFormatted} • ${timeFormatted} ${methodBadge}
                    </div>
                </div>
                <div style="text-align: right; margin-right: 8px;">
                    <div style="font-weight: 600; font-size: 14px; color: ${amountColor};">${amountPrefix}$${txn.amount.toFixed(2)}</div>
                    <div style="font-size: 10px; color: var(--text-muted);">${timeAgo}</div>
                </div>
                <button class="btn btn-secondary txn-print-btn" onclick="printHistoryReceipt('${txn.id}')" title="Print Receipt" style="padding: 6px 8px; min-width: unset;">
                    <i data-lucide="printer" style="width: 14px; height: 14px;"></i>
                </button>
            </div>
        `;
    }).join('');

    return `<div class="item-list">${rows}</div>`;
}

window.printHistoryReceipt = function(txnId) {
    const history = (window.MOCK_DATA && window.MOCK_DATA.transactionHistory) || [];
    const txn = history.find(t => t.id === txnId);
    if (!txn) return;

    const date = new Date(txn.date);
    const dateStr = date.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const methodText = txn.method === 'wallet' ? 'Wallet' : txn.method === 'card' ? 'Credit/Debit Card' : 'Bank Transfer';
    const isCredit = txn.type === 'credit';
    const typeLabel = isCredit ? 'Credit (Top-Up)' : 'Debit (Payment)';

    const printWindow = window.open('', '_blank', 'width=400,height=600');
    printWindow.document.write(`
        <html>
        <head>
            <title>Receipt - ${txn.id.toUpperCase()}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; padding: 32px; max-width: 380px; margin: 0 auto; color: #1a1a2e; }
                h1 { text-align: center; font-size: 18px; margin-bottom: 4px; }
                .amount { text-align: center; font-size: 32px; font-weight: 700; margin: 12px 0 20px; color: ${isCredit ? '#10b981' : '#1a1a2e'}; }
                .status { text-align: center; color: #10b981; font-size: 14px; margin-bottom: 8px; }
                .type-badge { text-align: center; font-size: 12px; color: #666; margin-bottom: 4px; }
                .divider { border-top: 1px dashed #ccc; margin: 12px 0; }
                .row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
                .row .label { color: #666; }
                .row .value { font-weight: 500; text-align: right; }
                .footer { text-align: center; margin-top: 24px; font-size: 11px; color: #999; }
            </style>
        </head>
        <body>
            <h1>OS.Personal</h1>
            <div class="status">✓ ${txn.status === 'completed' ? 'Transaction Completed' : 'Transaction'}</div>
            <div class="type-badge">${typeLabel}</div>
            <div class="amount">${isCredit ? '+' : '-'}$${txn.amount.toFixed(2)}</div>
            <div class="divider"></div>
            <div class="row"><span class="label">Transaction ID</span><span class="value">${txn.id.toUpperCase()}</span></div>
            <div class="row"><span class="label">Date</span><span class="value">${dateStr}</span></div>
            <div class="row"><span class="label">Time</span><span class="value">${timeStr}</span></div>
            <div class="divider"></div>
            <div class="row"><span class="label">Description</span><span class="value">${txn.description}</span></div>
            <div class="row"><span class="label">Payment Method</span><span class="value">${methodText}</span></div>
            <div class="row"><span class="label">Status</span><span class="value" style="color: #10b981;">Completed</span></div>
            <div class="divider"></div>
            <div class="footer">Thank you for using OS.Personal<br>Chief of Staff • Financial Management</div>
        </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
};

function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return `${Math.floor(days / 7)}w ago`;
}

function renderDocumentsView() {
    const docs = engine.getDocuments();
    const docsHTML = docs.map(doc => {
        // Due date color logic
        let dueDateColor = 'var(--text-muted)';
        let dueDateLabel = doc.dueDate;
        if (doc.rawDueDate) {
            const due = new Date(doc.rawDueDate);
            const now = new Date();
            const daysLeft = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
            if (daysLeft < 0) { dueDateColor = 'var(--danger)'; dueDateLabel = `${doc.dueDate} (Expired)`; }
            else if (daysLeft <= 90) { dueDateColor = '#f59e0b'; dueDateLabel = `${doc.dueDate} (${daysLeft}d left)`; }
            else { dueDateColor = 'var(--success)'; }
        }
        return `
        <tr id="doc-row-${doc.id}">
            <td>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div class="item-icon-box" style="width: 32px; height: 32px;"><i data-lucide="${doc.icon}" style="width: 16px;"></i></div>
                    <span style="font-weight: 500;">${doc.name}</span>
                </div>
            </td>
            <td>${doc.tags}</td>
            <td>${doc.date}</td>
            <td style="color: ${dueDateColor}; font-weight: 600; font-size: 12px;">${dueDateLabel}</td>
            <td>${doc.size}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 6px;">
                    ${doc.action !== 'View' ? 
                        `<button class="btn btn-primary action-trigger" style="padding: 6px 12px; font-size: 0.75rem;" data-id="${doc.id}" data-action="${doc.action}">
                            ${doc.action === 'signature' ? 'Sign' : 'Auto-Fill'}
                        </button>` :
                        `<button class="btn btn-secondary" style="padding: 6px 12px; font-size: 0.75rem;" onclick="openDocumentViewer('${doc.id}', '${doc.name}')">View</button>`
                    }
                    ${doc.rawDueDate ? `<button class="btn btn-secondary" style="padding: 6px 10px; font-size: 0.75rem; color: var(--accent-primary);" onclick="renewDocument('${doc.id}')" title="Renew for 1 year">
                        <i data-lucide="refresh-cw" style="width: 13px; height: 13px;"></i> Renew
                    </button>` : ''}
                    <button class="btn btn-secondary" style="padding: 6px 8px; font-size: 0.75rem; color: var(--danger);" onclick="deleteDocument('${doc.id}')" title="Delete Document">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                    </button>
                </div>
            </td>
        </tr>
    `}).join('');

    if (docs.length === 0) {
        return `
            <div id="view-documents" class="view-section">
                <div class="card" style="width: 100%;">
                    <div class="card-header" style="margin-bottom: 16px;">
                        <div class="card-title"><i data-lucide="folder" class="card-icon"></i> Document Vault</div>
                        <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 12px;" onclick="document.getElementById('document-upload').click()">
                            <i data-lucide="upload" style="width: 14px; height: 14px; margin-right: 4px;"></i> Upload
                        </button>
                    </div>
                    <div class="empty-state" style="padding: 40px; text-align: center; color: var(--text-muted);">
                        <i data-lucide="file-x" style="width: 48px; height: 48px; margin-bottom: 16px; opacity: 0.5;"></i>
                        <p>Your Document Vault is empty.</p>
                        <p style="font-size: 12px; margin-top: 8px;">Upload a document to get started.</p>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <div id="view-documents" class="view-section">
             <div class="card" style="width: 100%;">
                <div class="card-header" style="margin-bottom: 16px;">
                    <div class="card-title"><i data-lucide="folder" class="card-icon"></i> Document Vault</div>
                    <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 12px;" onclick="document.getElementById('document-upload').click()">
                        <i data-lucide="upload" style="width: 14px; height: 14px; margin-right: 4px;"></i> Upload
                    </button>
                </div>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Tags</th>
                            <th>Date Added</th>
                            <th>Due Date</th>
                            <th>Size</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${docsHTML}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

async function handleFileUpload(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    let count = 0;
    
    for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            const res = await fetch('/api/documents', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            
            if (data.success) {
                // Add the returned doc (which has the URL) to the local state
                window.MOCK_DATA.rawDocuments.push(data.document);
                count++;
            }
        } catch (e) {
            console.error('File upload failed', e);
        }
    }

    if (count > 0) {
        // Re-process inputs and re-render
        engine.processInputs();
        renderViews();
        switchView('documents');
        showToast(`Successfully uploaded ${count} document(s).`, "check-circle");
    } else {
        showToast(`Failed to upload document(s).`, "x-circle");
    }
    
    // Clear the input
    event.target.value = '';
}

async function deleteDocument(docId) {
    try {
        const res = await fetch(`/api/documents/${docId}`, {
            method: 'DELETE'
        });
        const data = await res.json();
        
        if (data.success) {
            const docIndex = window.MOCK_DATA.rawDocuments.findIndex(d => d.id === docId);
            if (docIndex !== -1) {
                window.MOCK_DATA.rawDocuments.splice(docIndex, 1);
                engine.processInputs();
                renderViews();
                switchView('documents');
                showToast("Document deleted successfully.", "trash-2");
            }
        }
    } catch (e) {
        console.error("Delete failed", e);
    }
}

// Renew document — extend due date by 1 year
window.renewDocument = async function(docId) {
    const doc = window.MOCK_DATA.rawDocuments.find(d => d.id === docId);
    if (!doc || !doc.dueDate) return;
    
    // Extend 1 year from due date (or from today if already expired)
    const currentDue = new Date(doc.dueDate);
    const now = new Date();
    const base = currentDue > now ? currentDue : now;
    const newDue = new Date(base);
    newDue.setFullYear(newDue.getFullYear() + 1);
    const newDueStr = newDue.toISOString().split('T')[0];
    
    doc.dueDate = newDueStr;
    
    // Save to backend
    try {
        await fetch('/api/documents/renew', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: docId, dueDate: newDueStr })
        });
    } catch(e) { console.error("Renew save failed", e); }
    
    engine.processInputs();
    renderViews();
    switchView('documents');
    
    const formattedDate = newDue.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    showToast(`${doc.name} renewed until ${formattedDate}!`, "refresh-cw");
};

window.openDocumentViewer = function(docId, docName) {
    const doc = window.MOCK_DATA.rawDocuments.find(d => d.id === docId);
    const viewerBody = document.getElementById('viewer-body-content');
    
    document.getElementById('viewer-doc-title').textContent = docName;
    
    if (doc && doc.url) {
        if (doc.type === 'application/pdf') {
            viewerBody.innerHTML = `<iframe src="${doc.url}" width="100%" height="100%" style="border:none; border-radius: 8px;"></iframe>`;
        } else if (doc.type && doc.type.startsWith('image/')) {
            viewerBody.innerHTML = `<img src="${doc.url}" style="max-width:100%; max-height:100%; object-fit:contain; border-radius: 8px;">`;
        } else {
             viewerBody.innerHTML = `
                <div class="empty-state" style="text-align: center; color: var(--text-muted);">
                    <i data-lucide="file-text" style="width: 64px; height: 64px; margin-bottom: 16px; opacity: 0.5;"></i>
                    <p style="font-size: 16px;">Preview not available for this file type.</p>
                </div>`;
        }
    } else {
        viewerBody.innerHTML = `
            <div class="empty-state" style="text-align: center; color: var(--text-muted);">
                <i data-lucide="file-text" style="width: 64px; height: 64px; margin-bottom: 16px; opacity: 0.5;"></i>
                <p style="font-size: 16px;">Document Preview</p>
                <p style="font-size: 12px; margin-top: 8px;">(Simulated viewer for <span style="color: var(--text-primary);">${docName}</span>)</p>
            </div>`;
    }
    
    document.getElementById('document-viewer-modal').style.display = 'flex';
    lucide.createIcons();
};

// Interactivity
window._paymentMethod = 'wallet'; // default

window.openPaymentModal = function(type = 'bills', id = null, amount = 0, billName = '') {
    const finances = engine.getFinancials();
    window._currentPaymentType = type;
    window._currentPaymentId = id;
    window._currentPaymentBillName = billName || 'All Bills';

    let total = 0;
    if (type === 'bills') {
        if (finances.upcomingBills.length === 0) return;
        total = finances.upcomingBills.reduce((sum, bill) => sum + bill.amount, 0);
    } else {
        total = amount;
    }

    window._currentPaymentAmount = total;
    document.getElementById('payment-total-amount').textContent = `$${total.toFixed(2)}`;

    // Update wallet balance in modal
    const walletBalance = finances.walletBalance || 0;
    document.getElementById('modal-wallet-balance').textContent = `$${walletBalance.toFixed(2)}`;
    
    // Check if wallet has enough
    const insufficientEl = document.getElementById('wallet-insufficient');
    if (walletBalance < total) {
        insufficientEl.style.display = 'block';
    } else {
        insufficientEl.style.display = 'none';
    }

    // Reset to wallet tab
    switchPaymentTab('wallet');

    document.getElementById('payment-modal').style.display = 'flex';
    lucide.createIcons();
};

window.switchPaymentTab = function(method) {
    window._paymentMethod = method;
    
    const tabWallet = document.getElementById('tab-wallet');
    const tabCard = document.getElementById('tab-card');
    const panelWallet = document.getElementById('payment-panel-wallet');
    const panelCard = document.getElementById('payment-panel-card');
    const btn = document.getElementById('submit-payment-btn');

    if (method === 'wallet') {
        tabWallet.style.background = 'rgba(139,92,246,0.15)';
        tabWallet.style.color = 'var(--text-primary)';
        tabCard.style.background = 'var(--surface-200)';
        tabCard.style.color = 'var(--text-secondary)';
        panelWallet.style.display = 'block';
        panelCard.style.display = 'none';
        btn.innerHTML = '<i data-lucide="wallet" style="width: 16px; height: 16px;"></i> Pay from Wallet';
    } else {
        tabCard.style.background = 'rgba(139,92,246,0.15)';
        tabCard.style.color = 'var(--text-primary)';
        tabWallet.style.background = 'var(--surface-200)';
        tabWallet.style.color = 'var(--text-secondary)';
        panelWallet.style.display = 'none';
        panelCard.style.display = 'block';
        btn.innerHTML = '<i data-lucide="lock" style="width: 16px; height: 16px;"></i> Pay with Card';
    }
    lucide.createIcons();
};

window.handlePaymentSubmit = function(event) {
    event.preventDefault();
    const btn = document.getElementById('submit-payment-btn');
    const originalText = btn.innerHTML;

    // Validate card if using card method
    if (window._paymentMethod === 'card') {
        const cardNum = document.getElementById('card-number-input').value.trim();
        const cardExp = document.getElementById('card-expiry-input').value.trim();
        const cardCvc = document.getElementById('card-cvc-input').value.trim();
        if (!cardNum || !cardExp || !cardCvc) {
            showToast("Please fill in all card details.", "alert-circle");
            return;
        }
    }

    // Validate wallet balance
    if (window._paymentMethod === 'wallet') {
        const walletBalance = window.MOCK_DATA.financesSummary.walletBalance || 0;
        if (walletBalance < window._currentPaymentAmount) {
            showToast("Insufficient wallet balance. Please add money or use card.", "alert-circle");
            return;
        }
    }

    // Show loading state
    btn.innerHTML = '<div class="spinner"></div> Processing...';
    btn.style.opacity = '0.8';
    btn.style.pointerEvents = 'none';

    // Call backend
    fetch('/api/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type: window._currentPaymentType,
            id: window._currentPaymentId,
            payMethod: window._paymentMethod,
            amount: window._currentPaymentAmount,
            billName: window._currentPaymentBillName
        })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            // Update local state with the returned new state from backend
            window.MOCK_DATA.financesSummary = data.db.financesSummary;
            window.MOCK_DATA.transactionHistory = data.db.transactionHistory || [];
            
            const methodLabel = window._paymentMethod === 'wallet' ? ' (from Wallet)' : ' (via Card)';

            let billName = 'All Bills';
            if (window._currentPaymentType === 'single_bill') {
                billName = window._currentPaymentBillName || 'Bill';
                showToast("Bill paid" + methodLabel, "check-circle");
            } else if (window._currentPaymentType === 'bills') {
                showToast("All bills cleared" + methodLabel, "check-circle");
            } else if (window._currentPaymentType === 'subscription') {
                billName = 'Subscription Update';
                showToast("Payment method updated" + methodLabel, "check-circle");
            }

            engine.processInputs();
            
            // Hide payment modal and reset
            document.getElementById('payment-modal').style.display = 'none';
            btn.innerHTML = originalText;
            btn.style.opacity = '1';
            btn.style.pointerEvents = 'auto';

            // Clear card inputs
            const cardNum = document.getElementById('card-number-input');
            const cardExp = document.getElementById('card-expiry-input');
            const cardCvc = document.getElementById('card-cvc-input');
            if (cardNum) cardNum.value = '';
            if (cardExp) cardExp.value = '';
            if (cardCvc) cardCvc.value = '';

            // Show receipt
            showReceipt({
                billName: billName,
                amount: window._currentPaymentAmount,
                method: window._paymentMethod,
                type: window._currentPaymentType,
                walletBalance: data.db.financesSummary.walletBalance
            });

            // Update UI
            renderViews();
        } else {
            showToast(data.error || "Payment failed.", "x-circle");
            btn.innerHTML = originalText;
            btn.style.opacity = '1';
            btn.style.pointerEvents = 'auto';
        }
    })
    .catch(err => {
        console.error("Payment failed", err);
        btn.innerHTML = originalText;
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
        showToast("Payment failed to process.", "x-circle");
    });
};

// ===== PIN System =====
let _pendingPinAction = null; // stores the callback to run after PIN verification

function requirePin(action) {
    const pin = window.MOCK_DATA.paymentPin;
    if (!pin) {
        // No PIN set — proceed directly
        action();
        return;
    }
    // PIN is set — show modal
    _pendingPinAction = action;
    document.getElementById('pin-error').textContent = '';
    const digits = document.querySelectorAll('.pin-digit');
    digits.forEach(d => { d.value = ''; d.classList.remove('error'); });
    document.getElementById('pin-modal').style.display = 'flex';
    lucide.createIcons();
    setTimeout(() => digits[0].focus(), 100);
    
    // Setup auto-advance & backspace
    digits.forEach((input, idx) => {
        input.oninput = function() {
            this.value = this.value.replace(/[^0-9]/g, '');
            if (this.value && idx < 3) digits[idx + 1].focus();
            if (this.value && idx === 3) submitPinVerification();
        };
        input.onkeydown = function(e) {
            if (e.key === 'Backspace' && !this.value && idx > 0) {
                digits[idx - 1].focus();
            }
        };
    });
}

window.closePinModal = function() {
    document.getElementById('pin-modal').style.display = 'none';
    _pendingPinAction = null;
};

window.submitPinVerification = async function() {
    const digits = document.querySelectorAll('.pin-digit');
    const pin = Array.from(digits).map(d => d.value).join('');
    
    if (pin.length !== 4) {
        document.getElementById('pin-error').textContent = 'Enter all 4 digits';
        return;
    }
    
    try {
        const res = await fetch('/api/pin/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin })
        });
        const data = await res.json();
        
        if (data.success) {
            document.getElementById('pin-modal').style.display = 'none';
            if (_pendingPinAction) {
                _pendingPinAction();
                _pendingPinAction = null;
            }
        } else {
            document.getElementById('pin-error').textContent = 'Incorrect PIN. Try again.';
            digits.forEach(d => { d.value = ''; d.classList.add('error'); });
            setTimeout(() => digits.forEach(d => d.classList.remove('error')), 500);
            digits[0].focus();
        }
    } catch(e) {
        document.getElementById('pin-error').textContent = 'Verification failed.';
    }
};

window.savePaymentPin = async function() {
    const newPin = document.getElementById('settings-new-pin').value.trim();
    const confirmPin = document.getElementById('settings-confirm-pin').value.trim();
    const oldPinInput = document.getElementById('settings-old-pin');
    const oldPin = oldPinInput ? oldPinInput.value.trim() : '';
    
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
        showToast("PIN must be exactly 4 digits.", "alert-circle");
        return;
    }
    if (newPin !== confirmPin) {
        showToast("PINs don't match. Please re-enter.", "alert-circle");
        return;
    }
    
    try {
        const res = await fetch('/api/pin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: newPin, oldPin: oldPin })
        });
        const data = await res.json();
        
        if (data.success) {
            window.MOCK_DATA.paymentPin = newPin;
            showToast("Payment PIN saved successfully!", "shield-check");
            renderViews();
            switchView('settings');
        } else {
            showToast(data.error || "Failed to set PIN.", "x-circle");
        }
    } catch(e) {
        showToast("Failed to connect to server.", "x-circle");
    }
};

// Bill Approval Functions (PIN-gated, auto-pay from wallet)

// Award life credits for bill payment
async function awardBillPoints(billName, billDueDate, icon) {
    const lc = window.MOCK_DATA.lifeCredits;
    if (!lc) return 0;
    
    const now = new Date();
    const due = new Date(billDueDate);
    const isEarly = now <= due;
    const pts = isEarly ? 250 : 200;
    
    lc.totalPoints += pts;
    lc.pointsHistory.unshift({
        id: 'lc_' + Date.now(),
        desc: `${billName} Payment${isEarly ? ' (Early Bonus!)' : ''}`,
        points: pts,
        type: 'earn',
        date: now.toISOString(),
        icon: icon || 'credit-card'
    });
    
    // Update tier
    if (lc.totalPoints >= 10000) lc.tier = 'Diamond';
    else if (lc.totalPoints >= 5000) lc.tier = 'Platinum';
    else if (lc.totalPoints >= 2500) lc.tier = 'Gold';
    else if (lc.totalPoints >= 1000) lc.tier = 'Silver';
    else lc.tier = 'Bronze';
    
    // Persist
    try {
        await fetch('/api/life-credits', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lc)
        });
    } catch(e) { console.error("Points save failed", e); }
    
    return pts;
}

window.approveBill = function(billId, amount, billName) {
    requirePin(async function() {
        const walletBalance = window.MOCK_DATA.financesSummary.walletBalance || 0;
        
        if (walletBalance < amount) {
            showToast(`Insufficient wallet balance ($${walletBalance.toFixed(2)}). Add funds first.`, "alert-circle");
            return;
        }
        
        // Look up bill to get due date and icon
        const bill = (window.MOCK_DATA.financesSummary.upcomingBills || []).find(b => b.id === billId);
        
        try {
            const res = await fetch('/api/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'single_bill',
                    id: billId,
                    payMethod: 'wallet',
                    amount: amount,
                    billName: billName
                })
            });
            const data = await res.json();
            
            if (data.success) {
                window.MOCK_DATA.financesSummary = data.db.financesSummary;
                window.MOCK_DATA.transactionHistory = data.db.transactionHistory || [];
                
                engine.processInputs();
                
                // Award life credits points
                const dueDate = bill ? bill.date : new Date().toISOString();
                const billIcon = bill ? bill.icon : 'credit-card';
                const pts = await awardBillPoints(billName, dueDate, billIcon);
                const isEarly = new Date() <= new Date(dueDate);
                
                showToast(`${billName} paid! +${pts} Life Credits${isEarly ? ' 🎉 Early bonus!' : ''}`, "check-circle");
                
                showReceipt({
                    billName: billName,
                    amount: amount,
                    method: 'wallet',
                    type: 'single_bill',
                    walletBalance: data.db.financesSummary.walletBalance
                });
                
                renderViews();
                switchView('financial-map');
            } else {
                showToast(data.error || "Approval failed.", "x-circle");
            }
        } catch(e) {
            console.error("Bill approval failed", e);
            showToast("Failed to process approval.", "x-circle");
        }
    });
};

window.approveAllBills = function() {
    requirePin(async function() {
        const finances = engine.getFinancials();
        const bills = finances.upcomingBills;
        
        if (bills.length === 0) {
            showToast("No pending bills to approve.", "alert-circle");
            return;
        }
        
        const totalAmount = bills.reduce((sum, bill) => sum + bill.amount, 0);
        const walletBalance = window.MOCK_DATA.financesSummary.walletBalance || 0;
        
        if (walletBalance < totalAmount) {
            showToast(`Insufficient wallet balance ($${walletBalance.toFixed(2)}) for $${totalAmount.toFixed(2)} in bills.`, "alert-circle");
            return;
        }
        
        try {
            const res = await fetch('/api/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'bills',
                    payMethod: 'wallet',
                    amount: totalAmount,
                    billName: 'All Bills'
                })
            });
            const data = await res.json();
            
            if (data.success) {
                window.MOCK_DATA.financesSummary = data.db.financesSummary;
                window.MOCK_DATA.transactionHistory = data.db.transactionHistory || [];
                
                engine.processInputs();
                
                // Award life credits for each bill
                let totalPts = 0;
                for (const bill of bills) {
                    const pts = await awardBillPoints(bill.name, bill.date, bill.icon);
                    totalPts += pts;
                }
                
                showToast(`All ${bills.length} bills paid! +${totalPts} Life Credits earned! 🎉`, "check-circle");
                
                showReceipt({
                    billName: `All Bills (${bills.length} items)`,
                    amount: totalAmount,
                    method: 'wallet',
                    type: 'bills',
                    walletBalance: data.db.financesSummary.walletBalance
                });
                
                renderViews();
                switchView('financial-map');
            } else {
                showToast(data.error || "Approval failed.", "x-circle");
            }
        } catch(e) {
            console.error("Bulk approval failed", e);
            showToast("Failed to process approval.", "x-circle");
        }
    });
};

// Receipt Functions
function showReceipt(details) {
    const receiptId = 'TXN-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const methodIcon = details.method === 'wallet' ? 'wallet' : 'credit-card';
    const methodText = details.method === 'wallet' ? 'Wallet' : 'Credit/Debit Card';

    const receiptHTML = `
        <div class="receipt-header" style="text-align: center; padding-bottom: 16px; border-bottom: 1px dashed var(--border-color); margin-bottom: 16px;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 8px;">
                <i data-lucide="check-circle" style="width: 28px; height: 28px; color: var(--success);"></i>
            </div>
            <div style="font-size: 18px; font-weight: 600; color: var(--success);">Payment Successful</div>
            <div style="font-size: 32px; font-weight: 700; font-family: 'Outfit', sans-serif; margin-top: 8px; color: var(--text-primary);">$${details.amount.toFixed(2)}</div>
        </div>

        <div class="receipt-details" style="display: flex; flex-direction: column; gap: 12px;">
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Transaction ID</span>
                <span style="font-size: 13px; font-weight: 500; color: var(--text-primary); font-family: monospace;">${receiptId}</span>
            </div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Date</span>
                <span style="font-size: 13px; font-weight: 500; color: var(--text-primary);">${dateStr}</span>
            </div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Time</span>
                <span style="font-size: 13px; font-weight: 500; color: var(--text-primary);">${timeStr}</span>
            </div>
            <div style="border-top: 1px solid var(--border-color); margin: 4px 0;"></div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Description</span>
                <span style="font-size: 13px; font-weight: 500; color: var(--text-primary);">${details.billName}</span>
            </div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Payment Method</span>
                <span style="font-size: 13px; font-weight: 500; color: var(--text-primary); display: flex; align-items: center; gap: 4px;">
                    <i data-lucide="${methodIcon}" style="width: 14px; height: 14px;"></i> ${methodText}
                </span>
            </div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Amount Paid</span>
                <span style="font-size: 13px; font-weight: 600; color: var(--success);">$${details.amount.toFixed(2)}</span>
            </div>
            ${details.method === 'wallet' ? `
            <div style="border-top: 1px solid var(--border-color); margin: 4px 0;"></div>
            <div class="receipt-row" style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: var(--text-muted);">Remaining Wallet Balance</span>
                <span style="font-size: 13px; font-weight: 600; color: var(--accent-primary);">$${(details.walletBalance || 0).toFixed(2)}</span>
            </div>` : ''}
        </div>

        <div style="text-align: center; margin-top: 16px; padding-top: 12px; border-top: 1px dashed var(--border-color);">
            <div style="font-size: 11px; color: var(--text-muted);">OS.Personal • Chief of Staff</div>
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Thank you for your payment</div>
        </div>
    `;

    document.getElementById('receipt-content').innerHTML = receiptHTML;
    document.getElementById('receipt-modal').style.display = 'flex';
    lucide.createIcons();

    // Store for print
    window._lastReceipt = { receiptId, dateStr, timeStr, ...details, methodText };
}

window.printReceipt = function() {
    const r = window._lastReceipt;
    if (!r) return;

    const printWindow = window.open('', '_blank', 'width=400,height=600');
    printWindow.document.write(`
        <html>
        <head>
            <title>Receipt - ${r.receiptId}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; padding: 32px; max-width: 380px; margin: 0 auto; color: #1a1a2e; }
                h1 { text-align: center; font-size: 18px; margin-bottom: 4px; }
                .amount { text-align: center; font-size: 32px; font-weight: 700; margin: 12px 0 20px; }
                .success { text-align: center; color: #10b981; font-size: 14px; margin-bottom: 8px; }
                .divider { border-top: 1px dashed #ccc; margin: 12px 0; }
                .row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
                .row .label { color: #666; }
                .row .value { font-weight: 500; }
                .footer { text-align: center; margin-top: 24px; font-size: 11px; color: #999; }
            </style>
        </head>
        <body>
            <h1>OS.Personal</h1>
            <div class="success">✓ Payment Successful</div>
            <div class="amount">$${r.amount.toFixed(2)}</div>
            <div class="divider"></div>
            <div class="row"><span class="label">Transaction ID</span><span class="value">${r.receiptId}</span></div>
            <div class="row"><span class="label">Date</span><span class="value">${r.dateStr}</span></div>
            <div class="row"><span class="label">Time</span><span class="value">${r.timeStr}</span></div>
            <div class="divider"></div>
            <div class="row"><span class="label">Description</span><span class="value">${r.billName}</span></div>
            <div class="row"><span class="label">Payment Method</span><span class="value">${r.methodText}</span></div>
            <div class="row"><span class="label">Amount Paid</span><span class="value" style="color: #10b981; font-weight: 600;">$${r.amount.toFixed(2)}</span></div>
            ${r.method === 'wallet' ? `<div class="row"><span class="label">Wallet Balance</span><span class="value">$${(r.walletBalance || 0).toFixed(2)}</span></div>` : ''}
            <div class="divider"></div>
            <div class="footer">Thank you for your payment<br>OS.Personal • Chief of Staff</div>
        </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
};

// Wallet Functions
window.addMoneyToWallet = async function(amount) {
    try {
        const res = await fetch('/api/wallet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operation: 'add', amount: amount })
        });
        const data = await res.json();
        
        if (data.success) {
            window.MOCK_DATA.financesSummary.walletBalance = data.walletBalance;
            // Animate the balance update
            const balanceEl = document.getElementById('wallet-balance-display');
            if (balanceEl) {
                balanceEl.style.transform = 'scale(1.1)';
                balanceEl.textContent = `$${data.walletBalance.toFixed(2)}`;
                setTimeout(() => { balanceEl.style.transform = 'scale(1)'; }, 200);
            }
            showToast(`$${amount.toFixed(2)} added to wallet successfully!`, "check-circle");
            
            // Refresh full data to get updated transactionHistory
            try {
                const freshRes = await fetch('/api/data');
                const freshData = await freshRes.json();
                window.MOCK_DATA.transactionHistory = freshData.transactionHistory || [];
                renderViews();
                switchView('financial-map');
            } catch(e) { /* silent */ }
        } else {
            showToast(data.error || "Failed to add money.", "x-circle");
        }
    } catch (e) {
        console.error("Wallet operation failed", e);
        showToast("Failed to connect to server.", "x-circle");
    }
};

window.addCustomMoneyToWallet = function() {
    const input = document.getElementById('wallet-custom-amount');
    const amount = parseFloat(input.value);
    
    if (!amount || amount <= 0) {
        showToast("Please enter a valid amount.", "alert-circle");
        return;
    }
    
    addMoneyToWallet(amount);
    input.value = '';
};

function attachActionListeners() {
    const buttons = document.querySelectorAll('.action-trigger');
    buttons.forEach(btn => {
        // Prevent multiple bindings
        btn.removeEventListener('click', handleActionClick);
        btn.addEventListener('click', handleActionClick);
    });
}

function handleActionClick(e) {
    const btn = e.currentTarget;
    const action = btn.getAttribute('data-action');
    const itemId = btn.getAttribute('data-id');
    
    // UI processing state
    btn.innerHTML = '<div class="spinner"></div>';
    btn.style.opacity = '0.8';
    btn.style.pointerEvents = 'none';
    
    // Simulate AI / Network processing
    setTimeout(() => {
        let successMessage = `Completed: ${action}`;
        
        if (action.includes("Cancel")) {
            successMessage = "Subscription canceled successfully.";
        } else if (action.includes("Sign")) {
            successMessage = "Document signed and sent.";
        } else if (action.includes("Auto-Fill")) {
            successMessage = "Form auto-filled and submitted.";
        }

        showToast(successMessage, "check-circle");
        
        btn.innerHTML = '<i data-lucide="check"></i> Done';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-success');
        lucide.createIcons();
        
        // Remove item from UI
        setTimeout(() => {
            const row = document.getElementById(`action-row-${itemId}`);
            const listItem = document.getElementById(`briefing-item-${itemId}`);
            const docRow = document.getElementById(`doc-row-${itemId.replace('act_', '')}`);
            
            if(row) {
                row.style.opacity = '0';
                setTimeout(() => row.remove(), 300);
            }
            if(listItem) {
                listItem.style.opacity = '0';
                setTimeout(() => listItem.remove(), 300);
            }
            if(docRow && action.includes("Auto-Fill")) {
               // Just change button to view instead of removing
               const actionCell = docRow.querySelector('td:last-child');
               actionCell.innerHTML = `<button class="btn btn-secondary" style="padding: 6px 12px; font-size: 0.75rem;">View</button>`;
            }

            // Remove from engine's array
            const index = engine.analyzedActions.findIndex(a => a.id === itemId);
            if (index !== -1) {
                engine.analyzedActions.splice(index, 1);
            }
            
            updateActionBadge();
            
        }, 1500);
        
    }, 1500); // 1.5s simulated delay
}

function showToast(message, iconName) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <i data-lucide="${iconName}" class="toast-icon"></i>
        <div style="font-size: 0.875rem; font-weight: 500;">${message}</div>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();
    
    // Force reflow to trigger animation
    toast.offsetHeight;
    
    setTimeout(() => {
        toast.classList.add('toast-fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Chart.js Setup
function renderChart() {
    const ctx = document.getElementById('financeChart');
    if (!ctx) return;
    
    if (financeChartInstance) {
        financeChartInstance.destroy();
    }

    const finances = engine.getFinancials();

    // Chart.js global defaults
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = 'Inter';

    financeChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: finances.chartData.labels,
            datasets: [{
                data: finances.chartData.data,
                backgroundColor: [
                    '#8b5cf6', // primary accent
                    '#3b82f6', // secondary accent
                    '#10b981', // success
                    '#f59e0b', // warning
                    '#64748b'  // neutral
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(11, 14, 20, 0.9)',
                    titleFont: { family: 'Outfit', size: 14 },
                    bodyFont: { family: 'Inter', size: 13 },
                    padding: 12,
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) label += ': ';
                            if (context.parsed !== null) {
                                label += new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(context.parsed);
                            }
                            return label;
                        }
                    }
                }
            },
            cutout: '75%',
            animation: {
                animateScale: true,
                animateRotate: true
            }
        }
    });
}

// Background Monitor System
function startBackgroundMonitor() {
    let logIndex = 0;
    const logs = engine.data.systemLogs;
    
    // Set engine callback to also update monitor if engine logs something
    engine.setLogCallback((msg) => {
        updateMonitorText(msg);
    });

    setInterval(() => {
        updateMonitorText(logs[logIndex]);
        logIndex++;
        if (logIndex >= logs.length) {
            logIndex = 0;
        }
    }, 4500);
}

function updateMonitorText(text) {
    monitorText.style.opacity = 0;
    setTimeout(() => {
        monitorText.textContent = text;
        monitorText.style.opacity = 1;
    }, 300);
}

// Command Palette Search System
const searchOptions = [
    { title: "Daily Briefing", desc: "View today's summary and insights", icon: "layout-dashboard", type: "Navigation", action: () => switchView('briefing') },
    { title: "Calendar", desc: "View upcoming agenda and full grid", icon: "calendar", type: "Navigation", action: () => switchView('calendar') },
    { title: "Life Credits", desc: "View pending tasks and communications", icon: "inbox", type: "Navigation", action: () => switchView('action-center') },
    { title: "Financial Map", desc: "View cash flow, bills, and subscriptions", icon: "wallet", type: "Navigation", action: () => switchView('financial-map') },
    { title: "Document Vault", desc: "View stored documents and ID", icon: "files", type: "Navigation", action: () => switchView('documents') },
    { title: "Upload Document", desc: "Upload a file from your local machine", icon: "upload", type: "Action", action: () => document.getElementById('document-upload').click() },
    { title: "Connect Google Calendar", desc: "Sync events automatically", icon: "calendar-plus", type: "Action", action: () => showToast("Google Calendar integration coming soon.", "info") },
    { title: "Cancel Netflix", desc: "Automate cancellation of subscription", icon: "x-circle", type: "Action", action: () => showToast("Cancellation sequence initiated.", "check-circle") },
    { title: "Approve All Bills", desc: "Process payments for all upcoming bills", icon: "credit-card", type: "Action", action: () => openPaymentModal() },
    { title: "Analyze Finances", desc: "Run a full audit on recent transactions", icon: "sparkles", type: "Action", action: () => { switchView('financial-map'); showToast("Analyzing recent transactions...", "sparkles"); } },
];

function setupSearch() {
    const searchInput = document.getElementById('search-input');
    const searchDropdown = document.getElementById('search-dropdown');
    const searchResults = document.getElementById('search-results');

    if (!searchInput) return;

    function renderOptions(query = "") {
        const lowerQuery = query.toLowerCase();
        const filtered = searchOptions.filter(opt => 
            opt.title.toLowerCase().includes(lowerQuery) || 
            opt.desc.toLowerCase().includes(lowerQuery) ||
            opt.type.toLowerCase().includes(lowerQuery)
        );

        if (filtered.length === 0) {
            searchResults.innerHTML = `
                <div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">
                    No commands found for "${query}"
                </div>
            `;
            return;
        }

        // Group by type
        const grouped = filtered.reduce((acc, obj) => {
            if (!acc[obj.type]) acc[obj.type] = [];
            acc[obj.type].push(obj);
            return acc;
        }, {});

        let html = '';
        for (const [type, items] of Object.entries(grouped)) {
            html += `<div class="search-category-label">${type}</div>`;
            items.forEach((item, idx) => {
                // Attach function via global window object trick to avoid complex string escaping, 
                // or just use data-attributes and a single listener. Data attributes are cleaner.
                html += `
                    <div class="search-result-item" data-title="${item.title}">
                        <div class="search-result-icon"><i data-lucide="${item.icon}"></i></div>
                        <div class="search-result-content">
                            <div class="search-result-title">${item.title}</div>
                            <div class="search-result-desc">${item.desc}</div>
                        </div>
                    </div>
                `;
            });
        }
        
        searchResults.innerHTML = html;
        lucide.createIcons();

        // Attach click listeners to new items
        document.querySelectorAll('.search-result-item').forEach(el => {
            el.addEventListener('mousedown', (e) => { // mousedown fires before input blur
                const title = el.getAttribute('data-title');
                const option = searchOptions.find(o => o.title === title);
                if (option) {
                    option.action();
                    searchDropdown.style.display = 'none';
                    searchInput.value = '';
                }
            });
        });
    }

    searchInput.addEventListener('focus', () => {
        searchDropdown.style.display = 'block';
        renderOptions(searchInput.value);
    });

    searchInput.addEventListener('input', (e) => {
        renderOptions(e.target.value);
    });

    searchInput.addEventListener('blur', () => {
        // Small delay to allow mousedown on results to fire first
        setTimeout(() => {
            searchDropdown.style.display = 'none';
        }, 150);
    });
}

// ===== Profile Functions =====
window.openProfileModal = function() {
    const user = window.MOCK_DATA.user;
    
    document.getElementById('profile-name').value = user.name || '';
    document.getElementById('profile-role').value = user.role || '';
    document.getElementById('profile-email').value = user.email || '';
    document.getElementById('profile-phone').value = user.phone || '';
    document.getElementById('profile-location').value = user.location || '';
    document.getElementById('profile-bio').value = user.bio || '';
    document.getElementById('profile-birthday').value = user.birthday || '';
    document.getElementById('profile-avatar-url').value = user.avatar || '';
    document.getElementById('profile-avatar-preview').src = user.avatar || '';
    
    document.getElementById('profile-modal').style.display = 'flex';
    lucide.createIcons();
};

window.saveProfile = async function() {
    const profileData = {
        name: document.getElementById('profile-name').value.trim(),
        role: document.getElementById('profile-role').value.trim(),
        email: document.getElementById('profile-email').value.trim(),
        phone: document.getElementById('profile-phone').value.trim(),
        location: document.getElementById('profile-location').value.trim(),
        bio: document.getElementById('profile-bio').value.trim(),
        birthday: document.getElementById('profile-birthday').value,
        avatar: document.getElementById('profile-avatar-url').value.trim()
    };
    
    if (!profileData.name) {
        showToast("Name is required.", "alert-circle");
        return;
    }
    
    try {
        const res = await fetch('/api/user', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profileData)
        });
        const data = await res.json();
        
        if (data.success) {
            // Update local state
            window.MOCK_DATA.user = data.user;
            
            // Update sidebar
            document.getElementById('user-name').textContent = data.user.name;
            document.getElementById('user-role').textContent = data.user.role;
            document.getElementById('user-avatar').src = data.user.avatar;
            
            // Update the header greeting if it uses the name
            const headerTitle = document.getElementById('view-title');
            if (headerTitle && currentView === 'briefing') {
                headerTitle.textContent = `Good ${getTimeOfDay()}, ${data.user.name.split(' ')[0]}`;
            }
            
            document.getElementById('profile-modal').style.display = 'none';
            showToast("Profile updated successfully!", "check-circle");
        } else {
            showToast("Failed to update profile.", "x-circle");
        }
    } catch(e) {
        console.error("Profile update failed", e);
        showToast("Failed to connect to server.", "x-circle");
    }
};

function getTimeOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Morning';
    if (hour < 17) return 'Afternoon';
    return 'Evening';
}

// ===== Avatar Upload =====
window.uploadAvatar = async function(input) {
    const file = input.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const res = await fetch('/api/avatar', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        
        if (data.success) {
            // Update preview in modal
            document.getElementById('profile-avatar-preview').src = data.avatarUrl;
            document.getElementById('profile-avatar-url').value = data.avatarUrl;
            
            // Update sidebar avatar
            document.getElementById('user-avatar').src = data.avatarUrl;
            
            // Update local state
            window.MOCK_DATA.user.avatar = data.avatarUrl;
            
            // Show filename
            const nameSpan = document.getElementById('avatar-file-name');
            if (nameSpan) nameSpan.textContent = file.name;
            
            showToast("Profile photo updated!", "check-circle");
        } else {
            showToast(data.error || "Upload failed.", "x-circle");
        }
    } catch(e) {
        console.error("Avatar upload failed", e);
        showToast("Failed to upload photo.", "x-circle");
    }
    
    // Reset the input so re-selecting same file works
    input.value = '';
};

// ===== Bank Details Functions =====
window.saveBankDetails = async function() {
    const bankData = {
        bankName: document.getElementById('bank-name').value.trim(),
        accountHolder: document.getElementById('bank-holder').value.trim(),
        accountNumber: document.getElementById('bank-account').value.trim(),
        ifscCode: document.getElementById('bank-ifsc').value.trim(),
        branch: document.getElementById('bank-branch').value.trim()
    };
    
    if (!bankData.bankName || !bankData.accountNumber) {
        showToast("Bank name and account number are required.", "alert-circle");
        return;
    }
    
    try {
        const res = await fetch('/api/bank', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bankData)
        });
        const data = await res.json();
        
        if (data.success) {
            window.MOCK_DATA.bankDetails = data.bankDetails;
            
            // Re-render settings to update Connected Accounts status
            renderViews();
            switchView('settings');
            
            showToast("Bank details saved successfully!", "check-circle");
        } else {
            showToast("Failed to save bank details.", "x-circle");
        }
    } catch(e) {
        console.error("Bank save failed", e);
        showToast("Failed to connect to server.", "x-circle");
    }
};

// ===== Notification System =====
let notifications = [];
let currentNotifFilter = 'all';

function generateNotifications() {
    notifications = [];
    const now = new Date();
    
    // Bill notifications
    if (window.MOCK_DATA && window.MOCK_DATA.financesSummary) {
        const bills = window.MOCK_DATA.financesSummary.upcomingBills || [];
        bills.forEach(bill => {
            notifications.push({
                id: 'notif_bill_' + bill.id,
                category: 'bills',
                icon: 'credit-card',
                title: `${bill.name} due soon`,
                desc: `$${bill.amount.toFixed(2)} due ${new Date(bill.date).toLocaleDateString('en-US', {month:'short', day:'numeric'})}`,
                time: new Date(now.getTime() - Math.random() * 3600000 * 2),
                read: false
            });
        });
        
        // Wallet balance warning
        const balance = window.MOCK_DATA.financesSummary.walletBalance || 0;
        if (balance < 1000) {
            notifications.push({
                id: 'notif_wallet_low',
                category: 'wallet',
                icon: 'wallet',
                title: 'Low wallet balance',
                desc: `Your balance is $${balance.toFixed(2)}. Consider adding funds.`,
                time: new Date(now.getTime() - 300000),
                read: false
            });
        }
    }
    
    // Email notifications
    if (window.MOCK_DATA && window.MOCK_DATA.rawEmails) {
        window.MOCK_DATA.rawEmails.filter(e => !e.read).forEach(email => {
            notifications.push({
                id: 'notif_email_' + email.id,
                category: 'email',
                icon: 'mail',
                title: email.subject,
                desc: `From: ${email.from.split('<')[0].trim()}`,
                time: new Date(email.date),
                read: false
            });
        });
    }
    
    // Transaction notifications
    if (window.MOCK_DATA && window.MOCK_DATA.transactionHistory) {
        window.MOCK_DATA.transactionHistory.slice(0, 3).forEach(txn => {
            notifications.push({
                id: 'notif_txn_' + txn.id,
                category: 'wallet',
                icon: txn.type === 'credit' ? 'arrow-down-circle' : 'arrow-up-circle',
                title: txn.type === 'credit' ? `Wallet top-up: $${txn.amount}` : `Payment: ${txn.description}`,
                desc: `$${txn.amount.toFixed(2)} via ${txn.method}`,
                time: new Date(txn.date),
                read: true
            });
        });
    }
    
    // System notifications
    notifications.push({
        id: 'notif_sys_1',
        category: 'system',
        icon: 'shield-check',
        title: 'System scan complete',
        desc: 'All services synced and running normally.',
        time: new Date(now.getTime() - 1800000),
        read: true
    });
    
    notifications.push({
        id: 'notif_sys_2',
        category: 'system',
        icon: 'cpu',
        title: 'Intelligence engine updated',
        desc: 'Action items and briefing refreshed.',
        time: new Date(now.getTime() - 7200000),
        read: true
    });
    
    // Sort by time descending
    notifications.sort((a, b) => b.time - a.time);
    
    // Update dot visibility
    updateNotifDot();
}

function updateNotifDot() {
    const dot = document.getElementById('notif-dot');
    const unreadCount = notifications.filter(n => !n.read).length;
    if (dot) {
        dot.style.display = unreadCount > 0 ? 'block' : 'none';
    }
}

window.toggleNotifications = function() {
    const panel = document.getElementById('notif-panel');
    if (panel.style.display === 'none') {
        generateNotifications();
        renderNotifications();
        panel.style.display = 'block';
    } else {
        panel.style.display = 'none';
    }
};

function renderNotifications() {
    const list = document.getElementById('notif-list');
    const filtered = currentNotifFilter === 'all' 
        ? notifications 
        : notifications.filter(n => n.category === currentNotifFilter);
    
    if (filtered.length === 0) {
        list.innerHTML = `
            <div class="notif-empty">
                <i data-lucide="bell-off"></i>
                <p>No notifications</p>
            </div>`;
        lucide.createIcons();
        return;
    }
    
    list.innerHTML = filtered.map(n => {
        const timeAgo = getRelativeTime(n.time);
        return `
            <div class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead('${n.id}')">
                <div class="notif-icon ${n.category}">
                    <i data-lucide="${n.icon}"></i>
                </div>
                <div class="notif-body">
                    <div class="notif-body-title">${n.title}</div>
                    <div class="notif-body-desc">${n.desc}</div>
                </div>
                <div class="notif-time">${timeAgo}</div>
            </div>
        `;
    }).join('');
    
    lucide.createIcons();
}

function getRelativeTime(date) {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    if (diff < 60) return 'now';
    if (diff < 3600) return `${Math.floor(diff/60)}m`;
    if (diff < 86400) return `${Math.floor(diff/3600)}h`;
    return `${Math.floor(diff/86400)}d`;
}

window.filterNotifications = function(filter, btn) {
    currentNotifFilter = filter;
    document.querySelectorAll('.notif-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderNotifications();
};

window.markNotifRead = function(id) {
    const notif = notifications.find(n => n.id === id);
    if (notif) notif.read = true;
    renderNotifications();
    updateNotifDot();
};

window.markAllNotificationsRead = function() {
    notifications.forEach(n => n.read = true);
    renderNotifications();
    updateNotifDot();
    showToast("All notifications marked as read.", "check-circle");
};

// Close notification panel when clicking outside
document.addEventListener('click', function(e) {
    const wrapper = document.getElementById('notif-wrapper');
    const panel = document.getElementById('notif-panel');
    if (wrapper && panel && !wrapper.contains(e.target)) {
        panel.style.display = 'none';
    }
});

// ===== Life Credits Filter =====
window.filterLcHistory = function(filter) {
    const items = document.querySelectorAll('.lc-history-item');
    items.forEach(item => {
        if (filter === 'all' || item.dataset.lcType === filter) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
    // Update active button
    document.querySelectorAll('.lc-filter-btn').forEach(btn => {
        btn.className = btn.dataset.filter === filter ? 'btn btn-primary lc-filter-btn' : 'btn btn-secondary lc-filter-btn';
    });
};

// ===== Life Credits Redeem =====
window.redeemReward = async function(rewardId) {
    const lc = window.MOCK_DATA.lifeCredits;
    const reward = lc.rewards.find(r => r.id === rewardId);
    if (!reward) return;
    
    if (lc.totalPoints < reward.cost) {
        showToast("Not enough points!", "alert-circle");
        return;
    }
    
    // Deduct points locally
    lc.totalPoints -= reward.cost;
    
    // Add to history
    lc.pointsHistory.unshift({
        id: 'lc_' + Date.now(),
        desc: `Redeemed: ${reward.name}`,
        points: -reward.cost,
        type: 'redeem',
        date: new Date().toISOString(),
        icon: reward.icon
    });
    
    // Save to backend
    try {
        await fetch('/api/life-credits', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lc)
        });
    } catch(e) {
        console.error("Failed to save life credits", e);
    }
    
    showToast(`🎉 Redeemed ${reward.name} for ${reward.cost} points!`, "gift");
    renderViews();
    switchView('action-center');
};

// Run
document.addEventListener('DOMContentLoaded', initApp);
