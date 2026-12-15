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

async function submit(form, path, payload, success, onError) {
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
        if (!response.ok) {
            if (typeof onError === 'function') {
                onError(data);
                return;
            }
            throw new Error(data.message || 'Unable to continue. Please try again.');
        }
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
    let sentOk = false;
    try {
        const res = await fetch('/api/auth/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to send OTP');
        sentOk = true;
        el('otp-group').style.display = 'block';
        setOtpStatus(data.message || 'OTP sent to your email.', true);
        el('reg-otp').focus();
    } catch (err) {
        setOtpStatus(err.message);
    } finally {
        if (sentOk) {
            let remaining = 30;
            btn.textContent = `Resend (${remaining}s)`;
            const timer = setInterval(() => {
                remaining -= 1;
                if (remaining <= 0) {
                    clearInterval(timer);
                    btn.disabled = false;
                    btn.textContent = 'Resend OTP';
                } else {
                    btn.textContent = `Resend (${remaining}s)`;
                }
            }, 1000);
        } else {
            btn.disabled = false;
            btn.textContent = 'Resend OTP';
        }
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

const fieldErrorMap = {
    identifier: 'login-identifier',
    fullname: 'reg-name',
    email: 'reg-email',
    phone: 'reg-phone',
    password: 'reg-password',
    confirmPassword: 'reg-confirm-password',
    address: 'reg-address',
    terms: 'terms-checkbox'
};

const setFieldError = (inputId, text) => {
    const input = el(inputId);
    if (!input) return;
    const group = input.closest('.input-group, .checkbox-group') || input.parentElement;
    if (!group) return;
    let errEl = group.querySelector('.field-error');
    if (!errEl) {
        errEl = document.createElement('small');
        errEl.className = 'field-error';
        errEl.style.cssText = 'color:#dc2626;font-size:0.8125rem;margin-top:4px;display:block;';
        group.appendChild(errEl);
    }
    errEl.textContent = text;
};

const clearFieldError = (inputId) => {
    const input = el(inputId);
    if (!input) return;
    const group = input.closest('.input-group, .checkbox-group') || input.parentElement;
    const errEl = group?.querySelector('.field-error');
    if (errEl) errEl.remove();
};

const clearAllFieldErrors = (formEl) => {
    formEl?.querySelectorAll('.field-error').forEach(node => node.remove());
};

['login-identifier', 'login-password', 'reg-name', 'reg-email', 'reg-phone', 'reg-address', 'reg-password', 'reg-confirm-password', 'terms-checkbox'].forEach(id => {
    const node = el(id);
    if (!node) return;
    const evt = node.type === 'checkbox' ? 'change' : 'input';
    node.addEventListener(evt, () => clearFieldError(id));
});

el('register-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!selectedPortal || selectedPortal === 'admin') return;
    clearAllFieldErrors(event.currentTarget);
    message('');

    const fullname = el('reg-name').value.trim();
    const email = el('reg-email').value.trim().toLowerCase();
    const phone = el('reg-phone').value.trim();
    const address = el('reg-address').value.trim();
    const password = el('reg-password').value;
    const confirmPassword = el('reg-confirm-password').value;
    const termsAccepted = el('terms-checkbox').checked;

    let hasError = false;
    if (fullname.length < 2) {
        setFieldError('reg-name', 'Please enter your full name (at least 2 characters).');
        hasError = true;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError('reg-email', 'Please enter a valid email address.');
        hasError = true;
    }
    if (!/^[0-9]{10}$/.test(phone)) {
        setFieldError('reg-phone', 'Please enter a valid 10-digit mobile number.');
        hasError = true;
    }
    if (!address) {
        setFieldError('reg-address', 'Please enter your address.');
        hasError = true;
    }
    if (password.length < 6 || password.length > 128) {
        setFieldError('reg-password', 'Password must contain at least 6 characters');
        hasError = true;
    }
    if (password !== confirmPassword) {
        setFieldError('reg-confirm-password', 'Passwords do not match.');
        hasError = true;
    }
    if (!termsAccepted) {
        setFieldError('terms-checkbox', 'Terms and Conditions must be accepted.');
        hasError = true;
    }
    if (hasError) return;

    if (!emailVerified || verifiedEmail !== email) {
        setFieldError('reg-email', 'Please verify your email with the OTP before creating an account.');
        return;
    }

    void submit(event.currentTarget, 'register', { fullname, email, phone, address: el('reg-address').value.trim(), password, confirmPassword, accountType: portals[selectedPortal].accountType, termsAccepted }, () => {
        el('register-form').reset();
        emailVerified = false;
        verifiedEmail = '';
        setOtpStatus('');
        el('otp-group').style.display = 'none';
        el('login-identifier').value = email;
        switchAuthTab('login');
        message(selectedPortal === 'partner' ? 'Bike Owner account created. Log in to submit your application.' : 'Account created. Log in to book your first ride.');
        el('login-password').focus();
    }, data => {
        const targetId = data?.field && fieldErrorMap[data.field];
        if (targetId) setFieldError(targetId, data.message);
        else message(data?.message || 'Registration failed.', true);
    });
});

el('login-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!selectedPortal) return;
    clearAllFieldErrors(event.currentTarget);
    message('');

    const identifier = el('login-identifier').value.trim().toLowerCase();
    const password = el('login-password').value;

    if (!identifier || !password) {
        if (!identifier) setFieldError('login-identifier', 'Please enter all required fields.');
        if (!password) setFieldError('login-password', 'Please enter all required fields.');
        return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    const isPhone = /^[0-9]{10}$/.test(identifier);
    if (!isEmail && !isPhone) {
        setFieldError('login-identifier', 'Please enter a valid email address or mobile number.');
        return;
    }

    void submit(event.currentTarget, 'login', { ...(isEmail ? { email: identifier } : { phone: identifier }), password, portal: selectedPortal }, data => {
        localStorage.setItem('user', JSON.stringify(data));
        const returnUrl = new URLSearchParams(location.search).get('return');
        const home = data.portal === 'admin' ? 'admin.html' : data.portal === 'partner' ? 'partner.html' : 'dashboard.html';
        location.replace(returnUrl && data.portal === 'rider' ? returnUrl : home);
    }, data => {
        const targetId = data?.field && fieldErrorMap[data.field];
        if (targetId) setFieldError(targetId, data.message);
        else message(data?.message || 'Incorrect email/mobile number or password.', true);
    });
});

const params = new URLSearchParams(location.search);
const requestedPortal = params.get('role');
if (portals[requestedPortal]) choosePortal(requestedPortal, params.get('mode') === 'register' ? 'register' : 'login');
