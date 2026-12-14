'use strict';

(() => {
  const body = document.body;
  if (!body || body.dataset.rbLayoutReady === 'true') return;

  const page = location.pathname.split('/').pop().toLowerCase() || 'index.html';
  const pageKey = page.replace(/\.html$/, '') || 'index';
  const protectedPages = new Set([
    'account.html', 'add-bike.html', 'admin.html', 'booking-details.html',
    'dashboard.html', 'listing-receipt.html', 'partner.html', 'receipt.html',
    'ride-sharing.html', 'subscriptions.html'
  ]);
  const rawSession = (() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { localStorage.removeItem('user'); return null; }
  })();
  const session = rawSession?.token ? rawSession : null;
  const role = session?.role === 'admin' || session?.portal === 'admin'
    ? 'admin'
    : session?.accountType === 'owner' || session?.portal === 'partner' || ['pending', 'approved'].includes(session?.ownerStatus)
      ? 'partner'
      : 'rider';
  const isPrivate = protectedPages.has(page) || (page === 'bikes.html' && Boolean(session));
  const roleLabel = role === 'admin' ? 'Admin' : role === 'partner' ? 'Bike Owner' : 'User';
  const displayName = String(session?.fullname || session?.name || roleLabel);
  const initial = [...displayName.trim()][0]?.toLocaleUpperCase() || 'R';
  const pageTitle = document.title.split(/[—|]/)[0].trim() || 'RBikes';
  const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

  const icons = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    bike: '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="m6 17 4-8 4 8H6m4-8h4l2 3m-7-3H7m8 8h3"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H12a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3"/>',
    membership: '<path d="m12 3 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9z"/>',
    profile: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.2 3-5 7-5s6.3 1.8 7 5"/>',
    fleet: '<path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h4"/>',
    bookings: '<path d="M5 4h14v17l-7-4-7 4zM8 8h8M8 12h8"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5m1-11a3 3 0 0 1 0 6m2 0c2.4.4 3.8 2 4 4"/>',
    review: '<path d="M4 5h16v14H4zM8 10l2.5 2.5L16 7"/>',
    logout: '<path d="M10 4H5v16h5m4-4 4-4-4-4m4 4H9"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.2 3-5 7-5s6.3 1.8 7 5"/>',
    seat: '<path d="M7 4v8h10V4M7 12v3a3 3 0 0 0 3 3h7m-11 0v2m11-2v2"/>',
    phone: '<path d="M7 3h10v18H7zM10 6h4m-2 12h.01"/>',
    message: '<path d="M4 5h16v12h-9l-5 4zM8 9h8m-8 4h5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    spark: '<path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8z"/>'
  };

  const icon = (name, label = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${label ? ` role="img" aria-label="${label}"` : ''}>${icons[name] || icons.spark}</svg>`;
  const element = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.innerHTML = content;
    return node;
  };
  const roleHome = role === 'admin' ? 'admin.html' : role === 'partner' ? 'partner.html' : 'dashboard.html';

  function logout() {
    if (typeof window.RBikeLogout === 'function') return window.RBikeLogout();
    localStorage.removeItem('user');
    sessionStorage.clear();
    location.replace('index.html');
  }

  function publicNav() {
    const nav = element('nav', 'rb-public-nav');
    nav.id = 'navbar';
    nav.setAttribute('aria-label', 'Main navigation');
    nav.innerHTML = `
      <a class="rb-brand" href="index.html" aria-label="RBikes home"><img src="Rbikes_Logo.png" alt="RBikes" class="rb-brand-logo" style="width:44px;height:44px;border-radius:8px;object-fit:contain;"><span>RB<span class="rb-brand-accent">ikes</span></span></a>
      <div class="rb-public-links">
        <a href="index.html">Home</a><a href="bikes.html">Find a bike</a><a href="ride-sharing.html">Ride sharing</a><a href="subscriptions.html">Memberships</a>
      </div>
      <div class="rb-nav-actions">
        <a class="rb-button" id="login-btn" href="auth.html?mode=login"${session ? ' hidden' : ''}>Login</a>
        <a class="rb-button rb-button--secondary" id="dashboard-link" href="${roleHome}"${session ? '' : ' hidden'}>Dashboard</a>
        <button class="rb-button rb-button--ghost" id="logoutBtn" type="button"${session ? '' : ' hidden'}>Log out</button>
      </div>`;
    nav.querySelector('#logoutBtn').addEventListener('click', logout);
    return nav;
  }

  function roleItems() {
    if (role === 'admin') return [
      ['Overview', 'admin.html', 'home', 'overview'], ['Bike Owner applications', 'admin.html', 'review', 'owners'],
      ['Bookings', 'admin.html', 'bookings', 'bookings'], ['Bike review', 'admin.html', 'bike', 'pending-bikes'],
      ['Ride sharing', 'admin.html', 'route', 'rides'], ['Join approvals', 'admin.html', 'review', 'join-approvals'],
      ['Inventory', 'admin.html', 'fleet', 'bikes'], ['Users', 'admin.html', 'users', 'users'], ['Memberships', 'subscriptions.html', 'membership']
    ];
    if (role === 'partner') return [
      ['Overview', 'partner.html', 'home'], ['My bikes', 'partner.html#inventory', 'fleet'],
      ['Add a bike', 'add-bike.html', 'bike'], ['Rental bookings', 'partner.html#rentals', 'bookings'],
      ['Ride sharing', 'ride-sharing.html', 'route'],
      ...(session?.ownerStatus === 'approved' ? [['Offer a Ride', 'ride-sharing.html?tab=offer', 'plus']] : []),
      ['Memberships', 'subscriptions.html', 'membership'], ['My account', 'account.html', 'profile']
    ];
    return [
      ['Overview', 'dashboard.html', 'home'], ['Find a bike', 'bikes.html', 'search'],
      ['Ride sharing', 'ride-sharing.html', 'route'], ['Memberships', 'subscriptions.html', 'membership'],
      ['Profile', 'account.html', 'profile']
    ];
  }

  function dashboardShell(nodes) {
    const shell = element('div', 'rb-app-shell');
    const sidebar = element('aside', 'rb-sidebar workspace-sidebar sidebar');
    sidebar.setAttribute('aria-label', `${roleLabel} navigation`);
    const items = roleItems();
    const navItems = items.map(([label, href, iconName, section]) => {
      const current = href.split('#')[0] === page;
      if (role === 'admin' && section) return `<button type="button" class="menu-item${current && section === 'overview' ? ' active' : ''}" data-admin-section="${section}">${icon(iconName)}<span>${label}</span></button>`;
      return `<a href="${href}"${current ? ' class="active" aria-current="page"' : ''}>${icon(iconName)}<span>${label}</span></a>`;
    }).join('');
    sidebar.innerHTML = `
      <a class="rb-brand" href="${roleHome}"><img src="Rbikes_Logo.png" alt="RBikes" class="rb-brand-logo" style="width:44px;height:44px;border-radius:8px;object-fit:contain;"><span>RB<span class="rb-brand-accent">ikes</span></span></a>
      <span class="rb-sidebar-label">${role === 'admin' ? 'Platform' : role === 'partner' ? 'Bike Owner space' : 'User space'}</span>
      <nav class="rb-sidebar-nav sidebar-menu" aria-label="Workspace">${navItems}</nav>
      <div class="rb-sidebar-bottom">
      <div class="rb-sidebar-user"><span class="rb-avatar" aria-label="${escapeHTML(initial)}">${escapeHTML(initial)}</span><span class="rb-sidebar-user-copy"><strong>${escapeHTML(displayName)}</strong><small>${roleLabel}</small></span></div>
        <button class="rb-sidebar-logout" type="button">${icon('logout')}<span>Log out</span></button>
      </div>`;
    sidebar.querySelector('.rb-sidebar-logout').addEventListener('click', logout);
    sidebar.querySelectorAll('[data-admin-section]').forEach(button => button.addEventListener('click', () => {
      if (typeof window.showSection === 'function') window.showSection(button.dataset.adminSection);
      sidebar.querySelectorAll('.menu-item').forEach(item => item.classList.toggle('active', item === button));
    }));

    const main = element('div', 'rb-shell-main');
    const topbar = element('header', 'rb-topbar');
    topbar.innerHTML = `
      <button class="rb-menu-toggle rb-button rb-button--secondary" type="button" aria-label="Open navigation" aria-expanded="false" data-rb-menu>${icon('menu')}</button>
      <h1 class="rb-topbar-title">${pageTitle}</h1>
      <div class="rb-topbar-user"><span>${escapeHTML(displayName)}</span><a class="rb-avatar" href="account.html" aria-label="Open account">${escapeHTML(initial)}</a></div>`;
    const pageContent = element('div', 'rb-page-content');
    nodes.forEach(node => pageContent.append(node));
    main.append(topbar, pageContent);
    const overlay = element('button', 'rb-shell-overlay');
    overlay.type = 'button';
    overlay.setAttribute('aria-label', 'Close navigation');
    shell.append(sidebar, main, overlay);
    const toggle = topbar.querySelector('[data-rb-menu]');
    const closeMenu = () => {
      sidebar.classList.remove('is-open'); overlay.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open navigation');
      document.documentElement.classList.remove('rb-menu-open');
    };
    toggle.addEventListener('click', () => {
      const open = !sidebar.classList.contains('is-open');
      sidebar.classList.toggle('is-open', open); overlay.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      document.documentElement.classList.toggle('rb-menu-open', open);
    });
    overlay.addEventListener('click', closeMenu);
    sidebar.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    body.append(shell);
    return shell;
  }

  function publicLayout(nodes) {
    body.append(publicNav());
    const content = element('div', 'rb-public-content');
    nodes.forEach(node => content.append(node));
    body.append(content);
    const footer = element('footer', 'rb-public-footer');
    footer.innerHTML = `<div class="rb-footer-inner"><div><a class="rb-brand" href="index.html"><img src="Rbikes_Logo.png" alt="RBikes" class="rb-brand-logo" style="width:44px;height:44px;border-radius:8px;object-fit:contain;"><span>RB<span class="rb-brand-accent">ikes</span></span></a><p>Simple rides. A more connected city.</p></div><div class="rb-footer-links"><a href="bikes.html">Find a bike</a><a href="ride-sharing.html">Ride sharing</a><a href="terms-user.html">User terms</a><a href="terms-owner.html">Bike Owner terms</a></div><small>© ${new Date().getFullYear()} RBikes</small></div>`;
    body.append(footer);
  }

  const legacyShellSelectors = new Set([
    'navbar', 'site-nav', 'public-navbar', 'rs-nav', 'membership-nav',
    'workspace-sidebar', 'partner-sidebar', 'sidebar', 'mobile-top'
  ]);
  const preservedScripts = [...body.querySelectorAll(':scope > script')];
  const legacyNodes = [...body.children].filter(node => {
    if (node.matches('script')) return true;
    if (node.matches('input#sidebar-toggle, label[for="sidebar-toggle"]')) return true;
    if (node.tagName === 'FOOTER') return true;
    return node.tagName === 'NAV' || node.tagName === 'ASIDE' || [...legacyShellSelectors].some(className => node.classList.contains(className)) || node.classList.contains('sidebar-toggle-btn');
  });
  const adminToggle = body.querySelector(':scope > #sidebar-toggle');
  const pageNodes = [...body.children].filter(node => !legacyNodes.includes(node));
  legacyNodes.forEach(node => node.remove());
  if (adminToggle) {
    adminToggle.hidden = true;
    body.append(adminToggle);
  }

  body.dataset.rbLayoutReady = 'true';
  body.dataset.rbLayout = isPrivate ? 'dashboard' : 'public';
  body.dataset.rbPage = pageKey;
  body.dataset.rbRole = role;
  body.classList.add('rb-design-system');

  if (isPrivate) dashboardShell(pageNodes);
  else publicLayout(pageNodes);

  // Keep page scripts at the end of the body after the shared shell.
  preservedScripts.forEach(script => body.append(script));

  if (pageKey === 'index') {
    body.querySelectorAll('main > section, .homepage-section').forEach(section => section.classList.add('rb-reveal'));
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
      }), { threshold: 0.12 });
      body.querySelectorAll('.rb-reveal').forEach(section => observer.observe(section));
    } else body.querySelectorAll('.rb-reveal').forEach(section => section.classList.add('is-visible'));
  }

  const iconClassMap = [
    ['fa-clock', 'clock'], ['fa-motorcycle', 'bike'], ['fa-user', 'user'], ['fa-chair', 'seat'],
    ['fa-phone', 'phone'], ['fa-whatsapp', 'message'], ['fa-check-circle', 'check'], ['fa-check', 'check'],
    ['fa-info-circle', 'info'], ['fa-calendar', 'calendar'], ['fa-map-marker', 'pin'], ['fa-map-marker-alt', 'pin'],
    ['fa-search', 'search'], ['fa-times', 'close'], ['fa-close', 'close']
  ];
  body.querySelectorAll('i[class*="fa-"]').forEach(oldIcon => {
    const classes = oldIcon.className;
    const found = iconClassMap.find(([legacy]) => classes.includes(legacy));
    const replacement = document.createElement('span');
    replacement.className = `rb-inline-icon ${oldIcon.className}`;
    replacement.innerHTML = icon(found?.[1] || 'spark');
    replacement.setAttribute('aria-hidden', 'true');
    oldIcon.replaceWith(replacement);
  });

  window.RBikeUI = {
    icon(name) { const holder = document.createElement('span'); holder.innerHTML = icon(name); return holder.firstElementChild; },
    avatar(name = '') { const avatar = document.createElement('span'); avatar.className = 'rb-avatar'; avatar.textContent = [...String(name).trim()][0]?.toLocaleUpperCase() || 'R'; return avatar; },
    statusPill(label, tone = 'neutral') { const pill = document.createElement('span'); pill.className = 'rb-status-pill'; pill.dataset.tone = tone; pill.textContent = label; return pill; },
    sectionHeader(eyebrow, title, action) {
      const header = document.createElement('header'); header.className = 'rb-section-header';
      const copy = document.createElement('div');
      const overline = document.createElement('span'); overline.className = 'rb-section-header__eyebrow'; overline.textContent = eyebrow;
      const heading = document.createElement('h2'); heading.className = 'rb-section-header__title'; heading.textContent = title;
      copy.append(overline, heading); header.append(copy);
      if (action) header.append(action);
      return header;
    },
    emptyState(title, text, action) {
      const state = document.createElement('section'); state.className = 'rb-empty-state';
      const symbol = document.createElement('span'); symbol.className = 'rb-empty-state__icon'; symbol.append(this.icon('spark'));
      const heading = document.createElement('h3'); heading.className = 'rb-empty-state__title'; heading.textContent = title;
      const copy = document.createElement('p'); copy.className = 'rb-empty-state__text'; copy.textContent = text;
      state.append(symbol, heading, copy); if (action) state.append(action); return state;
    },
    toast(message, tone = 'info') {
      let toast = document.querySelector('.rb-toast');
      if (!toast) { toast = document.createElement('div'); toast.className = 'rb-toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); document.body.append(toast); }
      toast.dataset.tone = tone; toast.textContent = message; toast.hidden = false;
      clearTimeout(toast._timer); toast._timer = setTimeout(() => { toast.hidden = true; }, 3200);
      return toast;
    }
  };
})();
