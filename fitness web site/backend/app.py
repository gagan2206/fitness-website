from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend requests

# Database setup
DATABASE = 'fitness.db'

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row  # Return rows as dictionaries
    return conn

def init_db():
    """Initialize database with workouts table"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS workouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity TEXT NOT NULL,
            duration INTEGER NOT NULL,
            calories INTEGER NOT NULL,
            date TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

# Initialize database when app starts
init_db()

# ============= CRUD OPERATIONS =============

@app.route('/api/workouts', methods=['GET'])
def get_workouts():
    """Get all workouts"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM workouts ORDER BY date DESC')
        workouts = cursor.fetchall()
        conn.close()
        
        # Convert to list of dictionaries
        result = [dict(workout) for workout in workouts]
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/workouts/<int:id>', methods=['GET'])
def get_workout(id):
    """Get single workout by ID"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM workouts WHERE id = ?', (id,))
        workout = cursor.fetchone()
        conn.close()
        
        if workout:
            return jsonify(dict(workout)), 200
        return jsonify({'error': 'Workout not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/workouts', methods=['POST'])
def create_workout():
    """Create new workout"""
    try:
        data = request.get_json()
        
        # Validation
        required_fields = ['activity', 'duration', 'calories', 'date']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'{field} is required'}), 400
        
        activity = data['activity']
        duration = int(data['duration'])
        calories = int(data['calories'])
        date = data['date']
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO workouts (activity, duration, calories, date)
            VALUES (?, ?, ?, ?)
        ''', (activity, duration, calories, date))
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        
        return jsonify({
            'id': new_id,
            'activity': activity,
            'duration': duration,
            'calories': calories,
            'date': date,
            'message': 'Workout added successfully'
        }), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/workouts/<int:id>', methods=['PUT'])
def update_workout(id):
    """Update existing workout"""
    try:
        data = request.get_json()
        
        activity = data.get('activity')
        duration = data.get('duration')
        calories = data.get('calories')
        date = data.get('date')
        
        if not all([activity, duration, calories, date]):
            return jsonify({'error': 'All fields are required'}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE workouts 
            SET activity = ?, duration = ?, calories = ?, date = ?
            WHERE id = ?
        ''', (activity, duration, calories, date, id))
        conn.commit()
        
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({'error': 'Workout not found'}), 404
        
        conn.close()
        return jsonify({'message': 'Workout updated successfully'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/workouts/<int:id>', methods=['DELETE'])
def delete_workout(id):
    """Delete workout"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM workouts WHERE id = ?', (id,))
        conn.commit()
        
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({'error': 'Workout not found'}), 404
        
        conn.close()
        return jsonify({'message': 'Workout deleted successfully'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get aggregated statistics"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Total workouts
        cursor.execute('SELECT COUNT(*) as total FROM workouts')
        total = cursor.fetchone()[0]
        
        # Average calories
        cursor.execute('SELECT AVG(calories) as avg_calories FROM workouts')
        avg_calories = cursor.fetchone()[0] or 0
        
        # Total duration
        cursor.execute('SELECT SUM(duration) as total_duration FROM workouts')
        total_duration = cursor.fetchone()[0] or 0
        
        conn.close()
        
        return jsonify({
            'totalWorkouts': total,
            'avgCalories': round(avg_calories),
            'totalDuration': total_duration
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)