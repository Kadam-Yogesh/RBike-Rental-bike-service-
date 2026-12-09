// ride-sharing.js
if (!document.querySelector('script[src="auth-guard.js"]')) { const rideGuard = document.createElement('script'); rideGuard.src = 'auth-guard.js'; document.head.appendChild(rideGuard); }

document.addEventListener('DOMContentLoaded', () => {
    initApp();
    
    // Global Listeners
    document.getElementById('searchRideForm').addEventListener('submit', handleSearch);
    document.getElementById('offerRideForm').addEventListener('submit', handleOfferRide);
    document.getElementById('confirmJoinBtn').addEventListener('click', handleJoinConfirm);
});

async function initApp() {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;
    const offerDate = document.getElementById('offerDate');
    if (offerDate) {
        const today = new Date();
        offerDate.min = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
    }
    document.querySelectorAll('[data-rider-action]').forEach(button => {
        button.hidden = !canPublishRide(user);
    });
    document.getElementById('offerBikeGroup').hidden = !isApprovedBikeOwner(user);
    document.getElementById('offerBike').required = isApprovedBikeOwner(user);
    if (isApprovedBikeOwner(user)) await loadOwnerBikes();
    
    if (user) {
        const loginButton = document.getElementById('loginBtn') || document.getElementById('login-btn');
        const logoutButton = document.getElementById('logoutBtn');
        if (loginButton) loginButton.hidden = true;
        if (logoutButton) logoutButton.hidden = false;
    }

    // Default Load
    fetchRides();
    if (new URLSearchParams(location.search).get('tab') === 'offer' && canPublishRide(user)) switchTab('offer');
}

function canPublishRide(user) {
    return isApprovedBikeOwner(user) || Boolean(user && user.role !== 'admin' && user.role !== 'owner' && user.accountType !== 'owner' && !['pending', 'approved'].includes(user.ownerStatus));
}

function isApprovedBikeOwner(user) {
    return Boolean(user && user.role !== 'admin' && (user.accountType === 'owner' || user.ownerStatus === 'approved') && user.ownerStatus === 'approved');
}

async function loadOwnerBikes() {
    const select = document.getElementById('offerBike');
    const submit = document.querySelector('#offerRideForm button[type="submit"]');
    select.replaceChildren(new Option('Loading approved bikes…', ''));
    submit.disabled = true;
    try {
        const response = await fetch('/api/account/owner', { headers: getHeaders() });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Could not load your bikes.');
        const bikes = Array.isArray(data.bikes) ? data.bikes.filter(bike => bike.status === 'approved') : [];
        select.replaceChildren(new Option(bikes.length ? 'Choose a bike' : 'No approved bikes available', ''));
        bikes.forEach(bike => select.add(new Option(`${bike.title} · ${bike.bikeNumber}`, bike._id)));
        submit.disabled = bikes.length === 0;
    } catch (error) {
        select.replaceChildren(new Option('Could not load bikes', ''));
        showToast(error.message || 'Could not load your bikes.', 'error');
    }
}

function switchTab(tabId) {
    // UI Update
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.tab-btn[onclick="switchTab('${tabId}')"]`)?.classList.add('active');

    document.querySelectorAll('.rs-section').forEach(s => s.classList.remove('active'));
    document.getElementById(`${tabId}-section`).classList.add('active');

    // Data Load
    if (tabId === 'passenger') fetchPassengerDashboard();
    if (tabId === 'driver') fetchDriverDashboard();
    if (tabId === 'find') fetchRides();
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    setTimeout(() => { toast.className = toast.className.replace('show', ''); }, 3000);
}

// --- API Helpers ---

const API_URL = '/api/rides';
const escapeRideHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const getHeaders = () => {
    let user = null;
    try { user = JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { localStorage.removeItem('user'); }
    return {
        'Content-Type': 'application/json',
        'Authorization': user ? `Bearer ${user.token}` : ''
    };
};

// --- Passenger Logic ---

async function fetchRides(query = '') {
    const list = document.getElementById('ridesList');
    list.innerHTML = '<p>Loading rides...</p>';

    try {
        const res = await fetch(`${API_URL}${query}`, { headers: getHeaders() });
        const data = await res.json();
        
        if (data.success) {
            if (data.rides.length === 0) {
                list.innerHTML = '<p style="grid-column: 1/-1; text-align: center;">No rides found.</p>';
                return;
            }
            list.innerHTML = data.rides.map(r => createRideCard(r)).join('');
            list.querySelectorAll('[data-ride-id]').forEach(button => {
                const ride = data.rides.find(item => String(item._id) === button.dataset.rideId);
                if (ride) button.addEventListener('click', () => openJoinModal(ride._id, ride.from, ride.to, ride.date, ride.time, ride.seatsAvailable));
            });
        }
    } catch (err) {
        showToast('Error loading rides', 'error');
    }
}

function createRideCard(r) {
    return '<div class="glass-card">' +
        '<div style="display:flex; justify-content:space-between; margin-bottom:1rem;">' +
            '<span style="font-size:0.8rem; color:var(--rs-primary); font-weight:700;">' + (Number(r.seatsAvailable) || 0) + ' SEATS LEFT</span>' +
            '<span style="font-size:0.8rem; color:var(--rs-text-muted);">' + new Date(r.date).toLocaleDateString() + '</span>' +
        '</div>' +
        '<h3 style="margin:0;">' + escapeRideHtml(r.from) + ' &rarr; ' + escapeRideHtml(r.to) + '</h3>' +
        '<p style="color:var(--rs-text-muted); font-size:0.9rem; margin:10px 0;"><i class="fas fa-clock"></i> ' + escapeRideHtml(r.time) + ' | <i class="fas fa-motorcycle"></i> ' + escapeRideHtml(r.bikeDetails?.model || 'Bike') + '</p>' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:1.5rem;">' +
            '<div><p style="margin:0; font-size:0.8rem; color:var(--rs-text-muted);">Driver</p><p style="margin:0; font-weight:600;">' + escapeRideHtml(r.driver?.fullname || 'RBikes user') + '</p></div>' +
            '<div style="text-align:right;"><p style="margin:0; font-size:1.2rem; font-weight:700; color:var(--rs-primary);">₹' + (Number(r.pricePerSeat) || 0) + '</p><p style="margin:0; font-size:0.7rem; color:var(--rs-text-muted);">per seat</p></div>' +
        '</div>' +
        '<button class="btn-premium" type="button" style="margin-top:1.5rem;" data-ride-id="' + escapeRideHtml(r._id) + '">Request to Join</button>' +
    '</div>';
}

async function fetchPassengerDashboard() {
    const list = document.getElementById('passengerRequestsList');
    try {
        const res = await fetch(`${API_URL}/my-requests`, { headers: getHeaders() });
        const data = await res.json();
        
        if (data.success) {
            if (data.requests.length === 0) {
                list.innerHTML = '<p>You haven\'t made any join requests yet.</p>';
                return;
            }
            list.innerHTML = data.requests.map(req => `
                <div class="glass-card">
                    <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                        <span class="status-badge status-${escapeRideHtml(req.status)}">${escapeRideHtml(req.status)}</span>
                        <span style="font-size:0.8rem; color:var(--rs-text-muted);">${new Date(req.createdAt).toLocaleDateString()}</span>
                    </div>
                    <h4>${escapeRideHtml(req.ride.from)} &rarr; ${escapeRideHtml(req.ride.to)}</h4>
                    <p style="font-size:0.85rem; color:var(--rs-text-muted);"><i class="fas fa-user"></i> Driver: ${escapeRideHtml(req.ride.driver.fullname)}</p>
                    <p style="font-size:0.85rem; color:var(--rs-text-muted);"><i class="fas fa-chair"></i> Seats Requested: ${req.seatsRequested}</p>
                    ${req.totalPrice !== undefined ? `<p>Total contribution: ₹${req.totalPrice.toFixed(2)}${req.discountAmount > 0 ? ` · Membership savings ₹${req.discountAmount.toFixed(2)} (${req.discountPercent}%)` : ''}</p>` : ''}
                    <div style="border-top: 1px solid var(--rs-border); margin-top:15px; padding-top:10px;">
                        ${req.status === 'approved' ? `
                            <p style="font-size:0.85rem;"><i class="fas fa-phone"></i> ${escapeRideHtml(req.ride.driver.phone)}</p>
                            <a href="https://wa.me/${escapeRideHtml(req.ride.driver.phone)}?text=Hi, my join request for the ride from ${escapeRideHtml(req.ride.from)} to ${escapeRideHtml(req.ride.to)} was approved!" target="_blank" class="btn-whatsapp">
                                <i class="fab fa-whatsapp"></i> Chat with Driver
                            </a>
                        ` : '<p style="font-size:0.8rem; font-style:italic;">Contact details hidden until approval</p>'}
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        showToast('Error loading dashboard', 'error');
    }
}

// --- Driver Logic ---

async function fetchDriverDashboard() {
    try {
        // 1. Fetch Stats
        const resEarnings = await fetch(`${API_URL}/earnings`, { headers: getHeaders() });
        const earnData = await resEarnings.json();
        if (earnData.success) {
            document.getElementById('driver-total-earnings').innerText = `₹${earnData.summary.totalEarnings}`;
            document.getElementById('driver-total-passengers').innerText = earnData.summary.totalPassengers;
            document.getElementById('driver-active-rides').innerText = earnData.summary.rideCount;
        }

        // 2. Fetch Incoming Requests
        const resRequests = await fetch(`${API_URL}/incoming-requests`, { headers: getHeaders() });
        const reqData = await resRequests.json();
        const reqList = document.getElementById('incomingRequestsList');
        if (reqData.success) {
            if (reqData.requests.length === 0) {
                reqList.innerHTML = '<p style="color:var(--rs-text-muted);">No requests yet.</p>';
            } else {
                reqList.innerHTML = reqData.requests.map(req => {
                    const isProcessed = req.status !== 'pending';
                    return `
                        <div class="glass-card" style="margin-bottom:1rem; border-left: 4px solid ${req.status === 'pending' ? '#f59e0b' : '#10b981'};">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <div>
                                    <div style="display:flex; align-items:center; gap:10px;">
                                        <p style="margin:0; font-weight:600;">${escapeRideHtml(req.passenger.fullname)}</p>
                                        <span class="status-badge status-${req.status.replace('_', '-')}">${req.status.replace('_', ' ')}</span>
                                    </div>
                                    <p style="margin:2px 0; font-size:0.8rem; color:var(--rs-text-muted);">${escapeRideHtml(req.ride.from)} &rarr; ${escapeRideHtml(req.ride.to)}</p>
                                    <p style="margin:0; font-size:0.8rem; color:var(--rs-primary); font-weight:700;">${req.seatsRequested} Seat(s) Requested</p>
                                </div>
                                <div style="display:flex; gap:10px;">
                                    ${!isProcessed ? `
                                        <button class="btn-outline" style="background:#10b981; border:none; padding:5px 15px;" onclick="manageRequest('${req._id}', 'approved')">Approve</button>
                                        <button class="btn-outline" style="background:#ef4444; border:none; padding:5px 15px;" onclick="manageRequest('${req._id}', 'rejected')">Reject</button>
                                    ` : `
                                        <span style="font-size:0.75rem; color:var(--rs-text-muted);">
                                            ${req.status === 'driver_approved' ? '<i class="fas fa-clock"></i> Waiting for Admin' : '<i class="fas fa-check-circle"></i> Completed'}
                                        </span>
                                    `}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // 3. Fetch History
        const resHistory = await fetch(`${API_URL}/my-offered`, { headers: getHeaders() });
        const histData = await resHistory.json();
        const histList = document.getElementById('offeredRidesList');
        if (histData.success) {
            histList.innerHTML = histData.rides.map(r => `
                <div class="glass-card" style="margin-bottom:1rem; border-left: 4px solid var(--rs-primary);">
                    <div style="display:flex; justify-content:space-between;">
                        <span style="font-size:0.7rem; color:var(--rs-text-muted);">${new Date(r.date).toLocaleDateString()}</span>
                        <span class="status-badge" style="background:rgba(255,255,255,0.05);">${escapeRideHtml(r.adminStatus === 'pending' ? 'Pending operational review' : r.adminStatus || r.status)}</span>
                    </div>
                    <p style="margin:5px 0; font-weight:600; font-size:0.9rem;">${escapeRideHtml(r.from)} &rarr; ${escapeRideHtml(r.to)}</p>
                    <div style="display:flex; justify-content:space-between; margin-top:10px;">
                        <span style="font-size:0.8rem; color:var(--rs-text-muted);">${r.passengers.length} Passengers</span>
                        <span style="font-size:0.9rem; font-weight:700; color:#10b981;">₹${r.totalEarnings}</span>
                    </div>
                </div>
            `).join('');
        }

    } catch (err) {
        showToast('Error loading driver dashboard', 'error');
    }
}

async function manageRequest(requestId, status) {
    try {
        const res = await fetch(`${API_URL}/requests/${requestId}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify({ status })
        });
        const data = await res.json();
        if (data.success) {
            showToast(`Request ${status} successfully`);
            fetchDriverDashboard();
        }
    } catch (err) {
        showToast('Error updating request', 'error');
    }
}

// --- Offer Ride ---

async function handleOfferRide(e) {
    e.preventDefault();
    const form = document.getElementById('offerRideForm');
    if (!form.reportValidity()) return;
    const payload = {
        from: document.getElementById('offerFrom').value.trim(),
        to: document.getElementById('offerTo').value.trim(),
        date: document.getElementById('offerDate').value,
        time: document.getElementById('offerTime').value,
        seats: Number(document.getElementById('offerSeats').value),
        pricePerSeat: Number(document.getElementById('offerPrice').value)
    };
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (isApprovedBikeOwner(user)) payload.bikeId = document.getElementById('offerBike').value;

    if (payload.from.toLocaleLowerCase() === payload.to.toLocaleLowerCase()) {
        showToast('Choose a different starting point and destination.', 'error');
        return;
    }

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.success) {
            if (isApprovedBikeOwner(user)) {
                showToast(data.message || 'Ride submitted for operational review.');
                form.reset();
                switchTab('driver');
            } else location.assign('dashboard.html?ride=published');
        } else {
            showToast(data.message || 'Unable to publish this ride.', 'error');
        }
    } catch (err) {
        showToast('Cannot reach the server. Check your connection and try again.', 'error');
    } finally {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
    }
}

// --- Join Flow ---

let currentRideId = null;

function openJoinModal(id, from, to, date, time, maxSeats) {
    currentRideId = id;
    document.getElementById('modalRoute').innerText = `${from} to ${to}`;
    document.getElementById('modalDateTime').innerText = `${new Date(date).toLocaleDateString()} at ${time}`;
    document.getElementById('joinSeats').max = maxSeats;
    document.getElementById('joinModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('joinModal').style.display = 'none';
}

async function handleJoinConfirm() {
    const seats = document.getElementById('joinSeats').value;
    try {
        const res = await fetch(`${API_URL}/${currentRideId}/request`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ seatsRequested: Number(seats) })
        });
        const data = await res.json();
        if (data.success) {
            showToast('Request sent to driver!');
            closeModal();
            fetchRides();
        } else {
            showToast(data.message, 'error');
        }
    } catch (err) {
        showToast('Error sending request', 'error');
    }
}

// --- Search ---

function handleSearch(e) {
    e.preventDefault();
    const from = document.getElementById('searchFrom').value;
    const to = document.getElementById('searchTo').value;
    const date = document.getElementById('searchDate').value;

    let q = '?';
    if (from) q += `from=${from}&`;
    if (to) q += `to=${to}&`;
    if (date) q += `date=${date}&`;

    fetchRides(q);
}

function logout() { window.RBikeLogout ? window.RBikeLogout() : (localStorage.removeItem('user'), location.replace('index.html')); }
