'use strict';

const DEMO_BIKES = [
    { _id: 'demo-activa', title: 'Honda Activa 6G', model: 'Activa 6G', category: 'City', imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', location: 'Alandi, Pune', owner: { fullname: 'Aarav Kulkarni' }, specs: { feature1: '110cc · Automatic', feature2: 'Helmet included' }, details: { transmission: 'Automatic' }, pricing: { hourly: 79, daily: 299, weekly: 1499, monthly: 4499 }, isAvailable: true },
    { _id: 'demo-hunter', title: 'Royal Enfield Hunter 350', model: 'Hunter 350', category: 'Road', imageUrl: 'https://images.unsplash.com/photo-1558980394-0c7f0b70c0d4?auto=format&fit=crop&w=900&q=80', location: 'Kalyani Nagar, Pune', owner: { fullname: 'Rohan Patil' }, specs: { feature1: '349cc · Manual', feature2: 'Verified Partner' }, details: { transmission: 'Manual' }, pricing: { hourly: 149, daily: 599, weekly: 2999, monthly: 8999 }, isAvailable: true },
    { _id: 'demo-ather', title: 'Ather 450X', model: '450X Gen 3', category: 'Electric', imageUrl: 'https://images.unsplash.com/photo-1558980664-10ea6c9d6a16?auto=format&fit=crop&w=900&q=80', location: 'Viman Nagar, Pune', owner: { fullname: 'Neha Deshmukh' }, specs: { feature1: 'Electric · Automatic', feature2: 'Fast charging' }, details: { transmission: 'Automatic' }, pricing: { hourly: 99, daily: 399, weekly: 1999, monthly: 5999 }, isAvailable: true }
];

const dashboardGuard = document.createElement('script');
dashboardGuard.src = 'auth-guard.js';
document.head.appendChild(dashboardGuard);

const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const firstInitial = name => String(name || 'R').trim().charAt(0).toUpperCase() || 'R';
let requestedRideIds = new Set();

function showToast(text, error = false) {
    const toast = document.getElementById('dashboard-toast');
    if (!toast) return;
    toast.textContent = text;
    toast.classList.toggle('error', error);
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function fallbackForCategory(category) {
    const key = String(category || '').toLowerCase();
    const type = key === 'electric' ? 'electric' : key === 'city' || key.includes('scooter') ? 'scooter' : key === 'road' || key === 'mountain' || key.includes('motor') ? 'motorbike' : 'bicycle';
    const paths = {
        scooter: '<path d="M75 150h150c8 0 15-7 15-15s-7-15-15-15h-35l-18-48h38l30 48h25"/><circle cx="93" cy="153" r="25"/><circle cx="213" cy="153" r="25"/><path d="M174 72h-32l-20 48m51-48 14-20h18"/>',
        motorbike: '<path d="M67 151h165M90 151l28-62h38l31 62M118 89h52l-12-25M176 89h26l23 62"/><circle cx="90" cy="153" r="25"/><circle cx="213" cy="153" r="25"/>',
        electric: '<path d="M79 151h146M106 151l24-57h42l28 57M130 94l-9-25h38l-15 25M195 94h21l16 57"/><circle cx="94" cy="153" r="24"/><circle cx="215" cy="153" r="24"/><path d="m161 78-17 28h16l-10 25 30-38h-17z" fill="%2308733e" stroke="none"/>',
        bicycle: '<circle cx="94" cy="151" r="25"/><circle cx="215" cy="151" r="25"/><path d="m94 151 42-57 38 57m-38-57h42l37 57m-79-57h-25m25 0 11-20h19"/>'
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="%23D9F2E3"/><g fill="none" stroke="%230E7A45" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${paths[type]}</g><text x="160" y="34" text-anchor="middle" fill="%230B2E22" font-family="Inter,sans-serif" font-size="16" font-weight="700">RBike</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function addImageFallbacks(container) {
    container.querySelectorAll('img[data-category]').forEach(image => image.addEventListener('error', () => {
        image.onerror = null;
        image.src = fallbackForCategory(image.dataset.category);
    }));
}

function getSpecs(bike) {
    const feature = bike.specs?.feature1 || '';
    const cc = feature.match(/(\d+\s*cc)/i)?.[1] || (bike.category === 'Electric' ? 'Electric' : '—');
    const transmission = bike.details?.transmission || feature.match(/(Automatic|Manual)/i)?.[1] || '—';
    return `${cc} · ${transmission}`;
}

function bikeCard(bike) {
    const id = escapeHtml(bike._id);
    const hourly = Number(bike.pricing?.hourly || 0);
    const daily = Number(bike.pricing?.daily || 0);
    return `<article class="bike-card" data-bike-id="${id}" data-hourly="${hourly}" data-daily="${daily}">
        <div class="bike-image"><span class="bike-tag">${escapeHtml(bike.category || 'Bike')}</span><img data-category="${escapeHtml(bike.category)}" src="${escapeHtml(bike.imageUrl || '')}" alt="${escapeHtml(bike.title || 'RBike')}"></div>
        <div class="bike-info"><h3 class="bike-title">${escapeHtml(bike.title || bike.model || 'RBike bike')}</h3><p class="bike-specs">${escapeHtml(getSpecs(bike))}</p><p class="bike-owner-line">Verified Partner · ${escapeHtml(bike.owner?.fullname || 'RBike Partner')}</p>
            <div class="bike-footer"><div class="price-chips"><div class="price-chip"><small>Hourly</small><strong>${money(hourly)}</strong></div><div class="price-chip"><small>Daily</small><strong>${money(daily)}</strong></div></div>
                <div class="booking-controls"><label>Plan<select class="booking-plan" aria-label="Choose booking plan"><option value="hourly">Hourly</option><option value="daily">Daily</option></select></label><label>Duration<input class="booking-duration" type="number" min="1" step="1" value="1" aria-label="Booking duration"></label></div>
                <div class="booking-action-row"><span class="booking-total">Total ${money(hourly)}</span><button class="book-now" type="button">Book Now</button></div>
            </div></div></article>`;
}

function bindBookingControls(container) {
    container.querySelectorAll('.bike-card').forEach(card => {
        const plan = card.querySelector('.booking-plan');
        const duration = card.querySelector('.booking-duration');
        const total = card.querySelector('.booking-total');
        const button = card.querySelector('.book-now');
        const update = () => {
            const value = Number(duration.value);
            const valid = Number.isInteger(value) && value >= 1 && value <= 365;
            const rate = Number(card.dataset[plan.value]);
            total.textContent = `Total ${valid ? money(rate * value) : '—'}`;
            button.disabled = !valid;
        };
        plan.addEventListener('change', update);
        duration.addEventListener('input', update);
        button.addEventListener('click', () => {
            const value = Number(duration.value);
            if (!Number.isInteger(value) || value < 1 || value > 365) return showToast('Enter a duration from 1 to 365.', true);
            const params = new URLSearchParams({ bikeId: card.dataset.bikeId, pricingType: plan.value, duration: String(value) });
            showToast('Bike selected. Opening booking details…');
            setTimeout(() => { window.location.href = `booking-details.html?${params.toString()}`; }, 450);
        });
        update();
    });
}

function renderBikes(container, bikes) {
    if (!Array.isArray(bikes) || bikes.length === 0) {
        container.innerHTML = '<div class="empty-state">No bikes are available near you right now.</div>';
        return;
    }
    container.innerHTML = bikes.map(bikeCard).join('');
    addImageFallbacks(container);
    bindBookingControls(container);
}

document.addEventListener('DOMContentLoaded', () => {
    const stored = localStorage.getItem('user');
    if (!stored) return location.replace('auth.html?role=rider&mode=login');
    let user;
    try { user = JSON.parse(stored); } catch { localStorage.removeItem('user'); return location.replace('auth.html?role=rider&mode=login'); }
    const dateLabel = document.getElementById('dashboard-date');
    dateLabel.textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase();
    const name = user.fullname || 'Rider';
    document.getElementById('user-name-display').textContent = name.split(' ')[0];
    document.getElementById('nav-user-indicator').textContent = firstInitial(name);
    document.getElementById('profile-avatar').textContent = firstInitial(name);
    document.getElementById('profile-fullname').textContent = name;
    document.getElementById('profile-email').textContent = user.email || 'Complete your profile to unlock faster checkout.';
    if (user.address) document.getElementById('profile-address').textContent = `📍 ${user.address}`;
    fetchBookings(user.token);
    loadDashboardRides(user.token);
    fetchBikes(user.token);
    initMap();
    if (new URLSearchParams(location.search).get('ride') === 'published') {
        showToast('Your ride is published and now appears on other riders’ dashboards.');
        history.replaceState(null, '', location.pathname);
    }
    document.querySelectorAll('.mobile-menu').forEach(button => button.addEventListener('click', () => document.querySelector('.workspace-sidebar')?.classList.toggle('mobile-open')));
});

function logout() { window.RBikeLogout ? window.RBikeLogout() : (localStorage.removeItem('user'), location.replace('index.html')); }

async function fetchBookings(token) {
    const container = document.getElementById('my-bookings-container');
    try {
        const res = await fetch('/api/bookings/my-bookings', { headers: { Authorization: `Bearer ${token}` } });
        const bookings = await res.json();
        if (!res.ok) throw new Error(bookings.message);
        if (!bookings.length) return void (container.innerHTML = '<div class="empty-state">You have no active bookings right now. Time to rent a bike!</div>');
        container.innerHTML = bookings.map(b => `<div class="booking-item"><div class="booking-details"><h4>${escapeHtml(b.bike?.title || 'Deleted Bike')}</h4><p>Booked on: ${new Date(b.bookingDate).toLocaleString()}</p><p>Plan: ${escapeHtml(b.pricingType || 'Legacy')} · ${b.duration || 1} unit(s)</p><p><strong>Total Price: ${money(b.totalPrice)}</strong></p><a class="btn" href="receipt.html?id=${encodeURIComponent(b._id)}">View agreement</a></div><div class="booking-status status-${escapeHtml(b.status)}">${escapeHtml(b.status)}</div></div>`).join('');
    } catch (error) { console.error('Fetch bookings error:', error); container.innerHTML = '<div class="empty-state error-state">Failed to load bookings.</div>'; }
}

async function fetchBikes(token) {
    const container = document.getElementById('dashboard-bike-grid');
    try {
        const res = await fetch('/api/bikes');
        const bikes = await res.json();
        if (!res.ok) throw new Error(bikes.message);
        renderBikes(container, bikes.length ? bikes : DEMO_BIKES);
    } catch (error) { console.error('Fetch bikes error:', error); renderBikes(container, DEMO_BIKES); }
}

async function fetchMyRides(token) {
    const joinedContainer = document.getElementById('my-joined-rides-container');
    const offeredContainer = document.getElementById('my-ride-offers-container');
    try {
        const responses = await Promise.all([
            fetch('/api/rides/my-requests', { headers: { Authorization: 'Bearer ' + token } }),
            fetch('/api/rides/my-offered', { headers: { Authorization: 'Bearer ' + token } })
        ]);
        const payloads = await Promise.all(responses.map(response => response.json()));
        if (!responses[0].ok) throw new Error(payloads[0].message || 'Unable to load ride requests.');
        if (!responses[1].ok) throw new Error(payloads[1].message || 'Unable to load ride offers.');
        const requests = payloads[0].requests || [];
        requestedRideIds = new Set(requests.filter(request => ['pending', 'driver_approved', 'approved'].includes(request.status)).map(request => String(request.ride?._id)).filter(Boolean));
        joinedContainer.innerHTML = requests.length ? requests.map(request => '<div class="booking-item"><div class="booking-details"><h4>' + escapeHtml(request.ride?.from || 'Ride unavailable') + ' to ' + escapeHtml(request.ride?.to || '') + '</h4><p>Driver: ' + escapeHtml(request.ride?.driver?.fullname || 'Driver') + '</p><p>' + (request.ride?.date ? new Date(request.ride.date).toLocaleDateString() : 'Date unavailable') + (request.ride?.time ? ' at ' + escapeHtml(request.ride.time) : '') + '</p></div><div class="booking-status status-' + escapeHtml(request.status) + '">' + escapeHtml(request.status) + '</div></div>').join('') : '<div class="empty-state">You have not joined any shared rides yet.</div>';
        const offers = payloads[1].rides || [];
        offeredContainer.innerHTML = offers.length ? offers.map(ride => '<div class="booking-item"><div class="booking-details"><h4>' + escapeHtml(ride.from) + ' to ' + escapeHtml(ride.to) + '</h4><p>' + new Date(ride.date).toLocaleDateString() + ' at ' + escapeHtml(ride.time) + ' · ' + (Number(ride.seatsAvailable) || 0) + ' seat(s) available</p><p>Passenger contribution: ' + money(ride.pricePerSeat) + ' per seat</p></div><div class="booking-status status-' + escapeHtml(ride.status) + '">' + escapeHtml(ride.status) + '</div></div>').join('') : '<div class="empty-state">You have not published a ride yet. <a href="ride-sharing.html?tab=offer">Publish a ride</a></div>';
    } catch (error) {
        console.error('Fetch rides error:', error);
        joinedContainer.innerHTML = '<div class="empty-state error-state">Failed to load shared rides.</div>';
        offeredContainer.innerHTML = '<div class="empty-state error-state">Failed to load your ride offers.</div>';
    }
}

async function loadDashboardRides(token) {
    await fetchMyRides(token);
    await fetchAvailableRides(token);
}

async function fetchAvailableRides(token) {
    const container = document.getElementById('available-shared-rides-container');
    try {
        const response = await fetch('/api/rides', { headers: { Authorization: 'Bearer ' + token } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load shared rides.');
        const rides = (data.rides || []).slice().sort((left, right) => {
            const leftPublished = Date.parse(left.createdAt || '') || 0;
            const rightPublished = Date.parse(right.createdAt || '') || 0;
            return rightPublished - leftPublished || new Date(left.date) - new Date(right.date);
        }).slice(0, 4);
        if (!rides.length) {
            container.innerHTML = '<div class="empty-state">No approved shared rides are available right now. Check back soon or publish your own ride.</div>';
            return;
        }
        container.innerHTML = rides.map(ride => {
            const alreadyRequested = requestedRideIds.has(String(ride._id));
            return '<article class="booking-item shared-ride-item"><div class="booking-details"><h4>' + escapeHtml(ride.from) + ' to ' + escapeHtml(ride.to) + '</h4><p>Driver: ' + escapeHtml(ride.driver?.fullname || 'RBike rider') + '</p><p>' + new Date(ride.date).toLocaleDateString() + ' at ' + escapeHtml(ride.time) + ' · ' + escapeHtml(ride.bikeDetails?.model || 'Bike') + '</p><p>' + (Number(ride.seatsAvailable) || 0) + ' seat available · ' + money(ride.pricePerSeat) + ' per passenger</p></div><div class="ride-action-area"><span class="booking-status status-open">Open</span><button type="button" class="primary-action ride-book-action" data-ride-id="' + escapeHtml(ride._id) + '" ' + (alreadyRequested ? 'disabled' : '') + '>' + (alreadyRequested ? 'Request sent' : 'Request to join') + '</button></div></article>';
        }).join('');
        container.querySelectorAll('[data-ride-id]').forEach(button => button.addEventListener('click', () => requestDashboardRide(button, token)));
    } catch (error) {
        console.error('Fetch available rides error:', error);
        container.innerHTML = '<div class="empty-state error-state">Could not load shared rides. Please refresh to try again.</div>';
    }
}

async function requestDashboardRide(button, token) {
    const rideId = button.dataset.rideId;
    if (!rideId || button.disabled) return;
    button.disabled = true;
    button.textContent = 'Sending request...';
    try {
        const response = await fetch('/api/rides/' + encodeURIComponent(rideId) + '/request', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ seatsRequested: 1 })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to request this ride.');
        requestedRideIds.add(String(rideId));
        button.textContent = 'Request sent';
        showToast('Request sent. Driver and administrator approval are required.');
        await fetchMyRides(token);
    } catch (error) {
        button.disabled = false;
        button.textContent = 'Request to join';
        showToast(error.message || 'Unable to request this ride.', true);
    }
}

async function geocode(place) {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(place + ', Pune, India')}`, { headers: { Accept: 'application/json' } });
    const results = await response.json();
    if (!response.ok || !results[0]) throw new Error(`We couldn’t locate “${place}”.`);
    return [Number(results[0].lat), Number(results[0].lon)];
}

let routeMap;
let routeLayers = [];
function initMap() {
    const host = document.getElementById('route-map');
    if (!host || !window.L) return;
    routeMap = L.map('live-map-inner', { zoomControl: true, attributionControl: true }).setView([18.5204, 73.8567], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(routeMap);
    document.getElementById('route-search').addEventListener('click', searchRoute);
}

async function searchRoute() {
    const from = document.getElementById('ride-from').value.trim();
    const to = document.getElementById('ride-to').value.trim();
    const status = document.getElementById('route-status');
    if (!from || !to) { status.hidden = true; return showToast('Enter both From and To locations to show a route.', true); }
    status.hidden = false;
    status.textContent = 'Finding your route…';
    try {
        const [start, end] = await Promise.all([geocode(from), geocode(to)]);
        const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`);
        const data = await response.json();
        if (!response.ok || !data.routes?.[0]) throw new Error('Route unavailable right now.');
        routeLayers.forEach(layer => routeMap.removeLayer(layer));
        const route = data.routes[0];
        routeLayers = [L.polyline(route.geometry.coordinates.map(([lon, lat]) => [lat, lon]), { color: '#0E7A45', weight: 5, opacity: .88 }).addTo(routeMap), L.marker(start).addTo(routeMap), L.marker(end).addTo(routeMap)];
        routeMap.fitBounds(routeLayers[0].getBounds(), { padding: [24, 24] });
        status.textContent = `${(route.distance / 1000).toFixed(1)} km · ${Math.round(route.duration / 60)} min`; showToast('Route found near Pune.');
    } catch (error) { status.textContent = ''; status.hidden = true; showToast(error.message, true); }
}
