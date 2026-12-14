'use strict';

const portals = {
    rider: { name: 'User', accountType: 'user', headline: 'Your next ride starts here.', description: 'Find a bike or shared ride that fits your day.', benefits: ['Browse available bikes', 'Book and track journeys', 'Manage payments and your profile'] },
    partner: { name: 'Bike Owner', accountType: 'owner', headline: 'Put your bike to work.', description: 'Manage your bikes, availability and rental requests.', benefits: ['Apply for Bike Owner access', 'Add bikes and manage listings', 'Track rental bookings'] },
    admin: { name: 'Admin', headline: 'Keep the community moving.', description: 'Your control center for a trusted riding community.', benefits: ['Review Bike Owner applications', 'Approve bikes and bookings', 'Manage users and platform activity'] }
};
let selectedPortal = null;
let busy = false;
const el = id => document.getElementById(id);

function message(value = '', error = false) {
    const node = el('auth-message');
    node.textContent = value;
    node.hidden = !value;
    node.classList.toggle('error', error);
}

function switchAuthTab(mode) {
    if (selectedPortal === 'admin') mode = 'login';
    document.querySelectorAll('.auth-tab').forEach(button => button.classList.toggle('active', button.dataset.mode === mode));
    el('login-form').classList.toggle('active', mode === 'login');
    el('register-form').classList.toggle('active', mode === 'register');
    const url = new URL(location.href);
    url.searchParams.set('mode', mode);
    history.replaceState(null, '', url);
}

function choosePortal(portal, mode = 'register') {
    if (busy || !portals[portal]) return;
    selectedPortal = portal;
    const data = portals[portal];
    document.querySelectorAll('[data-portal]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.portal === portal)));
    el('auth-workspace').className = `portal-workspace portal-${portal}`;
    el('auth-workspace').hidden = false;
    el('portal-intro').hidden = true;
    el('portal-label').textContent = `${data.name.toUpperCase()} PORTAL`;
    el('portal-headline').textContent = data.headline;
    el('portal-description').textContent = data.description;
    el('portal-benefits').replaceChildren(...data.benefits.map(value => { const li = document.createElement('li'); li.textContent = value; return li; }));
    el('login-heading').textContent = `${data.name} login`;
    el('register-heading').textContent = portal === 'partner' ? 'Create a Bike Owner account' : 'Create your User account';
    el('registration-description').textContent = portal === 'partner' ? 'Register first, then submit your Bike Owner application after login.' : 'Join RBikes to book bikes and shared rides.';
    el('auth-tabs').hidden = portal === 'admin';
    el('admin-help').hidden = portal !== 'admin';
    el('registration-terms').href = portal === 'partner' ? 'terms-owner.html' : 'terms-user.html';
    el('terms-checkbox').checked = false;
    message();
    const url = new URL(location.href);
    url.searchParams.set('role', portal);
    history.replaceState(null, '', url);
    switchAuthTab(portal === 'admin' ? 'login' : mode);
}

async function submit(form, path, payload, success) {
    if (busy) return;
    busy = true;
    const button = form.querySelector('[type="submit"]');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Please wait…';
    message();
    try {
        const response = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to continue. Please try again.');
        success(data);
    } catch (error) {
        message(error.message || 'Cannot connect. Please try again.', true);
    } finally {
        busy = false;
        button.disabled = false;
        button.textContent = label;
    }
}

document.querySelectorAll('[data-portal]').forEach(button => button.addEventListener('click', () => choosePortal(button.dataset.portal)));
document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { switchAuthTab(button.dataset.mode); message(); }));
const eyeSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOffSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

document.querySelectorAll('.password-toggle').forEach(button => button.addEventListener('click', () => {
    const input = el(button.dataset.target);
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    button.innerHTML = visible ? eyeSvg : eyeOffSvg;
    button.setAttribute('aria-label', `${visible ? 'Show' : 'Hide'} password`);
    button.setAttribute('aria-pressed', String(!visible));
}));

let emailVerified = false;
let verifiedEmail = '';

const setOtpStatus = (text, ok = false) => {
    const statusEl = el('otp-status');
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = ok ? '#15803d' : '#b91c1c';
};

el('reg-email').addEventListener('input', () => {
    const current = el('reg-email').value.trim().toLowerCase();
    if (current !== verifiedEmail) {
        emailVerified = false;
        verifiedEmail = '';
        setOtpStatus('');
    }
});

el('send-otp-btn').addEventListener('click', async () => {
    const email = el('reg-email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setOtpStatus('Enter a valid email address first.');
        return;
    }
    const btn = el('send-otp-btn');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
        const res = await fetch('/api/auth/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to send OTP');
        el('otp-group').style.display = 'block';
        setOtpStatus(data.message || 'OTP sent to your email.', true);
        el('reg-otp').focus();
    } catch (err) {
        setOtpStatus(err.message);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Resend OTP';
    }
});

el('verify-otp-btn').addEventListener('click', async () => {
    const email = el('reg-email').value.trim().toLowerCase();
    const otp = el('reg-otp').value.trim();
    if (!/^\d{6}$/.test(otp)) {
        setOtpStatus('Enter the 6-digit OTP.');
        return;
    }
    const btn = el('verify-otp-btn');
    btn.disabled = true;
    btn.textContent = 'Verifying...';
    try {
        const res = await fetch('/api/auth/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, otp })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Invalid OTP');
        emailVerified = true;
        verifiedEmail = email;
        el('otp-group').style.display = 'none';
        setOtpStatus('Email verified ✓', true);
    } catch (err) {
        setOtpStatus(err.message);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Verify OTP';
    }
});

el('register-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!selectedPortal || selectedPortal === 'admin') return;
    const email = el('reg-email').value.trim().toLowerCase();
    if (!emailVerified || verifiedEmail !== email) {
        message('Please verify your email with the OTP before creating an account.', true);
        return;
    }
    void submit(event.currentTarget, 'register', { fullname: el('reg-name').value.trim(), email, phone: el('reg-phone').value.trim(), address: el('reg-address').value.trim(), password: el('reg-password').value, accountType: portals[selectedPortal].accountType, termsAccepted: el('terms-checkbox').checked }, () => {
        el('register-form').reset();
        emailVerified = false;
        verifiedEmail = '';
        setOtpStatus('');
        el('otp-group').style.display = 'none';
        el('login-identifier').value = email;
        switchAuthTab('login');
        message(selectedPortal === 'partner' ? 'Bike Owner account created. Log in to submit your application.' : 'Account created. Log in to book your first ride.');
        el('login-password').focus();
    });
});

el('login-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!selectedPortal) return;
    const identifier = el('login-identifier').value.trim().toLowerCase();
    void submit(event.currentTarget, 'login', { ...(identifier.includes('@') ? { email: identifier } : { phone: identifier }), password: el('login-password').value, portal: selectedPortal }, data => {
        localStorage.setItem('user', JSON.stringify(data));
        const returnUrl = new URLSearchParams(location.search).get('return');
        const home = data.portal === 'admin' ? 'admin.html' : data.portal === 'partner' ? 'partner.html' : 'dashboard.html';
        location.replace(returnUrl && data.portal === 'rider' ? returnUrl : home);
    });
});

const params = new URLSearchParams(location.search);
const requestedPortal = params.get('role');
if (portals[requestedPortal]) choosePortal(requestedPortal, params.get('mode') === 'register' ? 'register' : 'login');
