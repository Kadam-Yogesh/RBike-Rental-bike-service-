'use strict';
if (!document.querySelector('script[src="auth-guard.js"]')) { const accountGuard = document.createElement('script'); accountGuard.src = 'auth-guard.js'; document.head.appendChild(accountGuard); }
const session = JSON.parse(localStorage.getItem('user') || 'null');
if (!session?.token) location.replace('auth.html?mode=login');
const message = document.getElementById('message');
async function request(path, method = 'GET', body) {
    const response = await fetch(path, { method, headers: { Authorization: `Bearer ${session.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok) throw Error(data.message || 'Request failed.');
    return data;
}
function text(parent, tag, value) { const el = document.createElement(tag); el.textContent = value; parent.append(el); return el; }
function action(parent, label, handler) { const button = text(parent, 'button', label); button.type = 'button'; button.onclick = async () => { button.disabled = true; try { await handler(); } catch (e) { message.textContent = e.message; } finally { button.disabled = false; } }; }
function item(parent) { const el = document.createElement('div'); el.className = 'item'; parent.append(el); return el; }
async function bookings() {
    const root = document.getElementById('bookings'); if (!root) return;
    const rows = await request('/api/bookings/my-bookings'); root.replaceChildren();
    if (!rows.length) text(root, 'p', 'No bookings yet. Browse bikes to get started.');
    for (const booking of rows) {
        const row = item(root); text(row, 'h3', booking.bikeTitle || booking.bike?.title || 'Rental');
        text(row, 'p', `${booking.status} · ₹${booking.totalPrice} · ${booking.paymentStatus || 'unpaid'}`);
        const agreement = text(row, 'a', 'Rental agreement'); agreement.href = `receipt.html?id=${encodeURIComponent(booking._id)}`;
        if (booking.status === 'pending' && booking.paymentStatus !== 'paid') action(row, 'Cancel booking', async () => {
            if (!confirm('Cancel this pending booking?')) return;
            await request(`/api/account/bookings/${booking._id}/cancel`, 'POST'); message.textContent = 'Booking cancelled.'; await bookings();
        });
        if (booking.status === 'approved' && booking.paymentStatus !== 'paid') action(row, 'Pay securely', async () => {
            const order = await request('/api/payments/orders', 'POST', { bookingId: booking._id });
            if (order.status === 'captured') {
                message.textContent = 'Payment confirmed.';
                await bookings();
                return;
            }
            if (order.status === 'authorized') {
                message.textContent = 'Payment is awaiting capture. Check the payment status shortly.';
                return;
            }
            const result = await window.RBikeCheckout.open({ key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId, name: 'RBikes', prefill: { name: session.fullname, email: session.email, contact: session.phone || '' }, theme: { color: '#F15A29' } });
            const verified = await request('/api/payments/verify', 'POST', result);
            message.textContent = verified.status === 'captured' ? 'Payment confirmed.' : verified.status === 'failed' ? 'Payment failed. You can try again.' : 'Payment is awaiting capture. Check the payment status shortly.';
            await bookings();
        });
        if (booking.status === 'approved' && booking.paymentStatus !== 'paid') action(row, 'Check payment status', async () => {
            const status = await request(`/api/payments/booking/${encodeURIComponent(booking._id)}?refresh=true`);
            message.textContent = status.paymentStatus === 'paid' ? 'Payment confirmed.' : status.payment?.status === 'authorized' ? 'Payment is awaiting capture.' : 'There is no captured payment for this booking yet.';
            await bookings();
        });
    }
}
async function owner() {
    const root = document.getElementById('bikes'); if (!root) return;
    root.replaceChildren(); text(root, 'p', 'Loading your bikes...');
    const overview = await request('/api/account/owner'); root.replaceChildren();
    for (const [id, count] of [['owner-bike-count', overview.bikes.length], ['owner-available-count', overview.bikes.filter(b => b.isAvailable && b.status === 'approved').length], ['owner-booking-count', overview.bookings.length]]) {
        if (document.getElementById(id)) document.getElementById(id).textContent = count;
    }
    if (!overview.bikes.length) text(root, 'p', 'No bikes submitted yet.');
    for (const bike of overview.bikes) {
        const row = item(root); text(row, 'h3', bike.title); text(row, 'p', `${bike.status} · ${bike.location} · ₹${bike.pricing.daily}/day`);
        if (/^https:\/\//.test(bike.imageUrl) || /^\/bike-photos\//.test(bike.imageUrl)) { const image = document.createElement('img'); image.src = bike.imageUrl; image.alt = bike.title; row.append(image); }
        action(row, bike.isAvailable ? 'Pause availability' : 'Make available', async () => { await request(`/api/account/bikes/${bike._id}/availability`, 'PATCH', { isAvailable: !bike.isAvailable }); await owner(); });
        action(row, 'Edit details', () => { window.location.href = `add-bike.html?edit=${encodeURIComponent(bike._id)}`; });
    }
    const list = document.getElementById('owner-bookings'); list.replaceChildren();
    if (!overview.bookings.length) text(list, 'p', 'Rental requests will appear here.');
    for (const b of overview.bookings) {
        const row = item(list); text(row, 'h3', b.bike?.title || b.bikeTitle || 'Rental'); text(row, 'p', `${b.user?.fullname || 'User'} · ${b.status} · ₹${b.totalPrice}`);
        if (b.user?.phone) text(row, 'p', `User contact: ${b.user.phone}`);
        if (b.status === 'approved' && b.user?.phone) {
            const digits = String(b.user.phone).replace(/\D/g, '');
            const normalized = digits.length === 10 ? `91${digits}` : digits;
            const bikeName = b.bike?.title || b.bikeTitle || 'your bike';
            const waText = `Hi ${b.user.fullname || 'there'}, your RBike booking (${b._id}) for ${bikeName} is approved! Let's coordinate pickup and direct rental payment (Cash, UPI, or Bank Transfer).`;
            action(row, 'Contact User on WhatsApp', () => {
                window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(waText)}`, '_blank', 'noopener,noreferrer');
            });
        }
        if (b.status === 'pending') {
            action(row, 'Accept booking', async () => { await request(`/api/account/bookings/${b._id}/status`, 'PATCH', { status: 'approved' }); message.textContent = 'Booking accepted.'; await owner(); });
            action(row, 'Reject booking', async () => { if (!confirm('Reject this booking request?')) return; await request(`/api/account/bookings/${b._id}/status`, 'PATCH', { status: 'rejected' }); message.textContent = 'Booking rejected.'; await owner(); });
        }
    }
}
async function start() {
    if (!session?.token) return;
    const me = await request('/api/mobile/me');
    localStorage.setItem('user', JSON.stringify({ ...session, ...me }));
    const profile = document.getElementById('profile');
    if (profile) {
        for (const key of ['fullname', 'email', 'phone', 'address']) profile.elements[key].value = me[key] || '';
        profile.onsubmit = async event => { event.preventDefault(); const button = profile.querySelector('button'); button.disabled = true; try {
            const saved = await request('/api/account/profile', 'PATCH', Object.fromEntries(['fullname', 'phone', 'address'].map(key => [key, profile.elements[key].value])));
            localStorage.setItem('user', JSON.stringify({ ...session, ...saved })); message.textContent = 'Profile saved.';
        } catch (e) { message.textContent = e.message; } finally { button.disabled = false; } };
        await bookings();
    }
    const application = document.getElementById('application');
    if (application) {
        if (me.role === 'admin') { location.replace('admin.html'); return; }
        if (me.accountType !== 'owner' && !['pending', 'approved', 'rejected'].includes(me.ownerStatus)) { location.replace('auth.html?role=partner&mode=register'); return; }
        const approved = me.ownerStatus === 'approved';
        if (document.getElementById('partner-name')) document.getElementById('partner-name').textContent = me.fullname.split(' ')[0];
        if (document.getElementById('add-bike-action')) document.getElementById('add-bike-action').hidden = !approved;
        if (document.getElementById('owner-onboarding')) document.getElementById('owner-onboarding').hidden = approved;
        document.getElementById('owner-status').textContent = ({ none: 'Start your application', pending: 'Under review', approved: 'Approved Bike Owner', rejected: 'Application needs attention' })[me.ownerStatus || 'none'];
        if (document.getElementById('owner-status-detail')) document.getElementById('owner-status-detail').textContent = me.ownerStatus === 'pending' ? 'Your application is with our admin team. Once approved, you can add your bikes here.' : me.ownerStatus === 'rejected' ? 'Your previous application was not approved. Update your details and submit again.' : 'Tell us about yourself and your city. Once approved, you can start adding bikes.';
        application.hidden = ['pending', 'approved'].includes(me.ownerStatus);
        application.onsubmit = async event => { event.preventDefault(); const button = application.querySelector('button'); button.disabled = true; try { await request('/api/mobile/owner/application', 'POST', Object.fromEntries(new FormData(application))); message.textContent = 'Application submitted for review.'; await start(); } catch (e) { message.textContent = e.message; } finally { button.disabled = false; } };
        await owner();

    }
}
start().catch(e => { message.textContent = e.message; document.getElementById('bikes')?.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Unable to load Bike Owner data. Please try again.' })); });
document.getElementById('partner-logout')?.addEventListener('click', () => window.RBikeLogout ? window.RBikeLogout() : (localStorage.removeItem('user'), location.replace('index.html')));
