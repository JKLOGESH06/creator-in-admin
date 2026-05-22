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
    projects = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    renderView();
}, err => console.error("Projects Listener Error:", err));

colRequests.onSnapshot((snapshot) => {
    requests = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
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

    // Attempt Firebase Login for write permissions
    auth.signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            const user = { name: 'Admin', role: 'Super Admin', email };
            state.user = user;
            localStorage.setItem('user', JSON.stringify(user));
            document.getElementById('login-overlay').classList.remove('active');
            document.getElementById('app').classList.remove('hidden');
            renderView();
            showNotification('Successfully logged in to database!', 'success');
        })
        .catch((error) => {
            console.error("Firebase Login Error:", error);
            // Fallback for UI if Firebase login fails but hardcoded check passes
            if ((email === 'admin@creatorin.com' || email === 'admin@creators.in') && password === 'admin123') {
                const user = { name: 'Admin', role: 'Super Admin', email };
                state.user = user;
                localStorage.setItem('user', JSON.stringify(user));
                document.getElementById('login-overlay').classList.remove('active');
                document.getElementById('app').classList.remove('hidden');
                renderView();
                showNotification('Successfully logged in!', 'success');
            } else {
                document.getElementById('login-error').innerText = "Invalid credentials or database error";
                document.getElementById('login-error').classList.remove('hidden');
            }
        });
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

    // Close sidebar on mobile
    const sidebar = document.getElementById('sidebar');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }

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
        case 'requests': renderRequests(container, searchQuery); break;
        default: renderDashboard(container, searchQuery);
    }

    if (window.lucide) lucide.createIcons();
}

function renderDashboard(container, searchQuery) {
    const completedProjectsCount = projects.filter(p => p.status && p.status.toLowerCase() === 'completed').length;
    const activeProjectsCount = projects.filter(p => !p.status || p.status.toLowerCase() !== 'completed').length;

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
                    <h3>${requests.filter(r => !r.status || r.status.toLowerCase() === 'new').length}</h3>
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
    const filteredProjects = projects.filter(p => {
        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return (p.title && p.title.toLowerCase().includes(s)) ||
            (p.category && p.category.toLowerCase().includes(s)) ||
            (p.id && p.id.toLowerCase().includes(s));
    });

    const ongoing = filteredProjects.filter(p => !p.status || p.status.toLowerCase() !== 'completed');
    const completed = filteredProjects.filter(p => p.status && p.status.toLowerCase() === 'completed');

    container.innerHTML = `
        <div class="view-header"><h1>Project Management</h1></div>
        
        <!-- Ongoing Projects -->
        <div class="card glass" style="margin-bottom: 2rem;">
            <div class="card-header"><h2>Ongoing Projects</h2></div>
            <div class="card-body">
                <table class="data-table">
                    <thead><tr><th>Title</th><th>Category</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${ongoing.map(p => `
                            <tr>
                                <td class="font-bold">${p.title || 'Untitled Project'}</td>
                                <td>${p.category || 'N/A'}</td>
                                <td>₹${p.price || 0}</td>
                                <td><span class="status-badge ${p.status ? p.status.toLowerCase().replace(' ', '-') : 'active'}">${p.status || 'Active'}</span></td>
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
                    <thead><tr><th>Title</th><th>Category</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${completed.map(p => `
                            <tr>
                                <td class="font-bold">${p.title || 'Untitled Project'}</td>
                                <td>${p.category || 'N/A'}</td>
                                <td>₹${p.price || 0}</td>
                                <td><span class="status-badge completed">Completed</span></td>
                                <td>
                                    <div class="action-group">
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

function renderRequests(container, searchQuery) {
    const filteredRequests = requests.filter(r => {
        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return (r.name && r.name.toLowerCase().includes(s)) ||
            (r.email && r.email.toLowerCase().includes(s)) ||
            (r.projectType && r.projectType.toLowerCase().includes(s));
    });

    container.innerHTML = `
        <div class="view-header"><h1>Student Requests</h1></div>
        
        <div class="card glass">
            <div class="card-header"><h2>Recent Requests</h2></div>
            <div class="card-body">
                <table class="data-table">
                    <thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${filteredRequests.map(r => `
                            <tr>
                                <td class="font-bold">${r.name || 'Anonymous'}</td>
                                <td>${r.email || 'N/A'}</td>
                                <td>${r.projectType || 'N/A'}</td>
                                <td><span class="status-badge ${r.status ? r.status.toLowerCase() : 'new'}">${r.status || 'New'}</span></td>
                                <td>
                                    <div class="action-group">
                                        <button class="btn-primary" style="padding: 0.3rem 0.6rem; font-size: 0.7rem; width: auto;" onclick="promoteToProject('${r.id}')">Promote</button>
                                        <button class="btn-icon-sm text-error" onclick="deleteRequest('${r.id}')"><i data-lucide="trash-2"></i></button>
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

window.promoteToProject = function (id) {
    const request = requests.find(r => r.id === id);
    if (!request) return;

    if (confirm(`Promote request from ${request.name} to a project?`)) {
        colProjects.add({
            title: request.projectType || 'New Project',
            category: 'Student Request',
            price: 0,
            status: 'Active',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            studentId: request.id,
            studentEmail: request.email
        }).then(() => {
            colRequests.doc(id).update({ status: 'Promoted' });
            showNotification('Request promoted to project!', 'success');
        }).catch(err => showNotification('Error promoting request', 'error'));
    }
};

window.deleteRequest = function (id) {
    colRequests.doc(id).delete()
        .then(() => showNotification('Request deleted', 'error'))
        .catch(err => {
            console.error("Delete Request Error:", err);
            showNotification(`Error: ${err.message || err}`, 'error');
        });
};

window.markAsCompleted = function (id) {
    colProjects.doc(id).update({ status: 'Completed' })
        .then(() => showNotification('Project marked as completed!', 'success'))
        .catch(err => {
            console.error("Update Error:", err);
            showNotification(`Error: ${err.message || 'Check database permissions'}`, 'error');
        });
};

window.deleteProject = function (id) {
    colProjects.doc(id).delete()
        .then(() => showNotification('Project deleted successfully', 'error'))
        .catch(err => {
            console.error("Delete Project Error:", err);
            showNotification(`Error: ${err.message || err}`, 'error');
        });
};

// Initial Run
window.onload = function () {
    applyTheme();

    // Check for Firebase Auth session
    auth.onAuthStateChanged((user) => {
        if (user) {
            state.user = { name: 'Admin', role: 'Super Admin', email: user.email };
            localStorage.setItem('user', JSON.stringify(state.user));
            document.getElementById('login-overlay').classList.remove('active');
            document.getElementById('app').classList.remove('hidden');
            renderView();

            // Add Search Listener (once)
            const searchInput = document.getElementById('global-search');
            if (searchInput && !searchInput.dataset.listener) {
                searchInput.addEventListener('input', (e) => renderView(e.target.value));
                searchInput.dataset.listener = 'true';
            }
        } else {
            // No Firebase user, force login overlay
            state.user = null;
            localStorage.removeItem('user');
            document.getElementById('login-overlay').classList.add('active');
            document.getElementById('app').classList.add('hidden');
        }
    });
};
