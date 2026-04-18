// gmailService.js
// Handles Google OAuth and Gmail API interactions

// NOTE: You must replace this with your actual Google Cloud OAuth 2.0 Client ID
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID_HERE.apps.googleusercontent.com';
const SCOPES = 'https://www.googleapis.com/auth/gmail.readonly';

class GmailService {
    constructor() {
        this.tokenClient = null;
        this.accessToken = localStorage.getItem('gmail_access_token');
    }

    isMockClientId() {
        return CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID_HERE.apps.googleusercontent.com' || CLIENT_ID.trim() === '';
    }

    // Initialize the Google Identity Services Token Client
    initClient(callback) {
        if (typeof google === 'undefined') {
            console.error("Google Identity Services library not loaded.");
            return;
        }

        this.tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: (tokenResponse) => {
                if (tokenResponse.error !== undefined) {
                    throw (tokenResponse);
                }
                this.accessToken = tokenResponse.access_token;
                // Store token temporarily for the session (in a real app, manage this securely)
                localStorage.setItem('gmail_access_token', this.accessToken);
                if (callback) callback(this.accessToken);
            },
        });
    }

    // Trigger the OAuth popup
    requestAccessToken(callback) {
        if (this.tokenClient) {
            this.tokenClient.requestAccessToken({prompt: 'consent'});
            // The callback provided in initClient will fire upon completion
            // We can also override the callback here if needed, but we rely on initClient's definition
            
            // Re-assign callback temporarily to handle the specific button click flow
            const originalCallback = this.tokenClient.callback;
            this.tokenClient.callback = (resp) => {
                originalCallback(resp);
                if(callback && !resp.error) callback();
            }
        }
    }

    // Check if we have a valid token
    isAuthenticated() {
        return !!this.accessToken;
    }

    // Logout
    logout() {
        this.accessToken = null;
        localStorage.removeItem('gmail_access_token');
    }

    // Fetch Recent Emails using the Gmail REST API directly
    async fetchRecentEmails(maxResults = 5) {
        if (!this.accessToken) {
            console.warn("Cannot fetch emails: No access token available.");
            return [];
        }

        try {
            // 1. Get List of Message IDs
            const listResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=in:inbox`, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Accept': 'application/json'
                }
            });
            
            if (!listResponse.ok) {
                if (listResponse.status === 401) {
                    this.logout(); // Token expired
                    throw new Error("Authentication expired. Please log in again.");
                }
                throw new Error("Failed to fetch message list.");
            }

            const listData = await listResponse.json();
            
            if (!listData.messages) return [];

            // 2. Fetch full message details for each ID
            const messages = await Promise.all(listData.messages.map(async (msg) => {
                const msgResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`, {
                    headers: { 'Authorization': `Bearer ${this.accessToken}` }
                });
                const msgData = await msgResponse.json();
                return this.parseMessage(msgData);
            }));

            return messages;

        } catch (error) {
            console.error("Gmail API Error:", error);
            return [];
        }
    }

    // Helper to parse the complex Gmail API response into our standard rawEmail format
    parseMessage(msgData) {
        const headers = msgData.payload.headers;
        
        let subject = "No Subject";
        let from = "Unknown Sender";
        let date = new Date().toISOString();

        headers.forEach(header => {
            if (header.name === 'Subject') subject = header.value;
            if (header.name === 'From') from = header.value;
            if (header.name === 'Date') date = new Date(header.value).toISOString();
        });

        // Get plain text body snippet
        const body = msgData.snippet;

        // Check for attachments (simplified)
        const attachments = [];
        if (msgData.payload.parts) {
            msgData.payload.parts.forEach(part => {
                if (part.filename && part.filename.length > 0) {
                    attachments.push(part.filename);
                }
            });
        }

        return {
            id: msgData.id,
            from: from,
            subject: subject,
            body: body,
            date: date,
            read: !msgData.labelIds.includes('UNREAD'),
            attachments: attachments
        };
    }
}

// Expose globally
window.gmailService = new GmailService();
