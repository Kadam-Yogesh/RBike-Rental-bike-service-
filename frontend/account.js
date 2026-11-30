'use strict';
const session = JSON.parse(localStorage.getItem('user') || 'null');
if (!session?.token) location.replace('auth.html');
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
            if (!window.Razorpay) throw Error('Payment checkout could not load. Please retry.');
            new window.Razorpay({ key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId, name: 'RBiKe', handler: async result => {
                try { const verified = await request('/api/payments/verify', 'POST', result); message.textContent = verified.status === 'captured' ? 'Payment confirmed.' : 'Payment awaiting confirmation. Refresh the booking shortly.'; await bookings(); } catch (e) { message.textContent = e.message; }
            } }).open();
        });
    }
}
async function owner() {
    const root = document.getElementById('bikes'); if (!root) return;
    const overview = await request('/api/account/owner'); root.replaceChildren();
    if (!overview.bikes.length) text(root, 'p', 'No bikes submitted yet.');
    for (const bike of overview.bikes) {
        const row = item(root); text(row, 'h3', bike.title); text(row, 'p', `${bike.status} · ${bike.location} · ₹${bike.pricing.daily}/day`);
        if (/^https:\/\//.test(bike.imageUrl) || /^\/bike-photos\//.test(bike.imageUrl)) { const image = document.createElement('img'); image.src = bike.imageUrl; image.alt = bike.title; row.append(image); }
        action(row, bike.isAvailable ? 'Pause availability' : 'Make available', async () => { await request(`/api/account/bikes/${bike._id}/availability`, 'PATCH', { isAvailable: !bike.isAvailable }); await owner(); });
    }
    const list = document.getElementById('owner-bookings'); list.replaceChildren();
    if (!overview.bookings.length) text(list, 'p', 'Rental requests will appear here.');
    for (const b of overview.bookings) { const row = item(list); text(row, 'h3', b.bike?.title || b.bikeTitle || 'Rental'); text(row, 'p', `${b.user?.fullname || 'Renter'} · ${b.status} · ₹${b.totalPrice}`); }
}
async function start() {
    if (!session?.token) return;
    const me = await request('/api/mobile/me');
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
        document.getElementById('owner-status').textContent = `Application status: ${me.ownerStatus}`;
        application.hidden = ['pending', 'approved'].includes(me.ownerStatus);
        application.onsubmit = async event => { event.preventDefault(); const button = application.querySelector('button'); button.disabled = true; try { await request('/api/mobile/owner/application', 'POST', Object.fromEntries(new FormData(application))); message.textContent = 'Application submitted for review.'; await start(); } catch (e) { message.textContent = e.message; } finally { button.disabled = false; } };
        await owner();
        if (me.role === 'admin') {
            document.getElementById('admin-review').hidden = false;
            const root = document.getElementById('applications'); root.replaceChildren();
            for (const user of await request('/api/mobile/admin/owner-applications')) {
                const row = item(root); text(row, 'h3', user.fullname); text(row, 'p', `${user.ownerApplication?.businessName || ''} · ${user.ownerApplication?.city || ''}`);
                for (const decision of ['approved', 'rejected']) action(row, decision === 'approved' ? 'Approve owner' : 'Reject owner', async () => { const reason = decision === 'rejected' ? prompt('Reason for rejection:') : ''; if (decision === 'rejected' && !reason?.trim()) return; await request(`/api/mobile/admin/owner-applications/${user._id}`, 'PUT', { decision, reason }); await start(); });
            }
        }
    }
}
start().catch(e => { message.textContent = e.message; });
