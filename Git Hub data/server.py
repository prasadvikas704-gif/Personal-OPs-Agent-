import json
import os
import uuid
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename

app = Flask(__name__, static_url_path='', static_folder='.')
CORS(app)

DB_FILE = 'db.json'
UPLOAD_FOLDER = 'uploads'

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def load_db():
    if os.path.exists(DB_FILE):
        with open(DB_FILE, 'r') as f:
            return json.load(f)
    return {}

def save_db(data):
    with open(DB_FILE, 'w') as f:
        json.dump(data, f, indent=4)

# Serve the main index.html
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

# Get all data
@app.route('/api/data', methods=['GET'])
def get_data():
    return jsonify(load_db())

# Update user profile
@app.route('/api/user', methods=['PUT'])
def update_user():
    data = request.json
    db = load_db()
    
    # Update only the fields that are provided
    for field in ['name', 'email', 'phone', 'location', 'bio', 'birthday', 'role', 'avatar']:
        if field in data:
            db['user'][field] = data[field]
    
    save_db(db)
    return jsonify({"success": True, "user": db['user']})

# Upload avatar image
@app.route('/api/avatar', methods=['POST'])
def upload_avatar():
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400
    
    filename = secure_filename(file.filename)
    # Add unique prefix to prevent overwriting
    unique_name = f"avatar_{uuid.uuid4().hex[:8]}_{filename}"
    filepath = os.path.join(UPLOAD_FOLDER, unique_name)
    file.save(filepath)
    
    avatar_url = f"/api/uploads/{unique_name}"
    
    # Update user avatar in db
    db = load_db()
    db['user']['avatar'] = avatar_url
    save_db(db)
    
    return jsonify({"success": True, "avatarUrl": avatar_url})

# Set payment PIN
@app.route('/api/pin', methods=['POST'])
def set_pin():
    data = request.json
    db = load_db()
    new_pin = data.get('pin', '')
    
    if len(new_pin) != 4 or not new_pin.isdigit():
        return jsonify({"error": "PIN must be exactly 4 digits"}), 400
    
    # If changing PIN, verify old PIN first
    old_pin = data.get('oldPin', '')
    current_pin = db.get('paymentPin', '')
    if current_pin and old_pin != current_pin:
        return jsonify({"error": "Current PIN is incorrect"}), 403
    
    db['paymentPin'] = new_pin
    save_db(db)
    return jsonify({"success": True})

# Verify payment PIN
@app.route('/api/pin/verify', methods=['POST'])
def verify_pin():
    data = request.json
    db = load_db()
    pin = data.get('pin', '')
    stored_pin = db.get('paymentPin', '')
    
    if not stored_pin:
        return jsonify({"success": True, "message": "No PIN set"})
    
    if pin == stored_pin:
        return jsonify({"success": True})
    else:
        return jsonify({"success": False, "error": "Incorrect PIN"}), 403

# Update life credits
@app.route('/api/life-credits', methods=['PUT'])
def update_life_credits():
    data = request.json
    db = load_db()
    db['lifeCredits'] = data
    save_db(db)
    return jsonify({"success": True, "lifeCredits": db['lifeCredits']})

# Update bank details
@app.route('/api/bank', methods=['PUT'])
def update_bank():
    data = request.json
    db = load_db()
    
    db['bankDetails'] = {
        'bankName': data.get('bankName', ''),
        'accountHolder': data.get('accountHolder', ''),
        'accountNumber': data.get('accountNumber', ''),
        'ifscCode': data.get('ifscCode', ''),
        'accountType': data.get('accountType', 'savings'),
        'branch': data.get('branch', '')
    }
    
    save_db(db)
    return jsonify({"success": True, "bankDetails": db['bankDetails']})

# Handle Document Uploads
@app.route('/api/documents', methods=['POST'])
def upload_document():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
        
    if file:
        filename = secure_filename(file.filename)
        # Create a unique filename
        unique_filename = f"{uuid.uuid4().hex}_{filename}"
        filepath = os.path.join(UPLOAD_FOLDER, unique_filename)
        file.save(filepath)
        
        db = load_db()
        new_doc = {
            "id": f"d_new_{uuid.uuid4().hex[:8]}",
            "name": filename,
            "tags": ["Upload", "Server"],
            "dateAdded": "2026-04-17T12:00:00.000Z", # Placeholder for today
            "sizeBytes": os.path.getsize(filepath),
            "requiresAction": False,
            "url": f"/api/uploads/{unique_filename}",
            "type": file.mimetype
        }
        
        db.setdefault('rawDocuments', []).append(new_doc)
        save_db(db)
        
        return jsonify({"success": True, "document": new_doc})

# Serve uploaded files
@app.route('/api/uploads/<filename>')
def serve_upload(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# Delete document
@app.route('/api/documents/<doc_id>', methods=['DELETE'])
def delete_document(doc_id):
    db = load_db()
    docs = db.get('rawDocuments', [])
    
    # Find and remove
    for i, doc in enumerate(docs):
        if doc['id'] == doc_id:
            # Optionally delete the file from the filesystem here if it exists in uploads
            if doc.get('url', '').startswith('/api/uploads/'):
                filename = doc['url'].split('/')[-1]
                filepath = os.path.join(UPLOAD_FOLDER, filename)
                if os.path.exists(filepath):
                    os.remove(filepath)
            
            docs.pop(i)
            save_db(db)
            return jsonify({"success": True})
            
    return jsonify({"error": "Document not found"}), 404

# Renew document due date
@app.route('/api/documents/renew', methods=['PUT'])
def renew_document():
    data = request.json
    doc_id = data.get('id')
    new_due = data.get('dueDate')
    db = load_db()
    docs = db.get('rawDocuments', [])
    for doc in docs:
        if doc['id'] == doc_id:
            doc['dueDate'] = new_due
            save_db(db)
            return jsonify({"success": True, "dueDate": new_due})
    return jsonify({"error": "Document not found"}), 404

# Handle payments
@app.route('/api/pay', methods=['POST'])
def process_payment():
    from datetime import datetime
    data = request.json
    pay_type = data.get('type')
    pay_id = data.get('id')
    pay_method = data.get('payMethod', 'card')
    pay_amount = data.get('amount', 0)
    bill_name = data.get('billName', 'Bill Payment')
    
    db = load_db()
    
    # If paying from wallet, deduct the balance
    if pay_method == 'wallet':
        wallet_balance = db['financesSummary'].get('walletBalance', 0)
        if pay_amount > wallet_balance:
            return jsonify({"error": "Insufficient wallet balance"}), 400
        db['financesSummary']['walletBalance'] = round(wallet_balance - pay_amount, 2)
    
    # Determine description for history
    description = bill_name
    if pay_type == 'bills':
        description = 'All Bills Payment'
        db['financesSummary']['upcomingBills'] = []
    elif pay_type == 'single_bill':
        # Find the bill name before removing it
        bills = db['financesSummary'].get('upcomingBills', [])
        for b in bills:
            if b['id'] == pay_id:
                description = b['name']
                break
        db['financesSummary']['upcomingBills'] = [b for b in bills if b['id'] != pay_id]
    elif pay_type == 'subscription':
        subs = db['financesSummary'].get('subscriptions', [])
        for sub in subs:
            if sub['id'] == pay_id:
                sub['status'] = 'Active'
                description = sub['name'] + ' (Subscription)'
    
    # Log transaction
    txn = {
        "id": f"txn_{uuid.uuid4().hex[:8]}",
        "date": datetime.now().isoformat(),
        "description": description,
        "amount": pay_amount,
        "method": pay_method,
        "type": "debit",
        "status": "completed"
    }
    db.setdefault('transactionHistory', []).insert(0, txn)
                
    save_db(db)
    return jsonify({"success": True, "db": db})

# Handle action clicks
@app.route('/api/action', methods=['POST'])
def process_action():
    data = request.json
    action = data.get('action')
    item_id = data.get('id')
    
    # In a real app, this would mutate the DB state (e.g. mark email as read, sign doc)
    # For now, it just returns success.
    return jsonify({"success": True})

# Handle wallet operations (add/deduct money)
@app.route('/api/wallet', methods=['POST'])
def wallet_operation():
    from datetime import datetime
    data = request.json
    operation = data.get('operation')  # 'add' or 'deduct'
    amount = data.get('amount', 0)
    
    if not isinstance(amount, (int, float)) or amount <= 0:
        return jsonify({"error": "Invalid amount"}), 400
    
    db = load_db()
    current_balance = db['financesSummary'].get('walletBalance', 0)
    
    if operation == 'add':
        current_balance += amount
        # Log wallet top-up
        txn = {
            "id": f"txn_{uuid.uuid4().hex[:8]}",
            "date": datetime.now().isoformat(),
            "description": "Wallet Top-Up",
            "amount": amount,
            "method": "bank",
            "type": "credit",
            "status": "completed"
        }
        db.setdefault('transactionHistory', []).insert(0, txn)
    elif operation == 'deduct':
        if amount > current_balance:
            return jsonify({"error": "Insufficient balance"}), 400
        current_balance -= amount
    else:
        return jsonify({"error": "Invalid operation"}), 400
    
    db['financesSummary']['walletBalance'] = round(current_balance, 2)
    save_db(db)
    
    return jsonify({"success": True, "walletBalance": db['financesSummary']['walletBalance']})

# Calendar Notes - Get notes for a date
@app.route('/api/notes/<date_str>', methods=['GET'])
def get_notes(date_str):
    db = load_db()
    notes = db.get('calendarNotes', {}).get(date_str, [])
    return jsonify({"notes": notes})

# Calendar Notes - Add a note
@app.route('/api/notes', methods=['POST'])
def add_note():
    from datetime import datetime
    data = request.json
    date_str = data.get('date')  # YYYY-MM-DD
    text = data.get('text', '').strip()
    note_type = data.get('type', 'reminder')  # reminder, appointment, task
    note_time = data.get('time', '')  # HH:MM
    
    if not date_str or not text:
        return jsonify({"error": "Date and text are required"}), 400
    
    db = load_db()
    if 'calendarNotes' not in db:
        db['calendarNotes'] = {}
    if date_str not in db['calendarNotes']:
        db['calendarNotes'][date_str] = []
    
    note = {
        "id": f"note_{uuid.uuid4().hex[:8]}",
        "text": text,
        "type": note_type,
        "time": note_time,
        "createdAt": datetime.now().isoformat()
    }
    
    db['calendarNotes'][date_str].append(note)
    save_db(db)
    
    return jsonify({"success": True, "note": note})

# Calendar Notes - Delete a note
@app.route('/api/notes/<date_str>/<note_id>', methods=['DELETE'])
def delete_note(date_str, note_id):
    db = load_db()
    notes = db.get('calendarNotes', {}).get(date_str, [])
    db['calendarNotes'][date_str] = [n for n in notes if n['id'] != note_id]
    
    # Clean up empty date entries
    if len(db['calendarNotes'][date_str]) == 0:
        del db['calendarNotes'][date_str]
    
    save_db(db)
    return jsonify({"success": True})

if __name__ == '__main__':
    print("Starting Chief of Staff Backend on port 5000...")
    app.run(port=5000, debug=True)
