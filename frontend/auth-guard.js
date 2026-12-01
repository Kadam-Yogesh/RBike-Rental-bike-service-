'use strict';

// Shared page guard. The server is the source of truth; localStorage only supplies the token.
(() => {
    const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);
    const page = location.pathname.split('/').pop().toLowerCase();
    const allowedByPage = {
        'dashboard.html': ['rider'],
        'account.html': ['rider', 'partner'],
        'partner.html': ['partner', 'admin'],
        'add-bike.html': ['partner', 'admin'],
        'admin.html': ['admin'],
        'booking-details.html': ['rider'],
        'receipt.html': ['rider', 'partner', 'admin'],
        'listing-receipt.html': ['partner', 'admin'],
        'ride-sharing.html': ['rider', 'partner'],
        'subscriptions.html': ['rider', 'partner', 'admin']
    };
    const allowed = allowedByPage[page];
    if (!allowed) return;
    const stored = localStorage.getItem('user');
    if (!stored) return location.replace('auth.html?mode=login');
    let session;
    try { session = JSON.parse(stored); } catch { localStorage.removeItem('user'); return location.replace('auth.html?mode=login'); }
    if (!session?.token) { localStorage.removeItem('user'); return location.replace('auth.html?mode=login'); }

    fetch('/api/mobile/me', { headers: { Authorization: `Bearer ${session.token}` } })
        .then(async response => {
            if (!response.ok) throw new Error('Session expired');
            const user = await response.json();
            const portal = user.role === 'admin' ? 'admin' : user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus) ? 'partner' : 'rider';
            if (!allowed.includes(portal)) throw new Error('Wrong portal');
            localStorage.setItem('user', JSON.stringify({ ...session, ...user, portal }));
            document.documentElement.classList.add('auth-verified');
        })
        .catch(() => {
            localStorage.removeItem('user');
            location.replace(`auth.html?role=${allowed[0]}&mode=login`);
        });
})();

window.RBikeLogout = () => {
    localStorage.removeItem('user');
    sessionStorage.clear();
    location.replace('index.html');
};
