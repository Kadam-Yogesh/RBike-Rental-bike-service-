(() => {
    if (!document.querySelector('script[src="theme-loader.js"]')) {
        const theme = document.createElement('script');
        theme.src = 'theme-loader.js';
        document.head.appendChild(theme);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const navbar = document.getElementById('navbar');
        window.addEventListener('scroll', () => {
            if (!navbar) return;
            if (window.scrollY > 50) navbar.classList.add('nav-scrolled');
            else navbar.classList.remove('nav-scrolled');
        });

        const loginBtn = document.getElementById('login-btn');
        const user = localStorage.getItem('user');
        if (user && loginBtn) {
            try {
                const userData = JSON.parse(user);
                const dashboard = document.getElementById('dashboard-link');
                if (dashboard) {
                    dashboard.href = userData.role === 'admin' || userData.portal === 'admin' ? 'admin.html'
                        : userData.accountType === 'owner' || userData.portal === 'partner' || ['pending', 'approved'].includes(userData.ownerStatus) ? 'partner.html' : 'dashboard.html';
                    dashboard.hidden = false;
                }
                loginBtn.hidden = true;
                const logout = document.getElementById('logoutBtn');
                if (logout) logout.hidden = false;
            } catch { /* ignore malformed user */ }
        }
    });
})();
