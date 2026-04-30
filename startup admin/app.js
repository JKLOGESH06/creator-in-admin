// --- Firebase References (Firestore) ---
// Note: 'db' is initialized in index.html for the Customer Firebase project
const colProjects = db.collection('projects');
const colRequests = db.collection('requests');
const colSettings = db.collection('settings');

// --- Global Data (Updated via Firestore) ---
let projects = [];
let requests = [];
let orders = []; // Firestore might not have an orders collection yet, we'll map from projects

// --- Listeners ---
colProjects.onSnapshot((snapshot) => {
    projects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderView();
}, err => console.error("Projects Listener Error:", err));

colRequests.onSnapshot((snapshot) => {
    requests = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderView();
}, err => console.error("Requests Listener Error:", err));

// --- Global State ---
let state = {
    user: JSON.parse(localStorage.getItem('user')) || null,
    currentView: 'dashboard',
    theme: localStorage.getItem('theme') || 'dark'
};

// --- Global Functions ---
window.handleLogin = function () {
    console.log('Login button clicked');
    const emailEl = document.getElementById('email');
    const passwordEl = document.getElementById('password');
    if (!emailEl || !passwordEl) return;

    const email = emailEl.value.trim();
    const password = passwordEl.value.trim();

    // Basic hardcoded admin check (can be expanded to Firebase Auth later)
    if (email === 'admin@creatorin.com' && password === 'admin123') {
        const user = { name: 'Admin', role: 'Super Admin', email };
        state.user = user;
        localStorage.setItem('user', JSON.stringify(user));
        document.getElementById('login-overlay').classList.remove('active');
        document.getElementById('app').classList.remove('hidden');
        renderView();
    } else {
        document.getElementById('login-error').classList.remove('hidden');
    }
};

window.logout = function () {
    state.user = null;
    localStorage.removeItem('user');
    location.reload();
};

window.toggleTheme = function () {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', state.theme);
    applyTheme();
};

window.toggleSidebar = function () {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.toggle('active');
};

window.showNotification = function (message, type = 'success') {
    const root = document.getElementById('notification-root');
    const toast = document.createElement('div');
    toast.className = `notification glass ${type}`;
    toast.innerHTML = `
        <div class="notification-content">
            <i data-lucide="${type === 'success' ? 'check-circle' : 'alert-circle'}"></i>
            <span>${message}</span>
        </div>
    `;
    root.appendChild(toast);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

window.switchView = function (view) {
    state.currentView = view;
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-view') === view);
    });
    renderView();
};

function applyTheme() {
    document.body.className = state.theme + '-mode';
}

function renderView(searchQuery = '') {
    if (!state.user) return;
    const container = document.getElementById('view-container');
    if (!container) return;
    container.innerHTML = '';

    switch (state.currentView) {
        case 'dashboard': renderDashboard(container, searchQuery); break;
        case 'projects': renderProjects(container, searchQuery); break;
        default: renderDashboard(container, searchQuery);
    }

    if (window.lucide) lucide.createIcons();
}

function renderDashboard(container, searchQuery) {
    const completedProjectsCount = projects.filter(p => p.status === 'Completed').length;
    const activeProjectsCount = projects.filter(p => p.status === 'Active').length;

    container.innerHTML = `
        <div class="dashboard-grid">
            <div class="stat-card glass" style="cursor: pointer;" onclick="switchView('projects')">
                <div class="stat-info">
                    <h3>${projects.length}</h3>
                    <p>Total Projects</p>
                </div>
            </div>
            <div class="stat-card glass" style="cursor: pointer;" onclick="switchView('projects')">
                <div class="stat-info">
                    <h3>${completedProjectsCount}</h3>
                    <p>Completed Projects</p>
                </div>
            </div>
            <div class="stat-card glass" style="cursor: pointer;" onclick="switchView('requests')">
                <div class="stat-info">
                    <h3>${requests.filter(r => !r.status || r.status === 'New').length}</h3>
                    <p>New Requests</p>
                </div>
            </div>
            <div class="stat-card glass" style="cursor: pointer;" onclick="showNotification('Revenue breakdown coming soon!')">
                <div class="stat-info">
                    <h3>₹${projects.reduce((acc, p) => acc + (parseInt(p.price) || 0), 0)}</h3>
                    <p>Est. Value</p>
                </div>
            </div>
        </div>
    `;
}

function renderProjects(container, searchQuery) {
    const filteredProjects = projects.filter(p => 
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const ongoing = filteredProjects.filter(p => p.status === 'Active' || !p.status);
    const completed = filteredProjects.filter(p => p.status === 'Completed');

    container.innerHTML = `
        <div class="view-header"><h1>Project Management</h1></div>
        
        <!-- Ongoing Projects -->
        <div class="card glass" style="margin-bottom: 2rem;">
            <div class="card-header"><h2>Ongoing Projects</h2></div>
            <div class="card-body">
                <table class="data-table">
                    <thead><tr><th>Title</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${ongoing.map(p => `
                            <tr>
                                <td class="font-bold">${p.title}</td>
                                <td>${p.category || 'N/A'}</td>
                                <td>₹${p.price || 0}</td>
                                <td>
                                    <div class="action-group">
                                        <button class="btn-primary" style="padding: 0.3rem 0.6rem; font-size: 0.7rem; width: auto;" onclick="markAsCompleted('${p.id}')">Mark Complete</button>
                                        <button class="btn-icon-sm text-error" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2"></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Completed Projects -->
        <div class="card glass">
            <div class="card-header"><h2>Completed Projects</h2></div>
            <div class="card-body">
                <table class="data-table">
                    <thead><tr><th>Title</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${completed.map(p => `
                            <tr>
                                <td class="font-bold">${p.title}</td>
                                <td>${p.category || 'N/A'}</td>
                                <td>₹${p.price || 0}</td>
                                <td>
                                    <div class="action-group">
                                        <span class="status-badge completed">Completed</span>
                                        <button class="btn-icon-sm text-error" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2"></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

window.markAsCompleted = function (id) {
    colProjects.doc(id).update({ status: 'Completed' })
        .then(() => showNotification('Project marked as completed!', 'success'))
        .catch(err => showNotification('Error updating project', 'error'));
};

window.deleteProject = function (id) {
    if (confirm('Are you sure you want to delete this project?')) {
        colProjects.doc(id).delete()
            .then(() => showNotification('Project deleted successfully', 'error'))
            .catch(err => showNotification('Error deleting project', 'error'));
    }
};

// Initial Run
window.onload = function () {
    applyTheme();
    if (state.user) {
        const loginOverlay = document.getElementById('login-overlay');
        if (loginOverlay) loginOverlay.classList.remove('active');
        const app = document.getElementById('app');
        if (app) app.classList.remove('hidden');
        renderView();
    }
};
