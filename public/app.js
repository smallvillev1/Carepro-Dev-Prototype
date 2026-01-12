console.log("CarePro app loaded");

// Health Check
fetch('/api/health')
    .then(response => response.json())
    .then(data => console.log('System Status:', data));

/**
 * Client-Side Router
 * Handles navigation by swapping templates into #app-view
 */
const routes = {
    '/': { templateId: 'view-home', init: loadServices },
    '/caregiver/landing': { templateId: 'view-caregiver-landing' },
    '/caregiver/dashboard': { templateId: 'view-caregiver-dashboard', init: loadDashboard, protected: true },
    '/caregiver/create-gig': { templateId: 'view-create-gig', protected: true },
    '/client/bookings': { templateId: 'view-client-bookings', init: loadClientBookings, protected: true },
    '/client/dashboard': { templateId: 'view-client-dashboard', init: loadClientDashboard, protected: true },
    '/client/manage-orders': { templateId: 'view-manage-orders', init: loadManageOrders, protected: true },
    '/client/requests': { templateId: 'view-client-requests', init: loadClientRequests, protected: true },
    '/client/post-request': { templateId: 'view-post-request', protected: true },
    '/client/saved': { templateId: 'view-saved-caregivers', init: loadSavedCaregivers, protected: true },
    '/service': { templateId: 'view-service-category', init: loadServiceCategory },
    '/how-it-works': { templateId: 'view-how-it-works' },
    '/trust': { templateId: 'view-trust' },
    '/faq': { templateId: 'view-faq' },
    '/login': { templateId: 'view-login' },
    '/signup': { templateId: 'view-signup' },
    '/caregiver': { templateId: 'view-caregiver-detail', init: loadCaregiverDetail },
    '/messages': { templateId: 'view-inbox', init: loadInbox, protected: true },
    '/chat': { templateId: 'view-chat', init: loadChat, protected: true }
};

function router() {
    let hash = window.location.hash.slice(1) || '/';

    // Handle Query Params (e.g. /service?id=1)
    let query = {};
    if (hash.includes('?')) {
        const parts = hash.split('?');
        hash = parts[0];
        const params = new URLSearchParams(parts[1]);
        for (const [key, value] of params.entries()) {
            query[key] = value;
        }
    }

    const route = routes[hash] || routes['/'];

    // Protected Route Check
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (route.protected && !user) {
        console.warn('Access denied. Redirecting to login.');
        window.location.hash = '#/login';
        return;
    }

    const appView = document.getElementById('app-view');
    const template = document.getElementById(route.templateId);

    if (template) {
        appView.innerHTML = template.innerHTML;
        // Re-attach listeners or run init scripts, passing query params
        if (route.init) route.init(query);
        updateHeader();
    }
}

window.addEventListener('hashchange', router);
window.addEventListener('load', router);

// --- Messaging Functions ---

async function loadInbox() {
    const container = document.getElementById('inbox-container');
    if (!container) return;

    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/messages?userId=${user.email}`);
        const messages = await response.json();

        container.innerHTML = '';

        if (messages.length === 0) {
            container.innerHTML = '<p>No messages yet.</p>';
            return;
        }

        // Group by conversation (other participant)
        const conversations = {};
        messages.forEach(m => {
            const other = m.senderId === user.email ? m.receiverId : m.senderId;
            if (!conversations[other]) {
                conversations[other] = m; // Last message
            }
        });

        // Fetch caregivers to match names
        const cgResponse = await fetch('/api/caregivers');
        const caregivers = await cgResponse.json();
        const caregiverMap = {};
        caregivers.forEach(c => caregiverMap[c.email] = c.name);

        Object.keys(conversations).forEach(participant => {
            const lastMsg = conversations[participant];
            const displayName = caregiverMap[participant] || participant;
            const card = document.createElement('div');
            card.className = 'job-card';
            card.style.cursor = 'pointer';
            card.onclick = () => window.location.hash = `#/chat?userId=${participant}`;
            card.innerHTML = `
                <h3>${displayName}</h3>
                <p style="color:#666; font-size:0.9rem;">${lastMsg.text}</p>
                <small>${new Date(lastMsg.timestamp).toLocaleTimeString()}</small>
            `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="error">Failed to load inbox.</p>';
    }
}

async function loadChat(params) {
    const receiverId = params.userId;
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user || !receiverId) return;

    // Try to get display name
    let displayName = receiverId;
    try {
        const cgResponse = await fetch('/api/caregivers');
        const caregivers = await cgResponse.json();
        const caregiver = caregivers.find(c => c.email === receiverId);
        if (caregiver) displayName = caregiver.name;
    } catch (e) { console.error(e); }

    document.getElementById('chat-with-name').textContent = `Chat with ${displayName}`;
    document.getElementById('chat-receiver-id').value = receiverId;

    try {
        const response = await fetch(`/api/messages?userId=${user.email}`);
        let messages = await response.json();

        // Filter for this specific conversation
        messages = messages.filter(m =>
            (m.senderId === user.email && m.receiverId === receiverId) ||
            (m.senderId === receiverId && m.receiverId === user.email)
        );

        const chatBox = document.getElementById('chat-messages');
        chatBox.innerHTML = '';

        messages.forEach(m => {
            const isMe = m.senderId === user.email;
            const bubble = document.createElement('div');
            bubble.style.cssText = `
                max-width: 80%;
                margin-bottom: 0.5rem;
                padding: 0.5rem 1rem;
                border-radius: 12px;
                clear: both;
                ${isMe ? 'float:right; background:var(--primary-blue); color:white;' : 'float:left; background:#f0f0f0; color:#333;'}
            `;
            bubble.textContent = m.text;
            chatBox.appendChild(bubble);
        });

        chatBox.scrollTop = chatBox.scrollHeight;
    } catch (err) {
        console.error(err);
    }
}

async function handleSendMessage(event) {
    event.preventDefault();
    const user = JSON.parse(localStorage.getItem('currentUser'));
    const receiverId = document.getElementById('chat-receiver-id').value;
    const text = document.getElementById('chat-input').value;

    if (!user || !text) return;

    try {
        const response = await fetch('/api/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ senderId: user.email, receiverId, text })
        });

        if (response.ok) {
            document.getElementById('chat-input').value = '';
            loadChat({ userId: receiverId });
        }
    } catch (err) {
        console.error(err);
    }
}

window.handleSendMessage = handleSendMessage;

// --- Auth Functions ---

function submitLogin(event) {
    event.preventDefault();
    const id = document.getElementById('login-id').value;
    const pass = document.getElementById('login-password').value;

    if (!pass) {
        alert("Please enter your password");
        return;
    }

    // Mock Login - assume all demo accounts use 'caregiver' for these emails
    const caregivers = ['amina@carepro.com', 'grace@carepro.com', 'chioma@carepro.com', 'samuel@carepro.com', 'fatima@carepro.com'];
    const role = caregivers.includes(id) ? 'caregiver' : 'client';

    const user = { email: id, role, name: id.split('@')[0] };
    localStorage.setItem('currentUser', JSON.stringify(user));

    alert(`Logged in as ${user.name}`);

    if (role === 'caregiver') {
        window.location.hash = '#/caregiver/dashboard';
    } else {
        window.location.hash = '#/';
    }
}

function submitUserSignup(event) {
    event.preventDefault();
    const email = document.getElementById('signup-user-email').value;
    const name = document.getElementById('signup-user-name').value;
    const pass = document.getElementById('signup-user-password').value;

    if (!email || !name || !pass) return;

    // All new accounts are Clients by default
    const user = { email, name, role: 'client' };
    localStorage.setItem('currentUser', JSON.stringify(user));

    alert(`Welcome, ${name}! Your account has been created.`);
    window.location.hash = '#/';
}

function googleSignin() {
    // Mock Google Sign-in
    const user = { email: 'google.user@example.com', name: 'Google User', role: 'client' };
    localStorage.setItem('currentUser', JSON.stringify(user));

    alert("Signed in with Google!");
    window.location.hash = '#/';
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.hash = '#/';
    updateHeader();
}

function updateHeader() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    const nav = document.getElementById('header-nav');
    if (!nav) return;

    let html = '';

    if (user) {
        // Add search bar for logged-in users

        if (user.role === 'client') {
            html += `<a href="#/caregiver/landing">Become a Caregiver</a>`;
            html += `<a href="#/client/bookings">Orders</a>`;
        } else if (user.role === 'caregiver') {
            html += `<a href="#/caregiver/dashboard">Dashboard</a>`;
        }

        // Messages icon
        html += `<a href="#/messages" class="nav-icon-link" title="Messages">
            <span class="nav-icon">💬</span>
        </a>`;

        // Notifications bell icon with badge
        html += `<a href="#" class="nav-icon-link notification-bell" id="notification-bell" onclick="toggleNotifications(event)" title="Notifications">
            <span class="nav-icon">🔔</span>
            <span class="notification-badge" id="notification-badge" style="display:none;">0</span>
        </a>`;

        html += `<a href="#" onclick="logout(); return false;">Logout</a>`;
    } else {
        html += `<a href="#/how-it-works">How it Works</a>`;
        html += `<a href="#/caregiver/landing">Become a Caregiver</a>`;
        html += `<a href="#/login">Sign In</a>`;
        html += `<a href="#/signup" class="nav-join-btn">Join</a>`;
    }

    nav.innerHTML = html;

    // Load notification count if user is logged in
    if (user) {
        loadNotificationCount();
    }

    // Update logo navigation
    updateLogoNavigation();
}

// Update logo click behavior based on user role
function updateLogoNavigation() {
    const logo = document.querySelector('.logo');
    if (!logo) return;

    const user = JSON.parse(localStorage.getItem('currentUser'));

    logo.onclick = (e) => {
        e.preventDefault();
        if (!user) {
            window.location.hash = '#/';
        } else if (user.role === 'client') {
            window.location.hash = '#/client/dashboard';
        } else if (user.role === 'caregiver') {
            window.location.hash = '#/caregiver/dashboard';
        }
    };
}

// Ensure global access
window.submitLogin = submitLogin;
window.submitUserSignup = submitUserSignup;
window.googleSignin = googleSignin;
window.logout = logout;

// Notification Functions
async function loadNotificationCount() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/notifications?userId=${user.email}`);
        const notifications = await response.json();
        const unreadCount = notifications.filter(n => !n.read).length;

        const badge = document.getElementById('notification-badge');
        if (badge) {
            if (unreadCount > 0) {
                badge.textContent = unreadCount;
                badge.style.display = 'block';
            } else {
                badge.style.display = 'none';
            }
        }
    } catch (err) {
        console.error('Error loading notification count:', err);
    }
}

function toggleNotifications(event) {
    event.preventDefault();
    const dropdown = document.getElementById('notification-dropdown');

    if (dropdown.classList.contains('hidden')) {
        loadNotifications();
        dropdown.classList.remove('hidden');
    } else {
        dropdown.classList.add('hidden');
    }
}

async function loadNotifications() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/notifications?userId=${user.email}`);
        const notifications = await response.json();

        const list = document.getElementById('notification-list');
        if (!list) return;

        if (notifications.length === 0) {
            list.innerHTML = '<p class="no-notifications">No notifications yet</p>';
            return;
        }

        list.innerHTML = notifications.map(n => `
            <div class="notification-item ${n.read ? 'read' : 'unread'}" onclick="markNotificationAsRead(${n.id})">
                <div class="notification-icon">${n.type === 'booking' ? '📅' : '💬'}</div>
                <div class="notification-content">
                    <h5>${n.title}</h5>
                    <p>${n.message}</p>
                    <span class="notification-time">${formatNotificationTime(n.timestamp)}</span>
                </div>
                ${!n.read ? '<span class="unread-dot"></span>' : ''}
            </div>
        `).join('');
    } catch (err) {
        console.error('Error loading notifications:', err);
    }
}

async function markNotificationAsRead(notificationId) {
    try {
        await fetch(`/api/notifications/${notificationId}/read`, {
            method: 'PATCH'
        });
        loadNotifications();
        loadNotificationCount();
    } catch (err) {
        console.error('Error marking notification as read:', err);
    }
}

async function markAllAsRead() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        await fetch('/api/notifications/mark-all-read', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.email })
        });
        loadNotifications();
        loadNotificationCount();
    } catch (err) {
        console.error('Error marking all as read:', err);
    }
}

function formatNotificationTime(timestamp) {
    const now = new Date();
    const notifTime = new Date(timestamp);
    const diffMs = now - notifTime;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return notifTime.toLocaleDateString();
}

// Close notification dropdown when clicking outside
document.addEventListener('click', (event) => {
    const dropdown = document.getElementById('notification-dropdown');
    const bell = document.getElementById('notification-bell');

    if (dropdown && bell && !dropdown.contains(event.target) && !bell.contains(event.target)) {
        dropdown.classList.add('hidden');
    }
});

// Export notification functions globally
window.toggleNotifications = toggleNotifications;
window.markNotificationAsRead = markNotificationAsRead;
window.markAllAsRead = markAllAsRead;

// --- Core Functions ---

async function loadDashboard() {
    // Load Jobs (Requests) AND My Gigs
    await loadJobs();
    await loadMyGigs();
}

async function loadClientDashboard() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    // Set greeting
    const firstName = user.name.split(' ')[0];
    const clientNameEl = document.getElementById('client-name');
    if (clientNameEl) clientNameEl.textContent = firstName;

    // Load metrics
    try {
        const response = await fetch(`/api/client/metrics?userId=${user.email}`);
        const metrics = await response.json();

        document.getElementById('metric-orders').textContent = metrics.activeOrders;
        document.getElementById('metric-messages').textContent = metrics.unreadMessages;
        document.getElementById('metric-requests').textContent = metrics.totalRequests || 0;
        document.getElementById('metric-saved').textContent = metrics.savedCaregivers;
    } catch (err) {
        console.error('Error loading metrics:', err);
    }

    // Load caregivers
    try {
        const response = await fetch('/api/caregivers');
        const caregivers = await response.json();

        // Fetch favorites to check status
        let favorites = [];
        try {
            const favResponse = await fetch(`/api/favorites?userId=${user.email}`);
            favorites = await favResponse.json();
        } catch (e) { }

        const container = document.getElementById('dashboard-caregivers');
        if (container) {
            container.innerHTML = caregivers.slice(0, 6).map(caregiver => {
                const isSaved = user && favorites.some(f => f.caregiverId === caregiver.id);
                const heartFill = isSaved ? '#ff4d4d' : 'rgba(0,0,0,0.5)';
                const heartStroke = isSaved ? 'none' : 'white';

                // Determine online status (random for demo, would be real data in production)
                const isOnline = Math.random() > 0.5;
                const onlineStatusClass = isOnline ? 'online' : 'offline';
                const onlineStatusText = isOnline ? 'Online' : 'Offline';

                return `
                <div class="fiverr-caregiver-card" onclick="window.location.hash='#/caregiver?id=${caregiver.id}'">
                    <div class="card-cover">
                        <img src="${caregiver.coverImage}" alt="${caregiver.role}">
                        <div class="heart-icon" onclick="toggleSaveCaregiver(event, ${caregiver.id})" data-id="${caregiver.id}" title="Save to list">
                            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M14.446 1.105c-1.859-1.393-4.305-.729-5.746.992l-.7 1.05-.7-1.05c-1.441-1.721-3.887-2.385-5.746.992-2.181 1.636-1.921 4.757-.1 6.945L8 14.5l6.546-6.45c1.821-2.188 2.081-5.309-.1-6.945z" fill="${heartFill}" stroke="${heartStroke}" stroke-width="1"></path></svg>
                        </div>
                    </div>
                    <div class="card-content">
                        <div class="caregiver-info">
                            <div class="avatar-wrapper">
                                <img src="${caregiver.imageUrl}" alt="${caregiver.name}" class="caregiver-avatar">
                                <span class="availability-indicator ${onlineStatusClass}" title="${onlineStatusText}"></span>
                            </div>
                            <div class="caregiver-details">
                                <span class="caregiver-name">${caregiver.name}</span>
                                ${caregiver.level === 2 ?
                        '<span class="verified-badge-new verified-green">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>' :
                        '<span class="verified-badge-new verified-blue">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>'}
                            </div>
                        </div>
                        <h3 class="card-title">${caregiver.role}</h3>
                        <div class="card-location">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="opacity: 0.6;">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                            </svg>
                            <span class="location-text">Lagos, Nigeria</span>
                        </div>
                        <div class="card-rating">
                            <span class="star">★</span>
                            <span class="score">${caregiver.rating}</span>
                            <span class="count">(${Math.floor(Math.random() * 100) + 10})</span>
                        </div>
                        <div class="card-footer" style="justify-content: flex-end;">
                            <div class="price-info">
                                <span class="starting-text">STARTING AT</span>
                                <span class="price-value">₦${caregiver.hourlyRate.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>
            `}).join('');
        }
    } catch (err) {
        console.error('Error loading caregivers:', err);
    }

    // Load service categories
    try {
        const response = await fetch('/api/services');
        const services = await response.json();

        const container = document.getElementById('dashboard-categories');
        if (container) {
            container.innerHTML = services.map(service => `
                <div class="service-card-fiverr" onclick="window.location.hash='#/service?id=${service.id}'">
                    <div class="service-card-img" style="display:flex; align-items:center; justify-content:center; font-size:3rem; background:var(--primary-blue); color:white;">
                        ${service.icon}
                    </div>
                    <div class="service-card-body">
                        <h3>${service.name}</h3>
                        <p>${service.description}</p>
                        <div style="margin-top:0.5rem; font-weight:bold; color:#222;">Starting at ₦${service.basePrice.toLocaleString()}</div>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        console.error('Error loading services:', err);
    }
}

async function loadServices() {
    const container = document.getElementById('services-container');
    if (!container) return; // Guard

    try {
        const response = await fetch('/api/services');
        if (!response.ok) throw new Error('Failed to fetch services');
        const services = await response.json();

        container.innerHTML = '';
        services.forEach(service => {
            const card = document.createElement('div');
            card.className = 'service-card-fiverr';
            card.innerHTML = `
                <div class="service-card-img" style="display:flex; align-items:center; justify-content:center; font-size:3rem; background:var(--primary-blue); color:white;">
                    ${service.icon}
                </div>
                <div class="service-card-body">
                    <h3>${service.name}</h3>
                    <p>${service.description}</p>
                    <div style="margin-top:0.5rem; font-weight:bold; color:#222;">Starting at ₦${service.basePrice.toLocaleString()}</div>
                </div>
            `;
            card.onclick = () => window.location.hash = `#/service?id=${service.id}`;
            container.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading services:', err);
        container.innerHTML = '<p class="error">Unable to load services at this time.</p>';
    }
}

// --- Search Logic ---

function handleQuickSearch(event) {
    if (event.key === 'Enter') {
        const type = event.target.id.startsWith('nav') ? 'nav' : 'hero';
        executeSearch(type);
    }
}

async function executeSearch(source) {
    const inputId = source === 'nav' ? 'nav-search-input' : 'hero-search-input';
    const query = document.getElementById(inputId).value.trim().toLowerCase();

    if (!query) return;

    // Direct search for service names first
    try {
        const response = await fetch('/api/services');
        const services = await response.json();
        const found = services.find(s => s.name.toLowerCase().includes(query));

        if (found) {
            window.location.hash = `#/service?id=${found.id}`;
        } else {
            alert(`No exact service found for "${query}". Try searching for specific caregivers.`);
        }
    } catch (err) {
        console.error(err);
    }
}

// --- Scroll Effects ---

function handleNavbarScroll() {
    const navSearch = document.getElementById('nav-search-container');
    const header = document.querySelector('header');
    if (!navSearch || !header) return;

    const hero = document.querySelector('.hero-fiverr');
    if (hero) {
        const heroHeight = hero.offsetHeight;
        if (window.scrollY > heroHeight - 80) {
            navSearch.classList.remove('hidden');
            header.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
        } else {
            navSearch.classList.add('hidden');
            header.style.boxShadow = '0 1px 0 rgba(0, 0, 0, 0.05)';
        }
    } else {
        navSearch.classList.remove('hidden');
        header.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
    }
}

// --- Mobile Menu Logic ---

function toggleMobileMenu() {
    const nav = document.getElementById('header-nav');
    if (nav) {
        nav.classList.toggle('active');
        const btn = document.getElementById('nav-toggle');
        if (btn) {
            btn.textContent = nav.classList.contains('active') ? '✕' : '☰';
        }
    }
}

// Close menu when clicking outside or on a link
document.addEventListener('click', (e) => {
    const nav = document.getElementById('header-nav');
    const btn = document.getElementById('nav-toggle');
    if (nav && nav.classList.contains('active')) {
        if (!nav.contains(e.target) && !btn.contains(e.target)) {
            toggleMobileMenu();
        } else if (e.target.tagName === 'A') {
            toggleMobileMenu();
        }
    }
});

window.addEventListener('scroll', handleNavbarScroll);
window.handleQuickSearch = handleQuickSearch;
window.executeSearch = executeSearch;
window.toggleMobileMenu = toggleMobileMenu;

// Fetch and display caregivers for a specific service
async function loadServiceCategory(params) {
    const container = document.getElementById('caregivers-container');
    if (!container) return;

    const serviceId = params.id;
    if (!serviceId) {
        container.innerHTML = '<p class="error">Service not specified.</p>';
        return;
    }

    try {
        const sResponse = await fetch('/api/services');
        const services = await sResponse.json();
        const service = services.find(s => s.id == serviceId);

        const titleEl = document.getElementById('service-category-title');
        const descEl = document.getElementById('service-category-description');
        const iconEl = document.getElementById('service-icon');

        const container = document.getElementById('caregivers-container'); // Correct container
        if (container) container.innerHTML = ''; // Clear previous

        // Breadcrumbs
        // Breadcrumbs Logic
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const rootCrumb = user ?
            `<span style="cursor:pointer; color:var(--primary-blue);" onclick="window.location.hash='#/client/dashboard'">Dashboard</span>` :
            `<span style="cursor:pointer; color:var(--primary-blue);" onclick="window.location.hash='#/'">Home</span>`;

        const breadcrumbs = `
            <div class="breadcrumbs" style="padding: 0.5rem 0; margin-bottom:1rem; font-size: 0.9rem; color: #666;">
                ${rootCrumb} &gt; 
                <span>${service.name}</span>
            </div>
        `;
        // Inject breadcrumbs into a suitable place. 
        // Ideally we should prepend to 'view-service-category' container, not 'caregivers-container' which is just for cards.
        // Let's check view-service-category structure. It has header content.
        // We can prepend to the main container.
        const headerContainer = document.querySelector('#view-service-category .container');
        // No, we are inside loadServiceCategory, HTML is already in DOM.
        // Let's prepend to the section.container containing title etc.
        const mainContainer = document.querySelector('#app-view .container');
        if (mainContainer && !mainContainer.querySelector('.breadcrumbs')) {
            mainContainer.insertAdjacentHTML('afterbegin', breadcrumbs);
        }
        if (titleEl) titleEl.textContent = 'Service';

        const response = await fetch(`/api/caregivers?serviceId=${serviceId}`);
        if (!response.ok) throw new Error('Failed to fetch caregivers');

        const caregivers = await response.json();

        // Fetch favorites
        let favorites = [];
        if (user) {
            try {
                const favResponse = await fetch(`/api/favorites?userId=${user.email}`);
                favorites = await favResponse.json();
            } catch (e) { }
        }

        container.innerHTML = '';

        if (caregivers.length === 0) {
            container.innerHTML = '<p class="loading">No caregivers found for this service.</p>';
            return;
        }

        caregivers.forEach(caregiver => {
            const card = document.createElement('div');
            card.className = 'fiverr-caregiver-card';
            card.onclick = () => window.location.hash = `#/caregiver?id=${caregiver.id}`;

            // Badge Logic
            let badgeHtml = '';
            if (caregiver.level === 2) {
                badgeHtml = `<span class="verified-badge-new verified-green">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>`;
            } else if (caregiver.level === 1) {
                badgeHtml = `<span class="verified-badge-new verified-blue">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>`;
            }

            const isSaved = user && favorites.some(f => f.id === caregiver.id);
            const heartFill = isSaved ? '#ff4d4d' : 'rgba(0,0,0,0.5)';
            const heartStroke = isSaved ? 'none' : 'white';

            // Determine online status (random for demo, would be real data in production)
            const isOnline = Math.random() > 0.5;
            const onlineStatusClass = isOnline ? 'online' : 'offline';
            const onlineStatusText = isOnline ? 'Online' : 'Offline';

            card.innerHTML = `
                <div class="card-cover">
                    <img src="${caregiver.coverImage}" alt="Service Cover">
                    <div class="heart-icon" onclick="toggleSaveCaregiver(event, ${caregiver.id})" data-id="${caregiver.id}" title="Save to list">
                        <svg width="16" height="16" viewBox="0 0 16 16"><path d="M14.446 1.105c-1.859-1.393-4.305-.729-5.746.992l-.7 1.05-.7-1.05c-1.441-1.721-3.887-2.385-5.746.992-2.181 1.636-1.921 4.757-.1 6.945L8 14.5l6.546-6.45c1.821-2.188 2.081-5.309-.1-6.945z" fill="${heartFill}" stroke="${heartStroke}" stroke-width="1"></path></svg>
                    </div>
                </div>
                <div class="card-content">
                    <div class="caregiver-info">
                        <div class="avatar-wrapper">
                            <img src="${caregiver.imageUrl}" alt="${caregiver.name}" class="caregiver-avatar">
                            <span class="availability-indicator ${onlineStatusClass}" title="${onlineStatusText}"></span>
                        </div>
                        <div class="caregiver-details">
                            <span class="caregiver-name">${caregiver.name}</span>
                            ${badgeHtml}
                        </div>
                    </div>
                    <h3 class="card-title">${caregiver.role}</h3>
                    <div class="card-location">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="opacity: 0.6;">
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                        </svg>
                        <span class="location-text">Lagos, Nigeria</span>
                    </div>
                    <div class="card-rating">
                        <span class="star">★</span>
                        <span class="score">${caregiver.rating}</span>
                        <span class="count">(1k+)</span>
                    </div>
                    <div class="card-footer" style="justify-content: flex-end;">
                        <div class="price-info">
                            <span class="starting-text">STARTING AT</span>
                            <span class="price-value">₦${caregiver.hourlyRate.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading caregivers:', err);
        container.innerHTML = '<p class="error">Unable to load caregivers at this time.</p>';
    }
}


// Fetch and display a single caregiver's details
async function loadCaregiverDetail(params) {
    const caregiverId = params.id;
    if (!caregiverId) {
        document.getElementById('app-view').innerHTML = '<p class="error">Caregiver not specified.</p>';
        return;
    }

    try {
        const response = await fetch(`/api/caregivers`);
        const caregivers = await response.json();
        const caregiver = caregivers.find(c => c.id == caregiverId);

        if (!caregiver) {
            document.getElementById('app-view').innerHTML = '<p class="error">Caregiver not found.</p>';
            return;
        }

        // Get service name for breadcrumb
        const sResponse = await fetch('/api/services');
        const services = await sResponse.json();
        const service = services.find(s => caregiver.services.includes(s.id));

        // Populate breadcrumbs
        const categoryBread = document.getElementById('detail-category-breadcrumb');
        const categoryLink = document.getElementById('detail-category-link');
        const nameBread = document.getElementById('detail-name-breadcrumb');
        if (categoryBread) categoryBread.textContent = service ? service.name : 'Service';
        if (categoryLink) categoryLink.href = service ? `#/service?id=${service.id}` : '#/';
        if (nameBread) nameBread.textContent = caregiver.name;

        // Populate titles & description
        const detailTitle = document.getElementById('detail-title');
        const detailDescription = document.getElementById('detail-description');
        if (detailTitle) detailTitle.textContent = caregiver.role;
        if (detailDescription) detailDescription.textContent = `Hello, I'm ${caregiver.name}. I provide professional and compassionate care as a ${caregiver.role}. With years of experience and a commitment to excellence, I ensure ${caregiver.role} services are delivered with the highest standards of safety and comfort for your loved ones.`;

        // Populate images
        const detailAvatar = document.getElementById('detail-avatar');
        const detailAvatarLarge = document.getElementById('detail-avatar-large');
        const detailCover = document.getElementById('detail-cover');
        if (detailAvatar) detailAvatar.src = caregiver.imageUrl;
        if (detailAvatarLarge) detailAvatarLarge.src = caregiver.imageUrl;
        if (detailCover) detailCover.src = caregiver.coverImage;

        // Populate name & rating with Badge logic
        const detailName = document.getElementById('detail-name');
        const detailNameLarge = document.getElementById('detail-name-large');
        const detailRole = document.getElementById('detail-role');
        const detailRating = document.getElementById('detail-rating');
        const caregiverBadge = document.querySelector('.caregiver-badge'); // Select the badge wrapper

        if (detailName) detailName.textContent = caregiver.name;
        if (detailNameLarge) detailNameLarge.textContent = caregiver.name;
        if (detailRole) detailRole.textContent = caregiver.role;
        if (detailRating) detailRating.textContent = caregiver.rating;

        // Update detail page badge (Consistent with profile cards)
        const badgePlaceholder = document.getElementById('detail-badge-placeholder');
        if (badgePlaceholder) {
            const badgeColorClass = caregiver.level === 2 ? 'verified-green' : 'verified-blue';
            badgePlaceholder.innerHTML = `<span class="verified-badge-new ${badgeColorClass}">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>`;
        }

        // Populate sidebar price
        const detailPrice = document.getElementById('detail-price');
        const detailPriceBtn = document.getElementById('detail-price-btn');
        if (detailPrice) detailPrice.textContent = `₦${caregiver.hourlyRate.toLocaleString()}`;
        if (detailPriceBtn) detailPriceBtn.textContent = caregiver.hourlyRate.toLocaleString();

        // Optional/Mobile elements
        const startPriceEl = document.getElementById('caregiver-detail-start-price');
        if (startPriceEl) startPriceEl.textContent = `₦${caregiver.hourlyRate.toLocaleString()}`;

        const ctaEl = document.getElementById('caregiver-detail-cta');
        if (ctaEl) ctaEl.onclick = () => window.location.hash = `#/caregiver/book?id=${caregiver.id}`;

        if (caregiver.gallery && caregiver.gallery.length > 0) {
            const galleryEl = document.getElementById('caregiver-gallery');
            if (galleryEl) {
                galleryEl.innerHTML = caregiver.gallery.map(img => `<img src="${img}" alt="Work sample">`).join('');
            }
        }

        // Package Tab Switching
        const packageTabs = document.querySelectorAll('.package-tab');
        packageTabs.forEach(tab => {
            tab.onclick = () => {
                packageTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                // Optional: update content or price based on tab if needed in a real app
            };
        });

        // Button Listeners
        const hireBtn = document.getElementById('hire-btn-large');
        const floatingContactBtn = document.getElementById('floating-contact-btn');
        const floatingContactText = document.getElementById('floating-contact-text');

        // Extract First Name for CTA
        const firstName = caregiver.name.split(' ')[0];

        if (hireBtn) {
            hireBtn.onclick = () => openBookingModal(caregiver.id, caregiver.name);
        }
        if (floatingContactBtn) {
            if (floatingContactText) {
                floatingContactText.textContent = `Contact ${firstName}`;
            }
            floatingContactBtn.onclick = () => openFloatingMessageModal(caregiver);
        }

        // Mock Reviews
        const reviewsContainer = document.getElementById('detail-reviews');
        if (reviewsContainer) {
            const mockReviews = [
                { user: 'Sola A.', avatar: 'SA', rating: 5, date: '2 weeks ago', text: 'Highly professional and punctual. Amina was fantastic with my grandmother. Highly recommended!' },
                { user: 'Bisi T.', avatar: 'BT', rating: 4, date: '1 month ago', text: 'Great experience, very communicative and caring. Would hire again.' },
                { user: 'John D.', avatar: 'JD', rating: 5, date: '3 months ago', text: 'Excellent service. Very knowledgeable and compassionate.' }
            ];

            reviewsContainer.innerHTML = mockReviews.map(review => `
                <div class="review-item">
                    <div class="review-user">
                        <div class="review-avatar">${review.avatar}</div>
                        <div class="review-user-info">
                            <span class="review-user-name">${review.user}</span>
                            <span class="review-date">${review.date}</span>
                        </div>
                    </div>
                    <div class="review-rating">
                        ${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}
                    </div>
                    <p class="review-text">${review.text}</p>
                </div>
            `).join('');
        }

    } catch (err) {
        console.error('Error loading caregiver details:', err);
    }

    // Initialize floating modal event listeners
    initFloatingModalListeners();
}

// Booking Modal Logic
function openBookingModal(caregiverId, caregiverName) {
    const modal = document.getElementById('booking-modal');
    document.getElementById('modal-caregiver-name').textContent = caregiverName;
    document.getElementById('booking-caregiver-id').value = caregiverId;

    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    document.getElementById('booking-date').valueAsDate = tomorrow;

    modal.classList.remove('hidden');
}

function closeBookingModal() {
    document.getElementById('booking-modal').classList.add('hidden');
}

// Close modal if clicking outside content
window.onclick = function (event) {
    const modal = document.getElementById('booking-modal');
    if (event.target === modal) {
        closeBookingModal();
    }
}

async function submitBooking(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn.textContent;
    submitBtn.textContent = "Processing...";
    submitBtn.disabled = true;

    const bookingData = {
        caregiverId: document.getElementById('booking-caregiver-id').value,
        customerName: document.getElementById('booking-name').value,
        date: document.getElementById('booking-date').value,
        bookingTime: document.getElementById('booking-time').value,
        notes: document.getElementById('booking-notes').value
    };

    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingData)
        });

        if (!response.ok) throw new Error('Booking failed');

        const result = await response.json();
        console.log('Booking success:', result);

        alert(`Booking Confirmed! Reference ID: ${result.id}`);
        closeBookingModal();
        document.getElementById('booking-form').reset();

        // Optional: Return to home
        hideCaregivers();

    } catch (err) {
        console.error('Error submitting booking:', err);
        alert('Failed to submit booking. Please try again.');
    } finally {
        submitBtn.textContent = originalBtnText;
        submitBtn.disabled = false;
    }
}

// Floating Message Modal Logic
let currentModalCaregiver = null;

function openFloatingMessageModal(caregiver) {
    currentModalCaregiver = caregiver;
    const modal = document.getElementById('floating-message-modal');
    const modalName = document.getElementById('modal-caregiver-name');
    const modalAvatar = document.getElementById('modal-caregiver-avatar');
    const messagesContainer = document.getElementById('floating-modal-messages');

    if (modalName) modalName.textContent = caregiver.name;
    if (modalAvatar) modalAvatar.src = caregiver.imageUrl;

    // Load existing conversation
    loadFloatingMessages(caregiver.email);

    if (modal) {
        modal.classList.remove('hidden');
        // Focus on input
        setTimeout(() => {
            const input = document.getElementById('floating-message-input');
            if (input) input.focus();
        }, 300);
    }
}

function closeFloatingMessageModal() {
    const modal = document.getElementById('floating-message-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
    currentModalCaregiver = null;
}

async function loadFloatingMessages(caregiverEmail) {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) {
        document.getElementById('floating-modal-messages').innerHTML = '<p style="text-align:center; color:#999; padding:2rem;">Please log in to send messages.</p>';
        return;
    }

    try {
        const response = await fetch(`/api/messages?userId=${user.email}`);
        let messages = await response.json();

        // Filter for this specific conversation
        messages = messages.filter(m =>
            (m.senderId === user.email && m.receiverId === caregiverEmail) ||
            (m.senderId === caregiverEmail && m.receiverId === user.email)
        );

        const messagesContainer = document.getElementById('floating-modal-messages');
        messagesContainer.innerHTML = '';

        if (messages.length === 0) {
            messagesContainer.innerHTML = '<p style="text-align:center; color:#999; padding:2rem;">No messages yet. Start the conversation!</p>';
            return;
        }

        messages.forEach(m => {
            const isMe = m.senderId === user.email;
            const bubble = document.createElement('div');
            bubble.className = isMe ? 'floating-message-bubble sent' : 'floating-message-bubble received';
            bubble.textContent = m.text;
            messagesContainer.appendChild(bubble);
        });

        // Scroll to bottom
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    } catch (err) {
        console.error('Error loading messages:', err);
        document.getElementById('floating-modal-messages').innerHTML = '<p style="text-align:center; color:#999; padding:2rem;">Failed to load messages.</p>';
    }
}

async function sendFloatingMessage() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    const input = document.getElementById('floating-message-input');
    const text = input.value.trim();

    if (!user) {
        alert('Please log in to send messages.');
        return;
    }

    if (!text || !currentModalCaregiver) return;

    try {
        const response = await fetch('/api/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                senderId: user.email,
                receiverId: currentModalCaregiver.email,
                text: text
            })
        });

        if (response.ok) {
            input.value = '';
            // Reload messages to show the new one
            loadFloatingMessages(currentModalCaregiver.email);
        }
    } catch (err) {
        console.error('Error sending message:', err);
        alert('Failed to send message. Please try again.');
    }
}

// Event listeners for floating modal - Initialize after template loads
function initFloatingModalListeners() {
    const closeBtn = document.getElementById('close-floating-modal');
    const sendBtn = document.getElementById('floating-send-btn');
    const input = document.getElementById('floating-message-input');

    if (closeBtn) {
        closeBtn.onclick = closeFloatingMessageModal;
    }

    if (sendBtn) {
        sendBtn.onclick = sendFloatingMessage;
    }

    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendFloatingMessage();
            }
        });
    }
}

// Export functions globally
window.openFloatingMessageModal = openFloatingMessageModal;
window.closeFloatingMessageModal = closeFloatingMessageModal;
window.sendFloatingMessage = sendFloatingMessage;

// Initial Load handled by router

// Ensure global access for onclick
window.showSignup = showSignup;
window.closeSignupModal = closeSignupModal;
window.submitSignup = submitSignup;

/* --- DEPRECATED: Old View Toggles (Removed) --- */
// Logic moved to Router
/* --- Caregiver Journey Logic --- */

function showSignup() {
    document.getElementById('signup-modal').classList.remove('hidden');
}

function closeSignupModal() {
    document.getElementById('signup-modal').classList.add('hidden');
}

async function submitSignup(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Registering...";

    const signupData = {
        name: document.getElementById('signup-name').value,
        email: document.getElementById('signup-email').value,
        role: document.getElementById('signup-role').value
    };

    try {
        const response = await fetch('/api/caregivers/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(signupData)
        });

        if (!response.ok) throw new Error('Signup failed');

        const caregiver = await response.json();
        alert(`Welcome, ${caregiver.name}! Your account is created.`);

        closeSignupModal();
        window.location.hash = '#/caregiver/dashboard';

    } catch (err) {
        console.error(err);
        alert('Registration failed.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Register Now";
    }
}

// Ensure global access
window.submitGig = submitGig;

async function loadMyGigs() {
    // Ideally we append this to the dashboard
    const container = document.getElementById('jobs-container'); // Re-using container for now
    if (!container) return;

    try {
        // Mock Caregiver ID 101 for now
        const response = await fetch('/api/caregiver/gigs?caregiverId=101');
        const gigs = await response.json();

        if (gigs.length > 0) {
            const heading = document.createElement('h3');
            heading.textContent = "My Active Gigs";
            heading.style.marginTop = "2rem";
            container.appendChild(heading);

            gigs.forEach(gig => {
                const card = document.createElement('div');
                card.className = 'job-card';
                card.style.borderLeft = "4px solid var(--primary-green)";
                card.innerHTML = `
                    <h3>${gig.title}</h3>
                    <p><strong>Price:</strong> ₦${gig.price}/${gig.unit}</p>
                    <p>${gig.description}</p>
                    <span class="status">Published</span>
                `;
                container.appendChild(card);
            });
        }
    } catch (err) {
        console.error("Failed to load gigs", err);
    }
}

async function submitGig(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button');
    btn.textContent = "Publishing...";
    btn.disabled = true;

    const gigData = {
        caregiverId: 101, // Mock
        title: document.getElementById('gig-title').value,
        serviceId: document.getElementById('gig-service').value,
        price: document.getElementById('gig-price').value,
        description: document.getElementById('gig-description').value,
        unit: 'hr'
    };

    try {
        const res = await fetch('/api/gigs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gigData)
        });

        if (res.ok) {
            alert('Gig Published Successfully!');
            window.location.hash = '#/caregiver/dashboard';
        } else {
            throw new Error('Failed');
        }
    } catch (err) {
        alert('Error creating gig');
        console.error(err);
    } finally {
        btn.textContent = "Publish Gig";
        btn.disabled = false;
    }
}

async function loadJobs() {
    const container = document.getElementById('jobs-container');
    if (!container) return; // Guard
    container.innerHTML = '<h3>Job Requests</h3>'; // Reset with header
    try {
        const response = await fetch('/api/caregiver/jobs');
        const jobs = await response.json();

        if (jobs.length === 0) {
            container.innerHTML = '<p>No jobs available yet. Check back later!</p>';
            return;
        }

        container.innerHTML = '';
        jobs.forEach(job => {
            const card = document.createElement('div');
            card.className = 'job-card';
            card.innerHTML = `
        <span class="status">${job.status}</span>
        <h3>${job.customerName}</h3>
        <p><strong>Date:</strong> ${job.date} @ ${job.bookingTime}</p>
        <p><strong>Notes:</strong> ${job.notes || 'None'}</p>
        <div style="display:flex; gap:0.5rem; margin-top:1rem;">
          <button class="book-btn" onclick="alert('Accepted!')" style="background:#00A86B; flex:1;">Accept Job</button>
          <button class="outline-btn" onclick="window.location.hash = '#/chat?userId=demo@carepro.com'" style="flex:1; padding:0.5rem;">Message Client</button>
        </div>
      `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="error">Failed to load jobs.</p>';
    }
}

// Simple health check verification on load
fetch('/api/health')
    .then(response => response.json())
    .then(data => console.log('System Status:', data))
    .catch(err => {
        console.error('Could not connect to backend:', err);
    });

/* --- Client Bookings & Reviews Logic --- */

function showClientBookings() {
    document.getElementById('client-hero').classList.add('hidden');
    document.getElementById('services-section').classList.add('hidden');
    document.getElementById('client-bookings').classList.remove('hidden');

    loadClientBookings();
}

function hideClientBookings() {
    document.getElementById('client-bookings').classList.add('hidden');
    document.getElementById('client-hero').classList.remove('hidden');
    document.getElementById('services-section').classList.remove('hidden');
}

async function loadClientBookings() {
    const container = document.getElementById('client-bookings-container');
    try {
        const response = await fetch('/api/client/bookings');
        const bookings = await response.json();

        if (bookings.length === 0) {
            container.innerHTML = '<p>No active bookings found.</p>';
            return;
        }

        container.innerHTML = '';
        bookings.forEach(booking => {
            const card = document.createElement('div');
            card.className = 'booking-card'; // Reusing job card style
            card.innerHTML = `
        <span class="status" style="float:right; background:#e3f2fd; color:#0d47a1; padding:2px 8px; border-radius:12px;">${booking.status}</span>
        <h3>Caregiver ID: ${booking.caregiverId}</h3>
        <p><strong>Date:</strong> ${booking.date}</p>
        <button class="book-btn" onclick="openReviewModal(${booking.caregiverId})" style="margin-top:1rem;">Complete & Review</button>
      `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="error">Failed to load bookings.</p>';
    }
}

function openReviewModal(caregiverId) {
    const modal = document.getElementById('review-modal');
    document.getElementById('review-caregiver-id').value = caregiverId;
    modal.classList.remove('hidden');
}

function closeReviewModal() {
    document.getElementById('review-modal').classList.add('hidden');
}

async function submitReview(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    const reviewData = {
        caregiverId: document.getElementById('review-caregiver-id').value,
        rating: document.querySelector('input[name="rating"]:checked')?.value,
        comment: document.getElementById('review-comment').value,
        customerName: "Anonymous Client" // Mock
    };

    if (!reviewData.rating) {
        alert("Please select a star rating.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Review";
        return;
    }

    try {
        const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reviewData)
        });

        if (!response.ok) throw new Error('Review failed');

        const result = await response.json();
        alert(`Thank you! Review submitted. New Caregiver Rating: ${result.newRating}`);

        closeReviewModal();
        // Optional: Refresh bookings or return home

    } catch (err) {
        console.error(err);
        alert('Failed to submit review.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Review";
    }
}

// --- Post Request Functions ---

async function submitPostRequest(event) {
    event.preventDefault();
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    const title = document.getElementById('req-title').value;
    const category = document.getElementById('req-category').value;
    const budget = document.getElementById('req-budget').value;
    const description = document.getElementById('req-description').value;

    try {
        const response = await fetch('/api/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: user.email,
                title,
                category,
                budget,
                description
            })
        });

        if (response.ok) {
            alert('Request posted successfully! Caregivers will now be able to see it.');
            window.location.hash = '#/client/dashboard';
        } else {
            alert('Failed to post request.');
        }
    } catch (err) {
        console.error(err);
        alert('An error occurred.');
    }
}

async function loadClientRequests() {
    const container = document.getElementById('client-requests-list');
    if (!container) return;

    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/requests?userId=${user.email}`);
        const requests = await response.json();

        if (requests.length === 0) {
            container.innerHTML = '<p>No requests found. Post a request to get started.</p>';
            return;
        }

        container.innerHTML = requests.map(req => `
            <div class="job-card" style="border:1px solid #eee; padding:1.5rem; margin-bottom:1rem; border-radius:8px; background:white;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        <h3>${req.title}</h3>
                        <p style="color:#666; margin:0.5rem 0;">${req.description}</p>
                        <div style="font-size:0.9rem; color:#888;">
                            <span style="background:#f0f0f0; padding:2px 8px; border-radius:4px;">${req.category}</span>
                             • Budget: ₦${req.budget.toLocaleString()} • Status: ${req.status}
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <span style="font-size:0.8rem; color:#999;">${new Date(req.createdAt).toLocaleDateString()}</span>
                    </div>
                </div>
            </div>
        `).join('');

    } catch (err) {
        console.error('Error loading requests:', err);
        container.innerHTML = '<p class="error">Failed to load requests.</p>';
    }
}

// Manage Orders Functions
let currentOrderFilter = 'all';

async function loadManageOrders() {
    const container = document.getElementById('manage-orders-list');
    if (!container) return;

    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/bookings?userId=${user.email}`);
        const allBookings = await response.json();
        const myOrders = allBookings.filter(b => b.customerEmail === user.email);

        // Initial render
        renderOrders(myOrders, currentOrderFilter);

        // Store for filtering
        window.myOrdersCache = myOrders;

    } catch (err) {
        console.error('Error loading orders:', err);
        container.innerHTML = '<p class="error">Failed to load orders.</p>';
    }
}

function renderOrders(orders, filter) {
    const container = document.getElementById('manage-orders-list');
    let filtered = orders;

    if (filter !== 'all') {
        filtered = orders.filter(o => o.status.toLowerCase() === filter);
    }

    if (filtered.length === 0) {
        container.innerHTML = `<p>No ${filter} orders found.</p>`;
        return;
    }

    container.innerHTML = filtered.map(order => `
        <div class="job-card" style="border:1px solid #eee; padding:1.5rem; margin-bottom:1rem; border-radius:8px; background:white;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                     <h3>Order #${order.id}</h3>
                     <p style="color:#666; margin:0.5rem 0;">Caregiver: ${order.caregiverName}</p>
                     <div style="font-size:0.9rem; color:#888;">
                        Date: ${order.date} • Time: ${order.time}
                     </div>
                     <div style="margin-top:0.5rem; font-weight:bold; color:var(--primary-blue);">
                        Total: ₦${order.price}
                     </div>
                </div>
                <div style="text-align:right;">
                     <span class="status-badge status-${order.status.toLowerCase()}" style="display:inline-block; padding:0.3rem 0.8rem; border-radius:20px; font-size:0.8rem; background:#f0f0f0; margin-bottom:0.5rem;">${order.status}</span>
                     <div>
                        ${getActionsForStatus(order)}
                     </div>
                </div>
            </div>
        </div>
    `).join('');
}

function getActionsForStatus(order) {
    if (order.status === 'Pending') {
        return `<button class="cta-btn small-btn" style="background:#ff4d4d; border:none;" onclick="updateOrderStatus(${order.id}, 'Cancelled')">Cancel</button>`;
    } else if (order.status === 'Confirmed') {
        return `<button class="cta-btn small-btn" onclick="updateOrderStatus(${order.id}, 'Completed')">Complete</button>`;
    }
    return '';
}

async function updateOrderStatus(id, status) {
    if (!confirm(`Are you sure you want to mark this order as ${status}?`)) return;

    // Simulate update
    alert(`Order #${id} marked as ${status}`);
    // Ideally we would update server here. For prototype, we update local cache and rerender if possible 
    // or just reload page to fetch again (though fetch mocks are static). 
    // Let's just reload the list view
    loadManageOrders();
}

function filterOrders(filter, btn) {
    currentOrderFilter = filter;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if (window.myOrdersCache) {
        renderOrders(window.myOrdersCache, currentOrderFilter);
    } else {
        loadManageOrders();
    }
}

window.loadManageOrders = loadManageOrders;
window.filterOrders = filterOrders;
window.updateOrderStatus = updateOrderStatus;

// --- Favorites / Saved Caregivers Functions ---

async function toggleSaveCaregiver(event, caregiverId) {
    if (event) event.stopPropagation();

    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) {
        alert('Please login to save caregivers.');
        return;
    }

    try {
        const response = await fetch('/api/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.email, caregiverId })
        });
        const result = await response.json();

        // Update UI Icon
        const iconPaths = document.querySelectorAll(`.heart-icon[data-id="${caregiverId}"] svg path`);
        iconPaths.forEach(path => {
            if (result.saved) {
                path.setAttribute('fill', '#ff4d4d');
                path.setAttribute('stroke', 'none');
            } else {
                path.setAttribute('fill', 'rgba(0,0,0,0.5)');
                path.setAttribute('stroke', 'white');
            }
        });

        // If on saved page and removed, reload list
        if (window.location.hash === '#/client/saved' && !result.saved) {
            loadSavedCaregivers();
        }

        // Update Dashboard Metric if present
        const savedMetric = document.getElementById('metric-saved');

        if (savedMetric) {
            // Re-fetch metrics or just increment/decrement?
            // Safer to re-fetch or use returned count if API supported it.
            // For now, let's fetch metrics again to be accurate.

            // 'user' is already defined and validated at the start of this function
            fetch(`/api/client/metrics?userId=${user.email}`)
                .then(r => r.json())
                .then(data => {
                    if (savedMetric) {
                        savedMetric.textContent = data.savedCaregivers;
                    }
                })
                .catch(err => console.error('Error fetching metrics', err));
        }

    } catch (err) {
        console.error('Error toggling favorite:', err);
    }
}

async function loadSavedCaregivers() {
    const container = document.getElementById('saved-caregivers-container');
    if (!container) return;

    // Navigation - Add Back Button if not present
    // We can inject it before the container or ensure it's in the template.
    // The previous edit to index.html didn't add it to 'view-saved-caregivers', let's do it via JS or template?
    // Template is better, but I missed it in index.html for saved view.
    // Let's prepend it here if missing.
    if (!document.getElementById('back-to-dashboard-saved')) {
        const backBtn = document.createElement('button');
        backBtn.id = 'back-to-dashboard-saved';
        backBtn.className = 'cta-btn secondary';
        backBtn.innerHTML = '&larr; Back to Dashboard';
        backBtn.style.fontSize = '0.9rem';
        backBtn.style.marginBottom = '1rem';
        backBtn.onclick = () => window.location.hash = '#/client/dashboard';
        container.parentNode.insertBefore(backBtn, container.previousElementSibling); // Insert before title or container
    }

    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    try {
        const response = await fetch(`/api/favorites?userId=${user.email}`);
        const caregivers = await response.json();

        container.innerHTML = '';

        if (caregivers.length === 0) {
            container.innerHTML = '<p>No saved caregivers yet.</p>';
            return;
        }

        caregivers.forEach(caregiver => {
            const card = document.createElement('div');
            card.className = 'fiverr-caregiver-card';
            card.onclick = () => window.location.hash = `#/caregiver?id=${caregiver.id}`;

            let badgeHtml = '';
            if (caregiver.level === 2) {
                badgeHtml = `<span class="verified-badge-new verified-green">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>`;
            } else if (caregiver.level === 1) {
                badgeHtml = `<span class="verified-badge-new verified-blue">Verified <svg class="verified-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></span>`;
            }

            card.innerHTML = `
                <div class="card-cover">
                    <img src="${caregiver.coverImage}" alt="${caregiver.role}">
                    <div class="heart-icon" onclick="toggleSaveCaregiver(event, ${caregiver.id})" data-id="${caregiver.id}" title="Remove from list">
                         <svg width="16" height="16" viewBox="0 0 16 16"><path d="M14.446 1.105c-1.859-1.393-4.305-.729-5.746.992l-.7 1.05-.7-1.05c-1.441-1.721-3.887-2.385-5.746.992-2.181 1.636-1.921 4.757-.1 6.945L8 14.5l6.546-6.45c1.821-2.188 2.081-5.309-.1-6.945z" fill="#ff4d4d"></path></svg>
                    </div>
                </div>
                <div class="card-content">
                    <div class="caregiver-info">
                        <img src="${caregiver.imageUrl}" alt="${caregiver.name}" class="caregiver-avatar">
                        <div class="caregiver-details">
                            <span class="caregiver-name">${caregiver.name}</span>
                            ${badgeHtml}
                        </div>
                    </div>
                    <h3 class="card-title">${caregiver.role}</h3>
                    <div class="card-rating">
                        <span class="star">★</span>
                        <span class="score">${caregiver.rating}</span>
                        <span class="count">(100+)</span>
                    </div>
                    <div class="card-footer" style="justify-content: flex-end;">
                        <div class="price-info">
                            <span class="starting-text">STARTING AT</span>
                            <span class="price-value">₦${caregiver.hourlyRate.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading saved caregivers:', err);
    }
}

window.submitPostRequest = submitPostRequest;
window.toggleSaveCaregiver = toggleSaveCaregiver;

// --- Router & Init ---
window.addEventListener('load', router);
window.addEventListener('hashchange', router);
