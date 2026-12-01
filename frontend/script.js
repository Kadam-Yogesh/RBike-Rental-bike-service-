const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);
// Wait for the entire HTML document to load
document.addEventListener("DOMContentLoaded", () => {
    
    // Select our navigation bar
    const navbar = document.getElementById("navbar");

    // Listen for the user scrolling the mouse wheel or swiping
    window.addEventListener("scroll", () => {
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
        loginBtn.innerText = "Dashboard";
        // Route to the correct dashboard based on role
        loginBtn.href = userData.role === 'admin' ? "admin.html"
            : userData.accountType === 'owner' || ['pending', 'approved'].includes(userData.ownerStatus) ? "partner.html" : "dashboard.html";
        loginBtn.style.background = "rgba(255, 87, 34, 0.2)";
        loginBtn.style.color = "#ff5722";
    }

});
