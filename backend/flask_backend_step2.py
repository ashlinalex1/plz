# flask_backend_step2.py

import pickle
import re
import nltk
import pandas as pd
import os
from datetime import datetime, date, timedelta
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from nltk.corpus import stopwords
from nltk import PorterStemmer
from supabase_helper import SupabaseHelper

# --- Configuration & Setup ---
CHECK_INTERVAL = 5 # Must match the tracker's interval

# --- Preprocessing Logic (from notebook) ---
try:
    stopwords.words('english')
except LookupError:
    nltk.download('stopwords')
    nltk.download('punkt')

stop_words = set(stopwords.words('english'))
port_stemmer = PorterStemmer()
def preprocessing(text):
    text = text.lower()
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^a-zA-Z]", " ", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r'[^\w\s,.!?]', '', text)
    text = text.split()
    text = [port_stemmer.stem(word) for word in text if not word in stop_words]
    return ' '.join(text)

# --- Flask App Initialization & ML Asset Loading ---
app = Flask(__name__, template_folder='.') # Serve templates from the root directory
CORS(app)  # Enable CORS for frontend access

# Initialize Supabase
supabase_helper = None
try:
    supabase_helper = SupabaseHelper()
    supabase_helper.set_user_id("demo-user-12345")  # Demo user for testing
    print("✅ Supabase connected")
except Exception as e:
    print(f"⚠️  Supabase not available: {e}")

model, vectorizer = None, None
try:
    with open('model_reclassified.pkl', 'rb') as f_model:
        model = pickle.load(f_model)
    with open('tfidf_vectorizer_reclassified.pkl', 'rb') as f_vec:
        vectorizer = pickle.load(f_vec)
    print("✅ Model and vectorizer loaded successfully")
except Exception as e:
    print(f"❌ Fatal Error: Could not load ML assets. {e}")

# --- Web Page Routes ---

@app.route('/')
def dashboard():
    """Serves the main dashboard page."""
    return render_template('index.html')

# --- API Routes ---

@app.route('/api/activity-data')
def get_activity_data():
    """Reads the daily CSV and returns aggregated time per category."""
    today_csv = f"desktop_activity_{datetime.now().strftime('%Y-%m-%d')}.csv"
    if not os.path.isfile(today_csv):
        return jsonify({})
    try:
        df = pd.read_csv(today_csv)
        if df.empty:
            return jsonify({})
        time_per_category = (df['Category'].value_counts() * CHECK_INTERVAL / 60).round(2) # in minutes
        return jsonify(time_per_category.to_dict())
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/predict', methods=['POST'])
def predict():
    """Receives text and returns a category prediction (for the tracker)."""
    if not model or not vectorizer:
        return jsonify({'error': 'ML model not available.'}), 500

    data = request.get_json()
    if not data or 'text' not in data:
        return jsonify({'error': 'Invalid request.'}), 400

    try:
        text_input = data['text']
        preprocessed_text = preprocessing(text_input)
        text_tfidf = vectorizer.transform([preprocessed_text])
        predicted_category = model.predict(text_tfidf)
        return jsonify({'category': predicted_category[0]})
    except Exception as e:
        return jsonify({'error': f'Prediction error: {str(e)}'}), 500

# --- New Supabase API Routes ---

@app.route('/api/daily-summary', methods=['GET'])
def get_daily_summary_api():
    """Get daily summary from Supabase."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        date_str = request.args.get('date')  # Optional: specific date
        if date_str:
            from datetime import datetime as dt
            target_date = dt.strptime(date_str, '%Y-%m-%d').date()
            summary = supabase_helper.get_daily_summary(target_date)
        else:
            summary = supabase_helper.get_daily_summary()
        
        if summary:
            return jsonify(summary)
        else:
            return jsonify({'message': 'No data available'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/last-7-days', methods=['GET'])
def get_last_7_days_api():
    """Get last 7 days summary from Supabase."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        days = int(request.args.get('days', 7))
        summaries = supabase_helper.get_last_n_days(days)
        return jsonify(summaries)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/weekly-summary', methods=['GET'])
def get_weekly_summary_api():
    """Get weekly summary from Supabase."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        summary = supabase_helper.get_weekly_summary()
        if summary:
            return jsonify(summary)
        else:
            return jsonify({'message': 'No data available'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/top-apps', methods=['GET'])
def get_top_apps_api():
    """Get top applications by category from Supabase."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        days = int(request.args.get('days', 7))
        top_apps = supabase_helper.get_top_apps(days)
        return jsonify(top_apps)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/activity-logs', methods=['GET'])
def get_activity_logs_api():
    """Get activity logs from Supabase."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        date_str = request.args.get('date')
        limit = int(request.args.get('limit', 100))
        
        if date_str:
            from datetime import datetime as dt
            target_date = dt.strptime(date_str, '%Y-%m-%d').date()
            logs = supabase_helper.get_activity_logs(target_date, limit)
        else:
            logs = supabase_helper.get_activity_logs(limit=limit)
        
        return jsonify(logs)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/stats', methods=['GET'])
def get_stats_api():
    """Get comprehensive statistics."""
    if not supabase_helper:
        return jsonify({'error': 'Supabase not available'}), 503
    
    try:
        # Get today's summary
        today_summary = supabase_helper.get_daily_summary()
        
        # Get last 7 days
        last_7_days = supabase_helper.get_last_n_days(7)
        
        # Get current week
        weekly_summary = supabase_helper.get_weekly_summary()
        
        # Get top apps
        top_apps = supabase_helper.get_top_apps(7)
        
        return jsonify({
            'today': today_summary,
            'last_7_days': last_7_days,
            'current_week': weekly_summary,
            'top_apps': top_apps
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# --- Main Execution ---

if __name__ == '__main__':
    print("=" * 60)
    print("🚀 Starting Flask Backend Server")
    print("=" * 60)
    print("📍 Server: http://127.0.0.1:5000")
    print("=" * 60)
    app.run(debug=True, host='127.0.0.1', port=5000)
