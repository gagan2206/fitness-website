const API_URL = 'http://localhost:5000/api';
let currentEditId = null;
let chartInstance = null;

// Helper: Get today's date in YYYY-MM-DD
function getTodayDate() {
    return new Date().toISOString().split('T')[0];
}

// Set default date
document.getElementById('workoutDate').value = getTodayDate();

// ============= API CALLS =============
async function fetchWorkouts() {
    try {
        const response = await fetch(`${API_URL}/workouts`);
        const workouts = await response.json();
        renderTable(workouts);
        fetchStats();
        return workouts;
    } catch (error) {
        console.error('Error fetching workouts:', error);
        showError('Cannot connect to backend. Make sure Flask is running on port 5000');
    }
}

async function fetchStats() {
    try {
        const response = await fetch(`${API_URL}/stats`);
        const stats = await response.json();
        document.getElementById('totalWorkouts').innerText = stats.totalWorkouts;
        document.getElementById('avgCalories').innerText = stats.avgCalories;
        document.getElementById('totalDuration').innerText = stats.totalDuration;
    } catch (error) {
        console.error('Error fetching stats:', error);
    }
}

async function addWorkout() {
    const workout = {
        activity: document.getElementById('activityType').value,
        duration: parseInt(document.getElementById('duration').value),
        calories: parseInt(document.getElementById('calories').value),
        date: document.getElementById('workoutDate').value || getTodayDate()
    };

    if (workout.duration <= 0 || workout.calories <= 0) {
        alert('Please enter valid duration and calories');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(workout)
        });
        
        if (response.ok) {
            clearForm();
            fetchWorkouts();
            if (document.getElementById('analyticsModal').style.display === 'flex') {
                updateChart();
            }
        } else {
            const error = await response.json();
            alert(error.error);
        }
    } catch (error) {
        console.error('Error adding workout:', error);
        alert('Failed to add workout');
    }
}

async function updateWorkout() {
    if (!currentEditId) return;

    const workout = {
        activity: document.getElementById('activityType').value,
        duration: parseInt(document.getElementById('duration').value),
        calories: parseInt(document.getElementById('calories').value),
        date: document.getElementById('workoutDate').value
    };

    try {
        const response = await fetch(`${API_URL}/workouts/${currentEditId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(workout)
        });

        if (response.ok) {
            clearForm();
            resetEditMode();
            fetchWorkouts();
            if (document.getElementById('analyticsModal').style.display === 'flex') {
                updateChart();
            }
        } else {
            alert('Failed to update workout');
        }
    } catch (error) {
        console.error('Error updating workout:', error);
    }
}

async function deleteWorkout(id) {
    if (confirm('Delete this workout permanently?')) {
        try {
            const response = await fetch(`${API_URL}/workouts/${id}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                if (currentEditId === id) clearForm();
                fetchWorkouts();
                if (document.getElementById('analyticsModal').style.display === 'flex') {
                    updateChart();
                }
            } else {
                alert('Failed to delete workout');
            }
        } catch (error) {
            console.error('Error deleting workout:', error);
        }
    }
}

// ============= UI RENDERING =============
function renderTable(workouts) {
    const tbody = document.getElementById('tableBody');
    
    if (!workouts || workouts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-message">✨ No workouts yet. Add your first session! ✨</td></tr>';
        document.getElementById('recordCountBadge').innerText = '0 records';
        return;
    }

    tbody.innerHTML = '';
    workouts.forEach(workout => {
        const row = tbody.insertRow();
        const formattedDate = workout.date.split('-').reverse().join('/');
        
        row.insertCell(0).innerHTML = `<i class="fas fa-dumbbell"></i> ${workout.activity}`;
        row.insertCell(1).innerHTML = `${workout.duration} min`;
        row.insertCell(2).innerHTML = `${workout.calories} kcal`;
        row.insertCell(3).innerHTML = formattedDate;
        
        const actionCell = row.insertCell(4);
        const editBtn = document.createElement('button');
        editBtn.innerHTML = '<i class="fas fa-edit"></i>';
        editBtn.style.background = '#ffae42';
        editBtn.style.marginRight = '8px';
        editBtn.onclick = () => startEdit(workout);
        
        const delBtn = document.createElement('button');
        delBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
        delBtn.style.background = '#ff5e7e';
        delBtn.onclick = () => deleteWorkout(workout.id);
        
        actionCell.appendChild(editBtn);
        actionCell.appendChild(delBtn);
    });
    
    document.getElementById('recordCountBadge').innerText = `${workouts.length} record${workouts.length !== 1 ? 's' : ''}`;
}

function startEdit(workout) {
    currentEditId = workout.id;
    document.getElementById('activityType').value = workout.activity;
    document.getElementById('duration').value = workout.duration;
    document.getElementById('calories').value = workout.calories;
    document.getElementById('workoutDate').value = workout.date;
    
    document.getElementById('addBtn').disabled = true;
    document.getElementById('updateBtn').disabled = false;
    document.getElementById('cancelUpdateBtn').style.display = 'inline-block';
}

function clearForm() {
    document.getElementById('activityType').value = 'Running';
    document.getElementById('duration').value = '30';
    document.getElementById('calories').value = '280';
    document.getElementById('workoutDate').value = getTodayDate();
}

function resetEditMode() {
    currentEditId = null;
    document.getElementById('addBtn').disabled = false;
    document.getElementById('updateBtn').disabled = true;
    clearForm();
}

function cancelUpdate() {
    resetEditMode();
}

function showError(message) {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = `<tr><td colspan="5" class="empty-message">⚠️ ${message} ⚠️</td></tr>`;
}

// ============= CHART & MODAL =============
async function updateChart() {
    const response = await fetch(`${API_URL}/workouts`);
    const workouts = await response.json();
    
    const ctx = document.getElementById('workoutChart').getContext('2d');
    if (chartInstance) chartInstance.destroy();
    
    if (!workouts.length) {
        document.getElementById('insightsText').innerHTML = 'No data yet. Add workouts to see charts!';
        return;
    }
    
    const sorted = [...workouts].sort((a,b) => new Date(a.date) - new Date(b.date));
    const recent = sorted.slice(-7);
    const labels = recent.map(w => `${w.activity.slice(0,3)} ${w.date.slice(5)}`);
    const calData = recent.map(w => w.calories);
    const durData = recent.map(w => w.duration);
    
    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                { label: '🔥 Calories', data: calData, borderColor: '#ffae42', tension: 0.3, fill: true },
                { label: '⏱️ Duration', data: durData, borderColor: '#2dffb6', borderDash: [5, 5], tension: 0.3 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true
        }
    });
    
    const totalCals = workouts.reduce((s,w) => s + w.calories, 0);
    const avgCal = workouts.length ? Math.round(totalCals / workouts.length) : 0;
    document.getElementById('insightsText').innerHTML = `📊 ${workouts.length} workouts logged | Avg ${avgCal} kcal/session | Keep crushing it! 💪`;
}

function openModal() {
    const modal = document.getElementById('analyticsModal');
    modal.style.display = 'flex';
    updateChart();
}

function closeModal() {
    document.getElementById('analyticsModal').style.display = 'none';
}

// ============= EVENT LISTENERS =============
document.getElementById('addBtn').addEventListener('click', addWorkout);
document.getElementById('updateBtn').addEventListener('click', updateWorkout);
document.getElementById('cancelUpdateBtn').addEventListener('click', cancelUpdate);
document.getElementById('viewDataModalBtn').addEventListener('click', openModal);
document.querySelector('.close-modal').addEventListener('click', closeModal);
window.addEventListener('click', (e) => {
    if (e.target === document.getElementById('analyticsModal')) closeModal();
});

// Initialize
fetchWorkouts();