document.addEventListener('DOMContentLoaded', () => {
    const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);
    const navbar = document.getElementById('navbar');
    const loginButton = document.getElementById('login-btn');
    document.querySelector('.user-card')?.setAttribute('href', 'auth.html?role=rider&mode=register');
    document.querySelector('.owner-card')?.setAttribute('href', 'auth.html?role=partner&mode=register');
    window.addEventListener('scroll', () => navbar?.classList.toggle('scrolled', window.scrollY > 20), { passive: true });
    const storedUser = localStorage.getItem('user');
    if (!storedUser || !loginButton) return;
    try {
        const user = JSON.parse(storedUser);
        loginButton.innerHTML = 'Open dashboard <span aria-hidden="true">&#8599;</span>';
        loginButton.href = user.portal === 'admin' ? 'admin.html' : user.portal === 'partner' ? 'partner.html' : 'dashboard.html';
    } catch {
        localStorage.removeItem('user');
    }
});
