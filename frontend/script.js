const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);
// Wait for the entire HTML document to load
document.addEventListener("DOMContentLoaded", () => {
    
    // Select our navigation bar
    const navbar = document.getElementById("navbar");

    // Listen for the user scrolling the mouse wheel or swiping
    window.addEventListener("scroll", () => {
        if (!navbar) return;
        // If they scroll down more than 50 pixels...
        if (window.scrollY > 50) {
            navbar.classList.add("nav-scrolled"); // Add the frosted glass background
        } else {
            navbar.classList.remove("nav-scrolled"); // Make it transparent again
        }
    });

    // Handle Login State in Navbar
    const loginBtn = document.getElementById("login-btn");
    const user = localStorage.getItem('user');
    
    if (user && loginBtn) {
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
    }

});
