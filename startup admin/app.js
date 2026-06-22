// --- Early Session Restoration (Prevents flashing/redirecting to login page) ---
if (localStorage.getItem('user')) {
    const loginOverlay = document.getElementById('login-overlay');
    if (loginOverlay) loginOverlay.classList.remove('active');
    const app = document.getElementById('app');
    if (app) app.classList.remove('hidden');
}

// --- Firebase References (Firestore) ---
// Note: 'db' is initialized in index.html for the Customer Firebase project
const colProjects = db.collection('projects');
const colRequests = db.collection('requests');
const colSettings = db.collection('settings');
const colMessages = db.collection('contact_messages');

// --- Global Data (Updated via Firestore) ---
let projects = [];
let requests = [];
let messages = [];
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

colMessages.onSnapshot((snapshot) => {
    messages = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    renderView();
}, err => console.error("Messages Listener Error:", err));

// --- Global State ---
let state = {
    user: JSON.parse(localStorage.getItem('user')) || null,
    currentView: localStorage.getItem('currentView') || 'dashboard',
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
    try {
        auth.signOut();
    } catch (e) {
        console.error("Firebase SignOut Error:", e);
    }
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
    localStorage.setItem('currentView', view);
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

    // Dynamically update active class on sidebar navigation items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-view') === state.currentView);
    });

    const container = document.getElementById('view-container');
    if (!container) return;
    container.innerHTML = '';

    switch (state.currentView) {
        case 'dashboard': renderDashboard(container, searchQuery); break;
        case 'projects': renderProjects(container, searchQuery); break;
        case 'requests': renderRequests(container, searchQuery); break;
        case 'messages': renderMessages(container, searchQuery); break;
        default: renderDashboard(container, searchQuery);
    }

    if (window.lucide) lucide.createIcons();
}

function renderDashboard(container, searchQuery) {
    const completedProjectsCount = projects.filter(p => p.status && p.status.toLowerCase() === 'completed').length;
    const activeProjectsCount = projects.filter(p => !p.status || p.status.toLowerCase() !== 'completed').length;

    // Filter requests that are "New"
    const newRequests = requests.filter(r => !r.status || r.status.toLowerCase() === 'new');
    const filteredRequests = newRequests.filter(r => {
        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return (r.name && r.name.toLowerCase().includes(s)) ||
            (r.email && r.email.toLowerCase().includes(s)) ||
            (r.phone && r.phone.toLowerCase().includes(s)) ||
            (r.branch && r.branch.toLowerCase().includes(s)) ||
            (r.desc && r.desc.toLowerCase().includes(s));
    });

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
                    <h3>${newRequests.length}</h3>
                    <p>New Requests</p>
                </div>
            </div>
            <div class="stat-card glass" style="cursor: pointer;" onclick="switchView('messages')">
                <div class="stat-info">
                    <h3>${messages.length}</h3>
                    <p>Total Messages</p>
                </div>
            </div>
            <div class="stat-card glass" style="cursor: pointer;" onclick="showNotification('Revenue breakdown coming soon!')">
                <div class="stat-info">
                    <h3>₹${projects.reduce((acc, p) => acc + (parseInt(p.price) || 0), 0)}</h3>
                    <p>Est. Value</p>
                </div>
            </div>
        </div>

        <!-- Recent Requests Section -->
        <div class="card glass" style="margin-top: 2rem;">
            <div class="card-header">
                <h2>Recent Requests</h2>
            </div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Contact Number</th>
                            <th>Project Name</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredRequests.length === 0 ? `
                            <tr>
                                <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">
                                    No new requests available
                                </td>
                            </tr>
                        ` : filteredRequests.map(r => `
                            <tr>
                                <td class="font-bold">${r.name || 'Anonymous'}</td>
                                <td>${r.email || 'N/A'}</td>
                                <td>${r.phone || 'N/A'}</td>
                                <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${r.desc || ''}">
                                    ${r.desc || 'N/A'}
                                </td>
                                <td>
                                    <div class="action-group">
                                        <button class="btn-primary" style="padding: 0.3rem 0.6rem; font-size: 0.7rem; width: auto;" onclick="promoteToProject('${r.id}')">Add to Project</button>
                                        <button class="btn-icon-sm text-error" onclick="deleteRequest('${r.id}')"><i data-lucide="trash-2"></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Recent Messages Section -->
        <div class="card glass" style="margin-top: 2rem;">
            <div class="card-header">
                <h2>Recent Messages</h2>
                <button class="btn-text" onclick="switchView('messages')">View All</button>
            </div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Sender</th>
                            <th>Message Preview</th>
                            <th>Date</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${messages.length === 0 ? `
                            <tr>
                                <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">
                                    No customer messages available
                                </td>
                            </tr>
                        ` : [...messages].sort((a, b) => {
                            const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
                            const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
                            return dateB - dateA;
                        }).slice(0, 5).map(m => `
                            <tr>
                                <td class="font-bold">${m.name || 'Anonymous'}</td>
                                <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${m.message || ''}">
                                    ${m.message || 'No content'}
                                </td>
                                <td>${m.createdAt || 'N/A'}</td>
                                <td>
                                    <div class="action-group">
                                        <a href="mailto:${m.email || ''}?subject=Reply to your Creators.in message&body=Hi ${m.name || ''},%0D%0A%0D%0A" class="btn-icon-sm" title="Reply via Email" style="color: var(--primary); display: flex; align-items: center; justify-content: center;">
                                            <i data-lucide="reply"></i>
                                        </a>
                                        <button class="btn-icon-sm text-error" onclick="deleteMessage('${m.id}')" title="Delete Message"><i data-lucide="trash-2"></i></button>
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

function renderProjects(container, searchQuery) {
    const filteredProjects = projects.filter(p => {
        // Dynamically find student details for searching
        const request = requests.find(r => r.id === p.studentId);
        const name = (request ? request.name : (p.studentName || '')).toLowerCase();
        const email = (p.studentEmail || (request ? request.email : '')).toLowerCase();
        const phone = (request ? request.phone : (p.studentPhone || '')).toLowerCase();
        const title = (p.title || '').toLowerCase();
        const category = (p.category || '').toLowerCase();

        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return title.includes(s) ||
            category.includes(s) ||
            name.includes(s) ||
            email.includes(s) ||
            phone.includes(s) ||
            (p.id && p.id.toLowerCase().includes(s));
    });

    const ongoing = filteredProjects.filter(p => !p.status || p.status.toLowerCase() !== 'completed');
    const completed = filteredProjects.filter(p => p.status && p.status.toLowerCase() === 'completed');

    container.innerHTML = `
        <div class="view-header"><h1>Project Management</h1></div>
        
        <!-- Ongoing Projects -->
        <div class="card glass" style="margin-bottom: 2rem;">
            <div class="card-header"><h2>Ongoing Projects</h2></div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Image</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Contact</th>
                            <th>Project Name</th>
                            <th>Price</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ongoing.map(p => {
                            const request = requests.find(r => r.id === p.studentId);
                            const studentName = request ? request.name : (p.studentName || 'N/A');
                            const studentEmail = p.studentEmail || (request ? request.email : 'N/A');
                            const studentPhone = request ? request.phone : (p.studentPhone || 'N/A');
                            return `
                                <tr>
                                    <td>
                                        <div style="position: relative; width: 45px; height: 35px; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); cursor: pointer;" onclick="editProjectImage('${p.id}')" title="Click to upload local photo">
                                            ${p.image ? `
                                                <img src="${p.image}" style="width: 100%; height: 100%; object-fit: cover;">
                                            ` : `
                                                <i data-lucide="image" style="width: 16px; height: 16px; color: var(--text-muted);"></i>
                                            `}
                                            <div style="position: absolute; bottom: 0; right: 0; background: rgba(0,0,0,0.6); width: 14px; height: 14px; border-top-left-radius: 4px; display: flex; align-items: center; justify-content: center;">
                                                <i data-lucide="pencil" style="width: 8px; height: 8px; color: #fff;"></i>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="font-bold">${studentName}</td>
                                    <td>${studentEmail}</td>
                                    <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                            <span>${studentPhone}</span>
                                            ${studentPhone !== 'N/A' ? `
                                                <a href="https://wa.me/${studentPhone.replace(/\D/g, '')}" target="_blank" style="color: #25D366; display: flex; align-items: center;" title="Chat on WhatsApp">
                                                    <i data-lucide="message-circle" style="width: 14px; height: 14px;"></i>
                                                </a>
                                            ` : ''}
                                        </div>
                                    </td>
                                    <td class="font-bold" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${p.title || ''}">${p.title || 'Untitled Project'}</td>
                                    <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                            <span>₹${p.price || 0}</span>
                                            <button class="btn-icon-sm" style="border: none; background: transparent; cursor: pointer; color: var(--text-muted); width: 1.5rem; height: 1.5rem;" onclick="editProjectPrice('${p.id}', ${p.price || 0})">
                                                <i data-lucide="pencil" style="width: 12px; height: 12px;"></i>
                                            </button>
                                        </div>
                                    </td>
                                    <td><span class="status-badge ${p.status ? p.status.toLowerCase().replace(' ', '-') : 'active'}">${p.status || 'Active'}</span></td>
                                    <td>
                                        <div class="action-group">
                                            <button class="btn-primary" style="padding: 0.3rem 0.6rem; font-size: 0.7rem; width: auto;" onclick="markAsCompleted('${p.id}')">Mark Complete</button>
                                            <button class="btn-icon-sm text-error" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2"></i></button>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Completed Projects -->
        <div class="card glass">
            <div class="card-header"><h2>Completed Projects</h2></div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Image</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Contact</th>
                            <th>Project Name</th>
                            <th>Price</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${completed.map(p => {
                            const request = requests.find(r => r.id === p.studentId);
                            const studentName = request ? request.name : (p.studentName || 'N/A');
                            const studentEmail = p.studentEmail || (request ? request.email : 'N/A');
                            const studentPhone = request ? request.phone : (p.studentPhone || 'N/A');
                            return `
                                <tr>
                                    <td>
                                        <div style="position: relative; width: 45px; height: 35px; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); cursor: pointer;" onclick="editProjectImage('${p.id}')" title="Click to upload local photo">
                                            ${p.image ? `
                                                <img src="${p.image}" style="width: 100%; height: 100%; object-fit: cover;">
                                            ` : `
                                                <i data-lucide="image" style="width: 16px; height: 16px; color: var(--text-muted);"></i>
                                            `}
                                            <div style="position: absolute; bottom: 0; right: 0; background: rgba(0,0,0,0.6); width: 14px; height: 14px; border-top-left-radius: 4px; display: flex; align-items: center; justify-content: center;">
                                                <i data-lucide="pencil" style="width: 8px; height: 8px; color: #fff;"></i>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="font-bold">${studentName}</td>
                                    <td>${studentEmail}</td>
                                    <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                            <span>${studentPhone}</span>
                                            ${studentPhone !== 'N/A' ? `
                                                <a href="https://wa.me/${studentPhone.replace(/\D/g, '')}" target="_blank" style="color: #25D366; display: flex; align-items: center;" title="Chat on WhatsApp">
                                                    <i data-lucide="message-circle" style="width: 14px; height: 14px;"></i>
                                                </a>
                                            ` : ''}
                                        </div>
                                    </td>
                                    <td class="font-bold" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${p.title || ''}">${p.title || 'Untitled Project'}</td>
                                    <td>
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                            <span>₹${p.price || 0}</span>
                                            <button class="btn-icon-sm" style="border: none; background: transparent; cursor: pointer; color: var(--text-muted); width: 1.5rem; height: 1.5rem;" onclick="editProjectPrice('${p.id}', ${p.price || 0})">
                                                <i data-lucide="pencil" style="width: 12px; height: 12px;"></i>
                                            </button>
                                        </div>
                                    </td>
                                    <td><span class="status-badge completed">Completed</span></td>
                                    <td>
                                        <div class="action-group">
                                            <button class="btn-icon-sm text-error" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2"></i></button>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderRequests(container, searchQuery) {
    const filteredRequests = requests.filter(r => {
        // Exclude already promoted requests
        if (r.status && r.status.toLowerCase() === 'promoted') return false;
        
        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return (r.name && r.name.toLowerCase().includes(s)) ||
            (r.email && r.email.toLowerCase().includes(s)) ||
            (r.phone && r.phone.toLowerCase().includes(s)) ||
            (r.branch && r.branch.toLowerCase().includes(s)) ||
            (r.desc && r.desc.toLowerCase().includes(s));
    });

    container.innerHTML = `
        <div class="view-header"><h1>Student Requests</h1></div>
        
        <div class="card glass">
            <div class="card-header"><h2>Recent Requests</h2></div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead><tr><th>Name</th><th>Email</th><th>Contact Number</th><th>Dept</th><th>Project Name</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${filteredRequests.map(r => `
                            <tr>
                                <td class="font-bold">${r.name || 'Anonymous'}</td>
                                <td>${r.email || 'N/A'}</td>
                                <td>${r.phone || 'N/A'}</td>
                                <td>${r.branch || 'N/A'}</td>
                                <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${r.desc || ''}">${r.desc || 'N/A'}</td>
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
            title: request.desc || request.projectType || 'New Project',
            category: 'Student Request',
            price: parseInt(request.budget) || 0,
            status: 'Active',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            studentId: request.id,
            studentEmail: request.email,
            studentName: request.name,
            studentPhone: request.phone,
            image: 'logo.jpg'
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

window.editProjectPrice = function (id, currentPrice) {
    const newPrice = prompt("Enter new price (₹):", currentPrice);
    if (newPrice === null) return;
    const priceVal = parseInt(newPrice, 10);
    if (isNaN(priceVal)) {
        showNotification("Please enter a valid number", "error");
        return;
    }
    colProjects.doc(id).update({ price: priceVal })
        .then(() => showNotification("Price updated successfully!", "success"))
        .catch(err => {
            console.error("Error updating price:", err);
            showNotification("Error updating price", "error");
        });
};

window.editProjectImage = function (id) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png, image/jpeg, image/jpg';
    
    fileInput.onchange = function (event) {
        const file = event.target.files[0];
        if (!file) return;

        // Check if file is an image
        if (!file.type.match('image.*')) {
            showNotification("Please select an image file (PNG/JPG)", "error");
            return;
        }

        showNotification("Uploading and compressing image...", "success");

        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                // Resize image to keep document size under Firestore's 1MB limit
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 500;
                const MAX_HEIGHT = 500;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Convert to compressed jpeg data URL (quality 0.7)
                const base64Data = canvas.toDataURL('image/jpeg', 0.7);

                // Update Firestore project
                colProjects.doc(id).update({ image: base64Data })
                    .then(() => showNotification("Image uploaded and saved successfully!", "success"))
                    .catch(err => {
                        console.error("Upload Error:", err);
                        showNotification("Error saving image to database", "error");
                    });
            };
            img.onerror = function() {
                showNotification("Error reading image file", "error");
            };
            img.src = e.target.result;
        };
        reader.onerror = function() {
            showNotification("Error reading file", "error");
        };
        reader.readAsDataURL(file);
    };

    fileInput.click();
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
            // No Firebase user. Check if we have a locally stored admin session (e.g. from local fallback login)
            if (localStorage.getItem('user')) {
                // Keep the session active, do not force login overlay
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
                // No local session either, force login overlay
                state.user = null;
                localStorage.removeItem('user');
                document.getElementById('login-overlay').classList.add('active');
                document.getElementById('app').classList.add('hidden');
            }
        }
    });
};

function renderMessages(container, searchQuery) {
    const filteredMessages = messages.filter(m => {
        if (!searchQuery) return true;
        const s = searchQuery.toLowerCase();
        return (m.name && m.name.toLowerCase().includes(s)) ||
            (m.email && m.email.toLowerCase().includes(s)) ||
            (m.message && m.message.toLowerCase().includes(s));
    });

    const sortedMessages = [...filteredMessages].sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
        const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
        return dateB - dateA;
    });

    container.innerHTML = `
        <div class="view-header">
            <h1>Customer Messages</h1>
        </div>
        
        <div class="card glass">
            <div class="card-header">
                <h2>All Messages (${sortedMessages.length})</h2>
            </div>
            <div class="card-body" style="overflow-x: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Sender Info</th>
                            <th>Message</th>
                            <th>Date</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedMessages.length === 0 ? `
                            <tr>
                                <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">
                                    No customer messages found
                                </td>
                            </tr>
                        ` : sortedMessages.map(m => `
                            <tr>
                                <td style="vertical-align: top; min-width: 200px;">
                                    <div class="font-bold">${m.name || 'Anonymous'}</div>
                                    <div style="font-size: 0.8rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.25rem; margin-top: 0.25rem;">
                                        <i data-lucide="mail" style="width: 12px; height: 12px;"></i>
                                        <span>${m.email || 'N/A'}</span>
                                    </div>
                                </td>
                                <td style="vertical-align: top; max-width: 450px; white-space: pre-wrap; line-height: 1.4;">${m.message || 'No content'}</td>
                                <td style="vertical-align: top; white-space: nowrap; color: var(--text-muted); font-size: 0.85rem;">
                                    ${m.createdAt || 'N/A'}
                                </td>
                                <td style="vertical-align: top; text-align: right; width: 100px;">
                                    <div class="action-group" style="justify-content: flex-end;">
                                        <a href="mailto:${m.email || ''}?subject=Reply to your Creators.in message&body=Hi ${m.name || ''},%0D%0A%0D%0A" class="btn-icon-sm" title="Reply via Email" style="color: var(--primary); display: flex; align-items: center; justify-content: center;">
                                            <i data-lucide="reply"></i>
                                        </a>
                                        <button class="btn-icon-sm text-error" onclick="deleteMessage('${m.id}')" title="Delete Message">
                                            <i data-lucide="trash-2"></i>
                                        </button>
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

window.deleteMessage = function (id) {
    if (confirm("Are you sure you want to delete this message?")) {
        colMessages.doc(id).delete()
            .then(() => showNotification('Message deleted successfully', 'error'))
            .catch(err => {
                console.error("Delete Message Error:", err);
                showNotification(`Error: ${err.message || err}`, 'error');
            });
    }
};
