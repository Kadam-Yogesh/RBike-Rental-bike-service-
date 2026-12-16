if (!document.querySelector('script[src="auth-guard.js"]')) { const adminGuard = document.createElement('script'); adminGuard.src = 'auth-guard.js'; document.head.appendChild(adminGuard); }
const escapeAdminHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
document.addEventListener('DOMContentLoaded', () => {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user?.token) { window.location.replace('auth.html?role=admin&mode=login'); return; }

    loadStats();
    loadRides();
    loadJoinApprovals();
});

function showSection(section) {
    document.getElementById('sidebar-toggle').checked = false;
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.menu-item').forEach(b => b.classList.remove('active'));
    
    const targetSection = document.getElementById(`${section}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
        // Update menu active state
        document.querySelectorAll('.menu-item').forEach(btn => {
            if (btn.getAttribute('onclick') && btn.getAttribute('onclick').includes(section)) {
                btn.classList.add('active');
            }
        });
    }
    
    if (section === 'overview') loadStats();
    if (section === 'owners') loadOwnerApplications();
    if (section === 'bookings') loadBookings();
    if (section === 'pending-bikes') loadPendingBikes();
    if (section === 'bikes') loadInventory();
    if (section === 'users') loadUsers();
    if (section === 'rides') loadRides();
    if (section === 'join-approvals') loadJoinApprovals();
}

async function loadStats() {
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch('/api/admin/stats', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const stats = await res.json();
        
        // Update badges
        updateBadge('badge-pending', stats.pendingBookings || 0);
        updateBadge('badge-pending-bikes', stats.pendingBikes || 0);
        updateBadge('badge-pending-joins', stats.pendingJoins || 0);
        
        // Update dashboard stats if they exist
        if (document.getElementById('stat-users')) document.getElementById('stat-users').innerText = stats.users;
        if (document.getElementById('stat-bikes')) document.getElementById('stat-bikes').innerText = stats.bikes;
        if (document.getElementById('stat-pending-joins')) document.getElementById('stat-pending-joins').innerText = stats.pendingJoins;
        
        // Update Total Revenue with INR formatting
        if (document.getElementById('stat-revenue')) {
            const revenue = stats.revenue || 0;
            document.getElementById('stat-revenue').innerText = `₹${revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
    } catch (err) { console.error(err); }
}

function updateBadge(id, count) {
    const badge = document.getElementById(id);
    if (!badge) return;
    if (count > 0) {
        badge.innerText = count;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }
}

function showAdminState(id, message, error = false) {
    const element = document.getElementById(id);
    if (!element) return;
    element.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:${error ? '#b45309' : '#718278'};">${message}</td></tr>`;
}

function portalName(user) {
    if (user.role === 'admin') return 'Admin';
    return user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus) ? 'Bike Owner' : 'User';
}

// --- Booking Queue Management ---

async function loadBookings() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('bookings-list', 'Loading bookings...');
    try {
        const res = await fetch('/api/admin/bookings', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const bookings = await res.json();
        const list = document.getElementById('bookings-list');
        if (!list) return;

        if (!bookings || bookings.length === 0) {
            list.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:#94a3b8;">No bookings found.</td></tr>';
            return;
        }

        const buildAdminWaUrl = (rawPhone, msg) => {
            const digits = String(rawPhone || '').replace(/\D/g, '');
            if (!digits) return '';
            const normalized = digits.length === 10 ? `91${digits}` : digits;
            return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
        };

        window._adminBookingsById = {};
        bookings.forEach(b => { window._adminBookingsById[b._id] = b; });
        list.innerHTML = bookings.map(b => {
            const userPhone = b.userId?.phone || b.phoneNumber || '';
            const ownerPhone = b.bikeId?.owner?.phone || b.ownerSnapshot?.phone || '';
            const bikeTitle = b.bikeId?.title || b.bikeTitle || 'Bike';
            const userWaUrl = buildAdminWaUrl(userPhone, `Hi ${b.userId?.fullname || 'User'}, this is RBike Admin regarding your booking (${b._id}) for ${bikeTitle}.`);
            const ownerWaUrl = buildAdminWaUrl(ownerPhone, `Hi ${b.bikeId?.owner?.name || b.ownerSnapshot?.name || 'Bike Owner'}, this is RBike Admin regarding booking (${b._id}) for ${bikeTitle}.`);
            return `
            <tr>
                <td>
                    <div style="font-weight:600">${b.user ? b.user.fullname : 'Deleted User'}</div>
                    <div style="font-size:0.75rem; color:#94a3b8">${b.user ? b.user.phone : ''}</div>
                </td>
                <td>
                    <div style="font-weight:600">${b.bikeTitle || (b.bike ? b.bike.title : 'N/A')}</div>
                    <div style="font-size:0.75rem; color:#94a3b8">#${b.bikeNumber || (b.bike ? b.bike.bikeNumber : 'N/A')}</div>
                </td>
                <td>
                    <div style="font-weight:600">${b.duration} ${b.pricingType}(s)</div>
                    <div style="font-size:0.75rem; color:#10b981; font-weight:600">₹${b.totalPrice ? b.totalPrice.toLocaleString('en-IN') : '0'}</div>
                </td>
                <td>
                    <span class="status-pill status-${b.status}">${b.status}</span>
                </td>
                <td>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="btn-action" style="background:#fff; color:#2563eb; border:1px solid #cbd5e1;" onclick="openDocumentModal('${b._id}')">View Documents</button>
                        ${userWaUrl ? `<a class="btn-action" style="background:#16a34a; color:#fff; text-decoration:none;" href="${userWaUrl}" target="_blank" rel="noopener noreferrer">Contact User on WhatsApp</a>` : ''}
                        ${ownerWaUrl ? `<a class="btn-action" style="background:#0f766e; color:#fff; text-decoration:none;" href="${ownerWaUrl}" target="_blank" rel="noopener noreferrer">Contact Bike Owner on WhatsApp</a>` : ''}
                        ${b.status === 'pending' ? `
                            <button class="btn-action btn-approve" onclick="handleBookingAction('${b._id}', 'approve')">Approve</button>
                            <button class="btn-action btn-reject" onclick="handleBookingAction('${b._id}', 'reject')">Reject</button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
        }).join('');
    } catch (err) { console.error(err); showAdminState('bookings-list', 'Unable to load bookings. Please try again.', true); }
}

async function handleBookingAction(id, action) {
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/bookings/${id}/${action}`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const data = await res.json();
        if (res.ok) {
            alert(data.message || `Booking ${action}d successfully!`);
            loadBookings();
            loadStats();
        } else {
            alert(`❌ Error: ${data.message || 'Action failed'}`);
        }
    } catch (err) {
        console.error(err);
        alert('❌ Network error. Please check your connection.');
    }
}

// --- Bike Fleet Management ---

async function loadPendingBikes() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('pending-bikes-list', 'Loading bike submissions...');
    try {
        const res = await fetch('/api/admin/bikes', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const bikes = await res.json();
        const list = document.getElementById('pending-bikes-list');
        if (!list) return;

        const pendingBikes = bikes.filter(b => b.status === 'pending');

        if (pendingBikes.length === 0) {
            list.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:#94a3b8;">No pending bike submissions.</td></tr>';
            return;
        }

        list.innerHTML = `
            <thead>
                <tr>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Bike</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Owner</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Details</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Pricing</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Action</th>
                </tr>
            </thead>
            <tbody>
            ` + pendingBikes.map(bike => `
                <tr>
                    <td>
                        <div style="display:flex; align-items:center; gap:10px;">
                            ${bike.imageUrl ? `<img src="${bike.imageUrl}" alt="${bike.title}" style="width:48px; height:36px; object-fit:cover; border-radius:6px; border:1px solid #e2e8f0; flex-shrink:0;">` : ''}
                            <div>
                                <div style="font-weight:600">${bike.title}</div>
                                <div style="font-size:0.75rem; color:#94a3b8">${bike.category} (${bike.model})</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="font-weight:600">${bike.owner ? bike.owner.fullname : 'N/A'}</div>
                        <div style="font-size:0.75rem; color:#94a3b8">${bike.owner ? bike.owner.phone : ''}</div>
                    </td>
                    <td>
                        <div>#${bike.bikeNumber}</div>
                        <div style="font-size:0.75rem; color:#94a3b8">${bike.location}</div>
                    </td>
                    <td>
                        <div style="font-size:0.85rem;">Hr: ₹${bike.pricing.hourly} | Day: ₹${bike.pricing.daily}</div>
                        <div style="font-size:0.75rem; color:#94a3b8">Wk: ₹${bike.pricing.weekly} | Mo: ₹${bike.pricing.monthly}</div>
                    </td>
                    <td>
                        <div style="display:flex; gap:5px;">
                            <a class="btn-action" href="add-bike.html?edit=${bike._id}" style="text-decoration:none;">Edit</a>
                            <button class="btn-action btn-approve" onclick="handleBikeAction('${bike._id}', 'approve')">Approve</button>
                            <button class="btn-action btn-reject" onclick="handleBikeAction('${bike._id}', 'reject')">Reject</button>
                        </div>
                    </td>
                </tr>
            `).join('') + '</tbody>';
    } catch (err) { console.error(err); showAdminState('pending-bikes-list', 'Unable to load bike submissions. Please try again.', true); }
}

async function loadInventory() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('bikes-list', 'Loading inventory...');
    try {
        const res = await fetch('/api/admin/bikes', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const bikes = await res.json();
        const list = document.getElementById('bikes-list');
        if (!list) return;

        // Display all approved or rejected bikes
        const inventoryBikes = bikes.filter(b => b.status !== 'pending');

        if (inventoryBikes.length === 0) {
            list.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:#94a3b8;">No bikes in inventory.</td></tr>';
            return;
        }

        list.innerHTML = `
            <thead>
                <tr>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Bike</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Owner</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Details</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Status</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Action</th>
                </tr>
            </thead>
            <tbody>
            ` + inventoryBikes.map(bike => `
                <tr>
                    <td>
                        <div style="display:flex; align-items:center; gap:10px;">
                            ${bike.imageUrl ? `<img src="${bike.imageUrl}" alt="${bike.title}" style="width:48px; height:36px; object-fit:cover; border-radius:6px; border:1px solid #e2e8f0; flex-shrink:0;">` : ''}
                            <div>
                                <div style="font-weight:600">${bike.title}</div>
                                <div style="font-size:0.75rem; color:#94a3b8">${bike.category} (${bike.model})</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="font-weight:600">${bike.owner ? bike.owner.fullname : 'N/A'}</div>
                        <div style="font-size:0.75rem; color:#94a3b8">${bike.owner ? bike.owner.phone : ''}</div>
                    </td>
                    <td>
                        <div>#${bike.bikeNumber}</div>
                        <div style="font-size:0.75rem; color:#94a3b8">${bike.location}</div>
                    </td>
                    <td>
                        <span class="status-pill status-${bike.status}">${bike.status}</span>
                    </td>
                    <td>
                        <div style="display:flex; gap:5px;">
                            <a class="btn-action" href="add-bike.html?edit=${bike._id}" style="text-decoration:none;">Edit</a>
                            <button class="btn-action btn-delete" onclick="handleDeleteBike('${bike._id}')">Delete</button>
                        </div>
                    </td>
                </tr>
            `).join('') + '</tbody>';
    } catch (err) { console.error(err); showAdminState('bikes-list', 'Unable to load inventory. Please try again.', true); }
}

async function handleBikeAction(id, action) {
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/bikes/${id}/${action}`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const data = await res.json();
        if (res.ok) {
            alert(data.message || `Bike ${action}d successfully!`);
            loadPendingBikes();
            loadStats();
        } else {
            alert(`❌ Error: ${data.message || 'Action failed'}`);
        }
    } catch (err) {
        console.error(err);
        alert('❌ Network error. Please check your connection.');
    }
}

async function handleDeleteBike(id) {
    if (!confirm('Are you sure you want to delete this bike permanently from the fleet?')) return;
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/bikes/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const data = await res.json();
        if (res.ok) {
            alert(data.message || 'Bike deleted successfully!');
            loadInventory();
            loadStats();
        } else {
            alert(`❌ Error: ${data.message || 'Delete failed'}`);
        }
    } catch (err) {
        console.error(err);
        alert('❌ Network error. Please check your connection.');
    }
}

// --- User Management ---

async function loadUsers() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('users-list', 'Loading users...');
    try {
        const res = await fetch('/api/admin/users', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const users = await res.json();
        const list = document.getElementById('users-list');
        if (!list) return;

        if (users.length === 0) {
            list.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:2rem; color:#94a3b8;">No users found.</td></tr>';
            return;
        }

        list.innerHTML = `
            <thead>
                <tr>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Name</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Email & Phone</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Role</th>
                    <th style="text-align:left; padding: 1.2rem; background: rgba(255,255,255,0.05); color:#94a3b8; font-size:0.85rem; text-transform:uppercase;">Action</th>
                </tr>
            </thead>
            <tbody>
            ` + users.map(u => {
                const currentUser = JSON.parse(localStorage.getItem('user'));
                const isSelf = currentUser && currentUser._id === u._id;
                return `
                    <tr>
                        <td><div style="font-weight:600">${u.fullname}</div></td>
                        <td>
                            <div>${u.email}</div>
                            <div style="font-size:0.75rem; color:#94a3b8">${u.phone}</div>
                        </td>
                        <td>
                            <span class="status-pill" style="background: ${u.role === 'admin' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.1)'}; color: ${u.role === 'admin' ? '#ef4444' : '#3b82f6'};">
                                ${portalName(u)}
                            </span>
                        </td>
                        <td>
                            ${isSelf ? '<span style="font-size:0.85rem; color:#94a3b8;">Current Admin</span>' : `<button class="btn-action btn-delete" onclick="handleDeleteUser('${u._id}')">Delete</button>`}
                        </td>
                    </tr>
                `;
            }).join('') + '</tbody>';
    } catch (err) { console.error(err); showAdminState('users-list', 'Unable to load users. Please try again.', true); }
}

async function handleDeleteUser(id) {
    if (!confirm('Are you sure you want to delete this user permanently? This cannot be undone.')) return;
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/users/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const data = await res.json();
        if (res.ok) {
            alert(data.message || 'User deleted successfully!');
            loadUsers();
            loadStats();
        } else {
            alert(`❌ Error: ${data.message || 'Delete failed'}`);
        }
    } catch (err) {
        console.error(err);
        alert('❌ Network error. Please check your connection.');
    }
}

// --- Ride Sharing & Approvals ---

async function loadJoinApprovals() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('join-approvals-list', 'Loading join approvals...');
    try {
        const res = await fetch('/api/admin/requests/driver-approved', {
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const requests = await res.json();
        const list = document.getElementById('join-approvals-list');
        if (!list) return;
        
        if (!requests || requests.length === 0) {
            list.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:#94a3b8;">No requests waiting for final approval.</td></tr>';
            return;
        }

        list.innerHTML = requests.map(req => `
            <tr>
                <td>
                    <div style="font-weight:600">${req.passenger ? req.passenger.fullname : 'Unknown'}</div>
                    <div style="font-size:0.75rem; color:#94a3b8">${req.passenger ? req.passenger.phone : ''}</div>
                </td>
                <td>${req.driver ? req.driver.fullname : 'Unknown'}</td>
                <td>
                    <div style="font-weight:600">${req.ride ? req.ride.from : 'N/A'} &rarr; ${req.ride ? req.ride.to : 'N/A'}</div>
                    <div style="font-size:0.75rem; color:#94a3b8">${req.ride ? new Date(req.ride.date).toLocaleDateString() : ''}</div>
                </td>
                <td>${req.seatsRequested} Seat(s)</td>
                <td>
                    <div style="display:flex; gap:5px;">
                        <button class="btn-action btn-approve" onclick="handleAdminApproval('${req._id}', 'approve')">Final Approve</button>
                        <button class="btn-action btn-reject" onclick="handleAdminApproval('${req._id}', 'reject')">Reject</button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (err) { console.error(err); showAdminState('join-approvals-list', 'Unable to load join approvals. Please try again.', true); }
}

async function handleAdminApproval(id, action) {
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/requests/${id}/${action}`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        
        const data = await res.json();
        
        if (res.ok) {
            alert(data.message || `Request ${action}d successfully!`);
            loadJoinApprovals();
            loadStats();
        } else {
            alert(`❌ Error: ${data.message || 'Approval failed'}`);
        }
    } catch (err) { 
        console.error(err); 
        alert('❌ Network error. Please check your connection.');
    }
}

async function loadRides() {
    const user = JSON.parse(localStorage.getItem('user'));
    showAdminState('rides-list', 'Loading rides...');
    try {
        const res = await fetch('/api/admin/rides', { headers: { 'Authorization': `Bearer ${user.token}` } });
        const rides = await res.json();
        const list = document.getElementById('rides-list');
        if (!list) return;

        if (!rides.length) { showAdminState('rides-list', 'No shared rides found.'); return; }
        list.innerHTML = rides.map(r => `
            <tr>
                <td>${escapeAdminHTML(r.driver ? r.driver.fullname : 'N/A')}</td>
                <td>${r.bike ? `${r.bike.title} · ${r.bike.bikeNumber}` : 'Rental bike'}</td>
                <td>${escapeAdminHTML(r.from)} &rarr; ${escapeAdminHTML(r.to)}</td>
                <td>${new Date(r.date).toLocaleDateString()}</td>
                <td>${r.passengers ? r.passengers.length : 0} passengers</td>
                <td><span class="status-pill status-${r.adminStatus}">${r.adminStatus === 'pending' && !r.booking ? 'Needs review' : r.adminStatus}</span></td>
                <td>${!r.booking && r.adminStatus === 'pending' && /^[a-f\d]{24}$/i.test(r._id) ? `<button type="button" onclick="reviewOwnerRide('${r._id}', 'approve')">Approve</button> <button type="button" onclick="reviewOwnerRide('${r._id}', 'reject')">Reject</button>` : '—'}</td>
            </tr>
        `).join('');
    } catch (err) { console.error(err); showAdminState('rides-list', 'Unable to load rides. Please try again.', true); }
}

async function reviewOwnerRide(id, decision) {
    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/rides/${encodeURIComponent(id)}/${decision}`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const data = await res.json();
        if (!res.ok) { alert(data.message || 'Unable to review this ride offer.'); return; }
        alert(data.message || 'Ride offer reviewed.');
        loadRides();
    } catch (err) {
        console.error(err);
        alert('Unable to reach the server. Please retry.');
    }
}

function logout() { window.RBikeLogout ? window.RBikeLogout() : (localStorage.removeItem('user'), location.replace('index.html')); }

// --- Booking Document Verification Modal ---
let _activeDocBookingId = null;
const _docZoomState = { license: 1, aadhaar: 1 };
const _docBlobUrls = { license: null, aadhaar: null };

async function fetchProtectedDocUrl(bookingId, docType) {
    const user = JSON.parse(localStorage.getItem('user'));
    const res = await fetch(`/api/admin/bookings/${bookingId}/documents/${docType}`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
    });
    if (!res.ok) throw new Error('Unable to load document');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
}

function renderDocVerificationState(booking) {
    const dv = booking.documentVerification || {};
    const licStatus = dv.licenseStatus || 'pending';
    const aadStatus = dv.aadhaarStatus || 'pending';

    const setBadge = (id, status) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = status.charAt(0).toUpperCase() + status.slice(1);
        el.className = `status-pill status-${status === 'verified' ? 'approved' : status}`;
    };

    setBadge('doc-license-status', licStatus);
    setBadge('doc-aadhaar-status', aadStatus);

    const overall = (licStatus === 'verified' && aadStatus === 'verified')
        ? 'Verified'
        : (licStatus === 'rejected' || aadStatus === 'rejected')
            ? 'Rejected'
            : 'Pending';
    setBadge('doc-overall-status', overall.toLowerCase());

    const licReason = document.getElementById('doc-license-reason');
    const aadReason = document.getElementById('doc-aadhaar-reason');
    if (licReason) licReason.value = dv.licenseRejectionReason || '';
    if (aadReason) aadReason.value = dv.aadhaarRejectionReason || '';

    const approveBtn = document.getElementById('doc-modal-approve-btn');
    if (approveBtn) {
        const canApprove = booking.status === 'pending' && licStatus === 'verified' && aadStatus === 'verified';
        approveBtn.disabled = !canApprove;
        approveBtn.style.opacity = canApprove ? '1' : '0.5';
        approveBtn.title = canApprove ? 'Approve this booking' : 'Verify both Driving Licence and Aadhaar Card first';
    }
}

async function openDocumentModal(bookingId) {
    const booking = window._adminBookingsById?.[bookingId];
    if (!booking) return;
    _activeDocBookingId = bookingId;
    _docZoomState.license = 1;
    _docZoomState.aadhaar = 1;

    document.getElementById('doc-modal-user').textContent = booking.userId?.fullname || booking.userId?.email || 'User';
    document.getElementById('doc-modal-booking-id').textContent = booking._id;
    renderDocVerificationState(booking);

    const modal = document.getElementById('doc-verification-modal');
    modal.style.display = 'flex';

    for (const docType of ['license', 'aadhaar']) {
        const img = document.getElementById(`doc-${docType}-img`);
        img.style.transform = 'scale(1)';
        img.alt = 'Loading...';
        img.src = '';
        if (_docBlobUrls[docType]) {
            URL.revokeObjectURL(_docBlobUrls[docType]);
            _docBlobUrls[docType] = null;
        }
        try {
            const url = await fetchProtectedDocUrl(bookingId, docType);
            _docBlobUrls[docType] = url;
            img.src = url;
            img.alt = docType === 'license' ? 'Driving Licence' : 'Aadhaar Card';
        } catch {
            img.alt = 'Document image unavailable';
        }
    }
}

function closeDocumentModal() {
    document.getElementById('doc-verification-modal').style.display = 'none';
    _activeDocBookingId = null;
}

function zoomDocument(docType, delta) {
    _docZoomState[docType] = Math.min(3, Math.max(0.5, _docZoomState[docType] + delta));
    const img = document.getElementById(`doc-${docType}-img`);
    if (img) img.style.transform = `scale(${_docZoomState[docType]})`;
}

function enlargeDocument(docType) {
    const url = _docBlobUrls[docType];
    if (!url) return;
    const overlay = document.getElementById('doc-enlarge-overlay');
    document.getElementById('doc-enlarge-img').src = url;
    overlay.style.display = 'flex';
}

async function updateDocumentStatus(docType, status) {
    if (!_activeDocBookingId) return;
    const reasonInput = document.getElementById(`doc-${docType}-reason`);
    const reason = reasonInput ? reasonInput.value.trim() : '';
    if (status === 'rejected' && !reason) {
        alert('Please enter a rejection reason before rejecting this document.');
        reasonInput?.focus();
        return;
    }

    const user = JSON.parse(localStorage.getItem('user'));
    try {
        const res = await fetch(`/api/admin/bookings/${_activeDocBookingId}/documents`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${user.token}`
            },
            body: JSON.stringify({ documentType: docType, status, reason })
        });
        const data = await res.json();
        if (!res.ok) {
            alert(data.message || 'Failed to update document status.');
            return;
        }
        if (window._adminBookingsById[_activeDocBookingId]) {
            window._adminBookingsById[_activeDocBookingId].documentVerification = data.documentVerification;
            renderDocVerificationState(window._adminBookingsById[_activeDocBookingId]);
        }
    } catch (err) {
        console.error(err);
        alert('Network error updating document status.');
    }
}

async function approveFromDocumentModal() {
    if (!_activeDocBookingId) return;
    await handleBookingAction(_activeDocBookingId, 'approve');
    closeDocumentModal();
}
