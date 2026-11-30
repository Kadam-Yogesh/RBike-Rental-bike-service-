'use strict';
const portals = {
    user: { name: 'User', headline: 'Your next ride starts here.', description: 'More freedom, fewer detours. Find a bike or a shared ride that fits your day.', benefits: ['Browse available bikes', 'Book and track your journeys', 'Manage payments and your profile'] },
    owner: { name: 'Bike Rider / Owner', headline: 'Put your bike to work.', description: 'A dedicated workspace for your bikes, availability and rental requests.', benefits: ['Apply for verified owner access', 'Add bikes and manage listings', 'Track your rental bookings'] },
    admin: { name: 'Admin', headline: 'Keep the community moving.', description: 'Your control center for a trusted, well-managed riding community.', benefits: ['Review owner applications', 'Approve bikes and bookings', 'Manage users and platform activity'] }
};
let selectedPortal = null;
let busy = false;
const el = id => document.getElementById(id);
function message(value = '', error = false) {
    el('auth-message').textContent = value;
    el('auth-message').hidden = !value;
    el('auth-message').classList.toggle('error', error);
}
function switchAuthTab(mode) {
    if (selectedPortal === 'admin') mode = 'login';
    document.querySelectorAll('.auth-tab').forEach(button => button.classList.toggle('active', button.dataset.mode === mode));
    el('login-form').classList.toggle('active', mode === 'login');
    el('register-form').classList.toggle('active', mode === 'register');
    const url = new URL(location.href); url.searchParams.set('mode', mode); history.replaceState(null, '', url);
}
function choosePortal(portal, mode = 'register') {
    if (busy || !portals[portal]) return;
    selectedPortal = portal;
    const data = portals[portal];
    document.querySelectorAll('[data-portal]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.portal === portal)));
    el('auth-workspace').className = `portal-workspace role-${portal}`;
    el('auth-workspace').hidden = false;
    el('portal-intro').hidden = true;
    el('portal-label').textContent = `${data.name.toUpperCase()} PORTAL`;
    el('portal-headline').textContent = data.headline;
    el('portal-description').textContent = data.description;
    el('portal-benefits').replaceChildren(...data.benefits.map(value => { const li = document.createElement('li'); li.textContent = value; return li; }));
    el('login-heading').textContent = `${data.name} login`;
    el('register-heading').textContent = portal === 'owner' ? 'Become a bike owner' : 'Create your user account';
    el('registration-description').textContent = portal === 'owner' ? 'Register, then complete your owner application after login. Admin approval is required to add bikes.' : 'Join RBike to book bikes and shared rides.';
    el('auth-tabs').hidden = portal === 'admin';
    el('admin-help').hidden = portal !== 'admin';
    el('registration-terms').href = portal === 'owner' ? 'terms-owner.html' : 'terms-user.html';
    el('terms-checkbox').checked = false;
    el('login-password').value = '';
    el('reg-password').value = '';
    message();
    const url = new URL(location.href); url.searchParams.set('role', portal); history.replaceState(null, '', url);
    switchAuthTab(mode);
}
async function submit(form, path, payload, success) {
    if (busy) return;
    busy = true;
    document.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const button = form.querySelector('[type="submit"]'); const label = button.textContent;
    button.textContent = 'Please wait…'; message();
    try {
        const response = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to continue. Please try again.');
        success(data);
    } catch (error) { message(error.message || 'Cannot connect. Please try again.', true); }
    finally { busy = false; document.querySelectorAll('button').forEach(item => { item.disabled = false; }); button.textContent = label; }
}
document.querySelectorAll('[data-portal]').forEach(button => button.addEventListener('click', () => choosePortal(button.dataset.portal)));
document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { switchAuthTab(button.dataset.mode); message(); }));
el('register-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!selectedPortal || selectedPortal === 'admin') return;
    const email = el('reg-email').value.trim().toLowerCase();
    void submit(event.currentTarget, 'register', { fullname: el('reg-name').value.trim(), email, phone: el('reg-phone').value.trim(), address: el('reg-address').value.trim(), password: el('reg-password').value, accountType: selectedPortal, termsAccepted: el('terms-checkbox').checked }, () => {
        el('register-form').reset(); el('login-identifier').value = email; switchAuthTab('login');
        message(selectedPortal === 'owner' ? 'Owner account created! Log in to complete your owner application.' : 'Account created! Log in to book your first ride.'); el('login-password').focus();
    });
});
el('login-form').addEventListener('submit', event => {
    event.preventDefault(); if (!selectedPortal) return;
    const identifier = el('login-identifier').value.trim().toLowerCase();
    void submit(event.currentTarget, 'login', { ...(identifier.includes('@') ? { email: identifier } : { phone: identifier }), password: el('login-password').value, portal: selectedPortal }, data => {
        localStorage.setItem('user', JSON.stringify(data));
        location.assign(data.role === 'admin' ? 'admin.html' : data.accountType === 'owner' || ['approved', 'pending'].includes(data.ownerStatus) ? 'partner.html' : 'dashboard.html');
    });
});
const params = new URLSearchParams(location.search);
if (portals[params.get('role')]) choosePortal(params.get('role'), params.get('mode') === 'login' ? 'login' : 'register');
