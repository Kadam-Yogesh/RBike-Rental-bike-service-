'use strict';

const dashboardGuard = document.createElement('script');
dashboardGuard.src = 'auth-guard.js';
document.head.appendChild(dashboardGuard);

const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const firstInitial = name => String(name || 'R').trim().charAt(0).toUpperCase() || 'R';
let requestedRideIds = new Set();
let allShowcaseBikes = [];
let selectedShowcasePlan = 'daily';
let showcasePage = 0;

const SHOWCASE_PLANS = {
    daily: { pricingType: 'daily', duration: 1, unit: 'day', getPrice: bike => Number(bike.pricing?.daily || 0) },
    weekly: { pricingType: 'weekly', duration: 1, unit: 'week', getPrice: bike => Number(bike.pricing?.weekly || 0) },
    fifteenDays: { pricingType: 'daily', duration: 15, unit: '15 days', getPrice: bike => Number(bike.pricing?.fifteenDays || (Number(bike.pricing?.daily || 0) * 15)) },
    monthly: { pricingType: 'monthly', duration: 1, unit: 'month', getPrice: bike => Number(bike.pricing?.monthly || 0) }
};

function resolveBikeImageUrl(bike) {
    const raw = bike?.imageUrl || bike?.image || bike?.photo || (Array.isArray(bike?.photos) ? bike.photos[0] : '') || '';
    let value = String(raw).trim().replace(/\\/g, '/');
    if (!value) return '';
    value = value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/(?:bike-photos|uploads\/bikes)\/.+)$/i, '$1');
    if (/^\/?uploads\/bikes\/([^/?#]+)$/i.test(value)) return `/bike-photos/${value.replace(/^\/?uploads\/bikes\//i, '')}`;
    if (/^bike-photos\/([^/?#]+)$/i.test(value)) return `/${value}`;
    return value;
}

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
        electric: '<path d="M79 151h146M106 151l24-57h42l28 57M130 94l-9-25h38l-15 25M195 94h21l16 57"/><circle cx="94" cy="153" r="24"/><circle cx="215" cy="153" r="24"/><path d="m161 78-17 28h16l-10 25 30-38h-17z" fill="#08733e" stroke="none"/>',
        bicycle: '<circle cx="94" cy="151" r="25"/><circle cx="215" cy="151" r="25"/><path d="m94 151 42-57 38 57m-38-57h42l37 57m-79-57h-25m25 0 11-20h19"/>'
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" rx="16" fill="#EDF7F0"/><g fill="none" stroke="#0E7A45" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${paths[type]}</g><text x="160" y="34" text-anchor="middle" fill="#0B2E22" font-family="Inter,sans-serif" font-size="16" font-weight="700">RBikes</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function addImageFallbacks(container) {
    container.querySelectorAll('img[data-category]').forEach(image => {
        const applyFallback = () => {
            if (image.dataset.fallbackApplied === 'true') return;
            image.dataset.fallbackApplied = 'true';
            image.onerror = null;
            image.src = fallbackForCategory(image.dataset.category);
        };
        image.addEventListener('error', applyFallback);
        if (image.complete && image.naturalWidth === 0) applyFallback();
    });
}

function getSpecs(bike) {
    const feature = bike.specs?.feature1 || '';
    const cc = feature.match(/(\d+\s*cc)/i)?.[1] || (bike.category === 'Electric' ? 'Electric' : '—');
    const transmission = bike.details?.transmission || feature.match(/(Automatic|Manual)/i)?.[1] || '—';
    return `${cc} · ${transmission}`;
}

function getShowcaseCardsPerView() {
    if (window.innerWidth >= 1024) return 3;
    if (window.innerWidth >= 640) return 2;
    return 1;
}

function showcaseBikeCard(bike) {
    const id = escapeHtml(bike._id);
    const planMeta = SHOWCASE_PLANS[selectedShowcasePlan] || SHOWCASE_PLANS.daily;
    const rate = planMeta.getPrice(bike);
    const badgeText = bike.category || 'Bike';
    const subtitle = [bike.location, getSpecs(bike)].filter(Boolean).join(' · ');
    const resolvedUrl = resolveBikeImageUrl(bike);
    const imageSrc = resolvedUrl ? escapeHtml(resolvedUrl) : fallbackForCategory(bike.category);
    return `<article class="bike-card showcase-bike-card" data-bike-id="${id}">
        <span class="showcase-ribbon">${escapeHtml(badgeText)}</span>
        <div class="showcase-image-wrap">
            <img data-category="${escapeHtml(bike.category)}" src="${imageSrc}" alt="${escapeHtml(bike.title || 'RBikes')}" referrerpolicy="no-referrer" loading="eager">
        </div>
        <div class="showcase-card-body">
            <h3 class="showcase-bike-title">${escapeHtml(bike.title || bike.model || 'RBikes bike')}</h3>
            <p class="showcase-bike-meta">${escapeHtml(subtitle)}</p>
            <div class="showcase-card-footer">
                <div class="showcase-price-block">
                    <small>Starts From</small>
                    <strong>${money(rate)}/${planMeta.unit}</strong>
                </div>
                <button class="book-now showcase-book-btn" type="button">Book Now</button>
            </div>
        </div>
    </article>`;
}

function bindShowcaseControls(container) {
    container.querySelectorAll('.showcase-book-btn').forEach(button => {
        button.addEventListener('click', () => {
            const card = button.closest('.showcase-bike-card');
            const bikeId = card?.dataset.bikeId;
            if (!bikeId) return;
            const planMeta = SHOWCASE_PLANS[selectedShowcasePlan] || SHOWCASE_PLANS.daily;
            const params = new URLSearchParams({
                bikeId,
                pricingType: planMeta.pricingType,
                duration: String(planMeta.duration)
            });
            showToast('Bike selected. Opening booking details…');
            setTimeout(() => { window.location.href = `booking-details.html?${params.toString()}`; }, 350);
        });
    });
}

function getShowcaseTotalPages() {
    if (!allShowcaseBikes.length) return 0;
    return Math.max(1, Math.ceil(allShowcaseBikes.length / getShowcaseCardsPerView()));
}

function updateShowcasePaginationUI() {
    const controls = document.getElementById('bike-carousel-controls');
    const dotsHost = document.getElementById('bike-carousel-dots');
    const prevBtn = document.getElementById('bike-prev-btn');
    const nextBtn = document.getElementById('bike-next-btn');
    if (!controls || !dotsHost || !prevBtn || !nextBtn) return;

    const totalPages = getShowcaseTotalPages();
    if (totalPages <= 1) {
        controls.hidden = true;
        return;
    }

    controls.hidden = false;
    if (showcasePage >= totalPages) showcasePage = totalPages - 1;
    if (showcasePage < 0) showcasePage = 0;

    prevBtn.disabled = showcasePage <= 0;
    nextBtn.disabled = showcasePage >= totalPages - 1;
    dotsHost.innerHTML = Array.from({ length: totalPages }, (_, index) =>
        `<button type="button" class="showcase-dot${index === showcasePage ? ' is-active' : ''}" data-page="${index}" aria-label="Show page ${index + 1}" aria-selected="${index === showcasePage ? 'true' : 'false'}"></button>`
    ).join('');

    dotsHost.querySelectorAll('.showcase-dot').forEach(dot => {
        dot.addEventListener('click', () => scrollToShowcasePage(Number(dot.dataset.page || 0)));
    });
}

function scrollToShowcasePage(pageIndex) {
    const track = document.getElementById('dashboard-bike-grid');
    if (!track) return;
    const totalPages = getShowcaseTotalPages();
    const clamped = Math.max(0, Math.min(pageIndex, totalPages - 1));
    const cards = track.querySelectorAll('.showcase-bike-card');
    const perView = getShowcaseCardsPerView();
    const targetCard = cards[clamped * perView];
    showcasePage = clamped;
    if (targetCard) {
        track.scrollTo({ left: Math.max(0, targetCard.offsetLeft - track.offsetLeft), behavior: 'smooth' });
    }
    updateShowcasePaginationUI();
}

function updateShowcasePricesOnly(container) {
    const planMeta = SHOWCASE_PLANS[selectedShowcasePlan] || SHOWCASE_PLANS.daily;
    container.querySelectorAll('.showcase-bike-card').forEach(card => {
        const bike = allShowcaseBikes.find(b => String(b._id) === card.dataset.bikeId);
        const priceEl = card.querySelector('.showcase-price-block strong');
        if (bike && priceEl) priceEl.textContent = `${money(planMeta.getPrice(bike))}/${planMeta.unit}`;
    });
}

function renderBikes(container, bikes) {
    allShowcaseBikes = Array.isArray(bikes) ? bikes : [];
    const controls = document.getElementById('bike-carousel-controls');
    if (allShowcaseBikes.length === 0) {
        if (controls) controls.hidden = true;
        container.innerHTML = '<div class="empty-state">No bikes are available near you right now.</div>';
        return;
    }

    container.innerHTML = allShowcaseBikes.map(showcaseBikeCard).join('');
    addImageFallbacks(container);
    bindShowcaseControls(container);
    updateShowcasePaginationUI();
}

function initShowcaseControls() {
    const track = document.getElementById('dashboard-bike-grid');

    document.querySelectorAll('#showcase-plan-tabs .showcase-plan-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            selectedShowcasePlan = tab.dataset.plan || 'daily';
            document.querySelectorAll('#showcase-plan-tabs .showcase-plan-tab').forEach(btn => {
                const active = btn === tab;
                btn.classList.toggle('is-active', active);
                btn.setAttribute('aria-selected', String(active));
            });
            if (track && allShowcaseBikes.length) updateShowcasePricesOnly(track);
        });
    });

    document.getElementById('bike-prev-btn')?.addEventListener('click', () => {
        if (showcasePage > 0) scrollToShowcasePage(showcasePage - 1);
    });

    document.getElementById('bike-next-btn')?.addEventListener('click', () => {
        const totalPages = getShowcaseTotalPages();
        if (showcasePage < totalPages - 1) scrollToShowcasePage(showcasePage + 1);
    });

    if (track) {
        let scrollTimer;
        track.addEventListener('scroll', () => {
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(() => {
                const cards = track.querySelectorAll('.showcase-bike-card');
                if (!cards.length) return;
                const step = cards[0].offsetWidth + 16;
                const perView = getShowcaseCardsPerView();
                const maxScroll = Math.max(1, track.scrollWidth - track.clientWidth);
                const nearEnd = track.scrollLeft >= maxScroll - 8;
                const totalPages = getShowcaseTotalPages();
                const inferred = nearEnd ? totalPages - 1 : Math.round(track.scrollLeft / Math.max(1, step * perView));
                const next = Math.max(0, Math.min(inferred, totalPages - 1));
                if (next !== showcasePage) {
                    showcasePage = next;
                    updateShowcasePaginationUI();
                }
            }, 60);
        }, { passive: true });
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (allShowcaseBikes.length) updateShowcasePaginationUI();
        }, 120);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const stored = localStorage.getItem('user');
    if (!stored) return location.replace('auth.html?role=rider&mode=login');
    let user;
    try { user = JSON.parse(stored); } catch { localStorage.removeItem('user'); return location.replace('auth.html?role=rider&mode=login'); }
    const dateLabel = document.getElementById('dashboard-date');
    dateLabel.textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase();
    const name = user.fullname || 'User';
    document.getElementById('user-name-display').textContent = name.split(' ')[0];
    document.getElementById('nav-user-indicator').textContent = firstInitial(name);
    document.getElementById('profile-avatar').textContent = firstInitial(name);
    document.getElementById('profile-fullname').textContent = name;
    document.getElementById('profile-email').textContent = user.email || 'Complete your profile to unlock faster checkout.';
    if (user.address) document.getElementById('profile-address').textContent = `📍 ${user.address}`;
    fetchBookings(user.token);
    loadDashboardRides(user.token);
    initShowcaseControls();
    fetchBikes(user.token);
    initMap();
    if (new URLSearchParams(location.search).get('ride') === 'published') {
        showToast('Your ride is published and now appears on other users’ dashboards.');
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
        const buildWhatsAppUrl = (rawPhone, msg) => {
            const digits = String(rawPhone || '').replace(/\D/g, '');
            if (!digits) return '';
            const normalized = digits.length === 10 ? `91${digits}` : digits;
            return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
        };

        container.innerHTML = bookings.map(b => {
            const dv = b.documentVerification || {};
            const licRejected = dv.licenseStatus === 'rejected';
            const aadRejected = dv.aadhaarStatus === 'rejected';
            const ownerPhone = b.bike?.owner?.phone || b.ownerSnapshot?.phone || '';
            const ownerName = b.bike?.owner?.name || b.ownerSnapshot?.name || 'Bike Owner';
            const bikeTitle = b.bike?.title || 'Deleted Bike';
            const ownerWaUrl = (b.status === 'approved' && ownerPhone)
                ? buildWhatsAppUrl(ownerPhone, `Hi ${ownerName}, my RBike booking (${b._id}) for ${bikeTitle} is approved. I'd like to coordinate pickup, rental details, and direct payment.`)
                : '';
            const supportWaUrl = buildWhatsAppUrl('919699572390', `Hi RBike Support, I need help with my booking (${b._id}) for ${bikeTitle}.`);
            const waButtons = `
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
                    ${ownerWaUrl ? `<a class="btn" href="${ownerWaUrl}" target="_blank" rel="noopener noreferrer" style="background:#16a34a; color:#fff; border-color:#16a34a;">Contact Bike Owner on WhatsApp</a>` : ''}
                    <a class="btn" href="${supportWaUrl}" target="_blank" rel="noopener noreferrer" style="background:#0f766e; color:#fff; border-color:#0f766e;">Contact RBike Support on WhatsApp</a>
                </div>`;
            const docAlert = (licRejected || aadRejected) ? `
                <div style="margin-top:10px; padding:10px 12px; background:#fef2f2; border:1px solid #fecaca; border-radius:8px; color:#991b1b; font-size:0.85rem;">
                    <strong>Document Verification Rejected:</strong>
                    ${licRejected ? `<div>Driving Licence: ${escapeHtml(dv.licenseRejectionReason || 'Invalid or unclear document.')}</div>` : ''}
                    ${aadRejected ? `<div>Aadhaar Card: ${escapeHtml(dv.aadhaarRejectionReason || 'Invalid or unclear document.')}</div>` : ''}
                    <form class="reupload-docs-form" data-booking-id="${escapeHtml(b._id)}" style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">
                        ${licRejected ? `<label style="font-size:0.8rem;">Re-upload Driving Licence: <input type="file" name="licenseImage" accept="image/jpeg,image/png,image/webp" required></label>` : ''}
                        ${aadRejected ? `<label style="font-size:0.8rem;">Re-upload Aadhaar Card: <input type="file" name="aadhaarImage" accept="image/jpeg,image/png,image/webp" required></label>` : ''}
                        <button type="submit" class="btn" style="align-self:flex-start; padding:6px 12px; font-size:0.8rem;">Re-upload Documents</button>
                    </form>
                </div>` : '';
            return `<div class="booking-item"><div class="booking-details"><h4>${escapeHtml(bikeTitle)}</h4><p>Booked on: ${new Date(b.bookingDate).toLocaleString()}</p><p>Plan: ${escapeHtml(b.pricingType || 'Legacy')} · ${b.duration || 1} unit(s)</p><p><strong>Total Price: ${money(b.totalPrice)}</strong></p><a class="btn" href="receipt.html?id=${encodeURIComponent(b._id)}">View agreement</a>${waButtons}${docAlert}</div><div class="booking-status status-${escapeHtml(b.status)}">${escapeHtml(b.status)}</div></div>`;
        }).join('');

        container.querySelectorAll('.reupload-docs-form').forEach(form => {
            form.addEventListener('submit', async e => {
                e.preventDefault();
                const bookingId = form.dataset.bookingId;
                const fd = new FormData(form);
                const btn = form.querySelector('button[type="submit"]');
                btn.disabled = true;
                btn.textContent = 'Uploading...';
                try {
                    const upRes = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/documents`, {
                        method: 'PUT',
                        headers: { Authorization: `Bearer ${token}` },
                        body: fd
                    });
                    const upData = await upRes.json();
                    if (!upRes.ok) throw new Error(upData.message || 'Failed to re-upload documents.');
                    alert(upData.message || 'Documents re-uploaded!');
                    void fetchMyBookings(token);
                } catch (err) {
                    alert(err.message || 'Unable to re-upload documents.');
                    btn.disabled = false;
                    btn.textContent = 'Re-upload Documents';
                }
            });
        });
    } catch (error) { console.error('Fetch bookings error:', error); container.innerHTML = '<div class="empty-state error-state">Failed to load bookings.</div>'; }
}

async function fetchBikes(token) {
    const container = document.getElementById('dashboard-bike-grid');
    try {
        const res = await fetch('/api/bikes');
        const bikes = await res.json();
        if (!res.ok) throw new Error(bikes.message);
        renderBikes(container, bikes);
    } catch (error) {
        console.error('Fetch bikes error:', error);
        container.innerHTML = '<div class="empty-state error-state" role="status">Could not load bikes. <button type="button" class="retry-bikes">Try again</button></div>';
        container.querySelector('.retry-bikes')?.addEventListener('click', () => void fetchBikes(token));
    }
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
        if (joinedContainer) {
            joinedContainer.innerHTML = requests.length ? requests.map(request => '<div class="booking-item"><div class="booking-details"><h4>' + escapeHtml(request.ride?.from || 'Ride unavailable') + ' to ' + escapeHtml(request.ride?.to || '') + '</h4><p>Driver: ' + escapeHtml(request.ride?.driver?.fullname || 'Driver') + '</p><p>' + (request.ride?.date ? new Date(request.ride.date).toLocaleDateString() : 'Date unavailable') + (request.ride?.time ? ' at ' + escapeHtml(request.ride.time) : '') + '</p></div><div class="booking-status status-' + escapeHtml(request.status) + '">' + escapeHtml(request.status) + '</div></div>').join('') : '<div class="empty-state">You have not joined any shared rides yet.</div>';
        }
        if (offeredContainer) {
            const offers = payloads[1].rides || [];
            offeredContainer.innerHTML = offers.length ? offers.map(ride => '<div class="booking-item"><div class="booking-details"><h4>' + escapeHtml(ride.from) + ' to ' + escapeHtml(ride.to) + '</h4><p>' + new Date(ride.date).toLocaleDateString() + ' at ' + escapeHtml(ride.time) + ' · ' + (Number(ride.seatsAvailable) || 0) + ' seat(s) available</p><p>Passenger contribution: ' + money(ride.pricePerSeat) + ' per seat</p></div><div class="booking-status status-' + escapeHtml(ride.status) + '">' + escapeHtml(ride.status) + '</div></div>').join('') : '<div class="empty-state">You have not published a ride yet. <a href="ride-sharing.html?tab=offer">Publish a ride</a></div>';
        }
    } catch (error) {
        console.error('Fetch rides error:', error);
        if (joinedContainer) joinedContainer.innerHTML = '<div class="empty-state error-state">Failed to load shared rides.</div>';
        if (offeredContainer) offeredContainer.innerHTML = '<div class="empty-state error-state">Failed to load your ride offers.</div>';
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
            return '<article class="booking-item shared-ride-item"><div class="booking-details"><h4>' + escapeHtml(ride.from) + ' to ' + escapeHtml(ride.to) + '</h4><p>Driver: ' + escapeHtml(ride.driver?.fullname || 'RBikes user') + '</p><p>' + new Date(ride.date).toLocaleDateString() + ' at ' + escapeHtml(ride.time) + ' · ' + escapeHtml(ride.bikeDetails?.model || 'Bike') + '</p><p>' + (Number(ride.seatsAvailable) || 0) + ' seat available · ' + money(ride.pricePerSeat) + ' per passenger</p></div><div class="ride-action-area"><span class="booking-status status-open">Open</span><button type="button" class="primary-action ride-book-action" data-ride-id="' + escapeHtml(ride._id) + '" ' + (alreadyRequested ? 'disabled' : '') + '>' + (alreadyRequested ? 'Request sent' : 'Request to join') + '</button></div></article>';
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
    document.getElementById('route-search')?.addEventListener('click', searchRoute);
    if (!host || !window.L) return;
    try {
        routeMap = L.map('live-map-inner', { zoomControl: true, attributionControl: true }).setView([18.5204, 73.8567], 11);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(routeMap);
    } catch (error) { console.warn('Map display unavailable:', error); }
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
        const route = data.routes[0];
        if (routeMap && window.L) {
            routeLayers.forEach(layer => routeMap.removeLayer(layer));
            routeLayers = [L.polyline(route.geometry.coordinates.map(([lon, lat]) => [lat, lon]), { color: '#0E7A45', weight: 5, opacity: .88 }).addTo(routeMap), L.marker(start).addTo(routeMap), L.marker(end).addTo(routeMap)];
            routeMap.fitBounds(routeLayers[0].getBounds(), { padding: [24, 24] });
        }
        status.textContent = `${(route.distance / 1000).toFixed(1)} km · ${Math.round(route.duration / 60)} min`; showToast('Route found near Pune.');
    } catch (error) { status.textContent = ''; status.hidden = true; showToast(error.message, true); }
}
