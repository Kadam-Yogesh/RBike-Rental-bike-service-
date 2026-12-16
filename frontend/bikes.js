(() => {
    const API_BASE_URL = window.location.origin;
    if (!document.querySelector('script[src="theme-loader.js"]')) {
        const theme = document.createElement('script');
        theme.src = 'theme-loader.js';
        document.head.appendChild(theme);
    }

    let allBikes = [];
    let selectedCategory = 'all';

    const FALLBACK_SVG =
        'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"%3E%3Crect width="320" height="200" rx="16" fill="%23EDF7F0"/%3E%3Cg fill="none" stroke="%230E7A45" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"%3E%3Ccircle cx="94" cy="151" r="25"/%3E%3Ccircle cx="215" cy="151" r="25"/%3E%3Cpath d="m94 151 42-57 38 57m-38-57h42l37 57m-79-57h-25m25 0 11-20h19"/%3E%3C/g%3E%3Ctext x="160" y="34" text-anchor="middle" fill="%230B2E22" font-family="Inter,Arial,sans-serif" font-size="16" font-weight="700"%3ERBike%3C/text%3E%3C/svg%3E';

    const escapeHtml = value =>
        String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));

    function normalizeBikeImage(url) {
        let value = String(url || '').trim().replace(/\\/g, '/');
        if (!value) return '';
        value = value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/(?:bike-photos|uploads\/bikes)\/.+)$/i, '$1');
        if (/^\/?uploads\/bikes\/([^/?#]+)$/i.test(value)) return `/bike-photos/${value.replace(/^\/?uploads\/bikes\//i, '')}`;
        if (/^bike-photos\/([^/?#]+)$/i.test(value)) return `/${value}`;
        return value;
    }

    function setCountLabel(text) {
        const countEl = document.getElementById('bikes-count');
        if (countEl) countEl.textContent = text;
    }

    function renderSkeletons(grid) {
        grid.innerHTML =
            '<div class="bike-skeleton" aria-label="Loading bikes"></div>' +
            '<div class="bike-skeleton" aria-hidden="true"></div>' +
            '<div class="bike-skeleton" aria-hidden="true"></div>';
        setCountLabel('Loading available bikes...');
    }

    function applyCategory(category) {
        selectedCategory = category || 'all';
        const filterBtns = document.querySelectorAll('.filter-btn');
        filterBtns.forEach(btn => {
            const btnCat = btn.dataset.category || btn.textContent.trim();
            const active = btnCat.toLowerCase() === selectedCategory.toLowerCase();
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        const catMap = {
            'all bikes': 'all',
            all: 'all',
            'city cruisers': 'city',
            city: 'city',
            mountain: 'mountain',
            'electric (e-bikes)': 'electric',
            electric: 'electric',
            road: 'road',
        };
        const target = catMap[selectedCategory.toLowerCase()] || selectedCategory.toLowerCase();
        const filtered = target === 'all'
            ? allBikes
            : allBikes.filter(b => String(b.category || '').trim().toLowerCase() === target);
        renderBikes(filtered);
    }

    async function fetchBikes() {
        const grid = document.getElementById('bike-grid');
        if (grid) renderSkeletons(grid);
        try {
            const res = await fetch(`${API_BASE_URL}/api/bikes`);
            if (!res.ok) throw new Error('Failed to fetch bikes');
            const payload = await res.json();
            allBikes = Array.isArray(payload) ? payload.filter(b => b && b.isAvailable !== false) : [];
            if (!allBikes.length) {
                setCountLabel('0 bikes available');
                if (grid) {
                    grid.innerHTML = '<div class="empty-state" role="status">No approved bikes are available right now. Please check again soon.</div>';
                }
                return;
            }
            applyCategory(selectedCategory);
        } catch (err) {
            console.error('Fetch bikes error:', err);
            setCountLabel('');
            if (grid) {
                grid.innerHTML = '<div class="empty-state" role="status"><p>Could not load bikes right now.</p><button type="button" id="retry-bikes-btn">Try again</button></div>';
                document.getElementById('retry-bikes-btn')?.addEventListener('click', () => void fetchBikes());
            }
        }
    }

    function renderBikes(bikes) {
        const grid = document.getElementById('bike-grid');
        if (!grid) return;

        if (!bikes.length) {
            setCountLabel('0 bikes match this category');
            grid.innerHTML = '<div class="empty-state" role="status"><p>No bikes match this category. Try another filter.</p><button type="button" id="reset-filter-btn">Show All Bikes</button></div>';
            document.getElementById('reset-filter-btn')?.addEventListener('click', () => applyCategory('all'));
            return;
        }

        setCountLabel(`Showing ${bikes.length} ${bikes.length === 1 ? 'bike' : 'bikes'}`);
        grid.innerHTML = bikes.map(bike => {
            const imgSrc = normalizeBikeImage(bike.imageUrl) || FALLBACK_SVG;
            const hourly = Number(bike.pricing?.hourly || 0);
            const feature1 = bike.specs?.feature1 || 'Verified condition';
            const feature2 = bike.specs?.feature2 || bike.details?.transmission || 'Ready to ride';
            const id = escapeHtml(bike._id);
            return `
            <div class="bike-card">
                <div class="bike-image">
                    <div class="bike-tag">${escapeHtml(bike.category || 'Bike')}</div>
                    <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(bike.title || 'RBikes')}" referrerpolicy="no-referrer">
                </div>
                <div class="bike-info">
                    <h3 class="bike-title">${escapeHtml(bike.title || bike.model || 'RBikes')}</h3>
                    <div class="bike-specs">
                        <span>${escapeHtml(feature1)}</span>
                        <span>${escapeHtml(feature2)}</span>
                    </div>
                    <div class="bike-location" style="font-size: 0.85rem; color: #5c6f64; margin: 0.35rem 0; display: flex; align-items: center; gap: 4px;">
                        <span>📍</span> ${escapeHtml(bike.location || 'Pune City')}
                    </div>
                    <div class="bike-footer">
                        <div class="bike-price">₹${hourly.toFixed(2)} <span>/hour</span></div>
                        <button type="button" data-book-bike-id="${id}" class="btn btn-outline" style="padding: 0.5rem 1.2rem; font-size: 0.9rem; cursor:pointer;">Book Now</button>
                    </div>
                </div>
            </div>`;
        }).join('');

        grid.querySelectorAll('img').forEach(image => {
            const applyFallback = () => {
                image.onerror = null;
                image.src = FALLBACK_SVG;
            };
            image.addEventListener('error', applyFallback);
            if (image.complete && image.naturalWidth === 0) applyFallback();
        });

        grid.querySelectorAll('[data-book-bike-id]').forEach(btn => {
            btn.addEventListener('click', () => openModal(btn.dataset.bookBikeId));
        });
    }

    function populateTimeDropdown(selectEl, defaultVal) {
        if (!selectEl || selectEl.options.length > 0) {
            if (selectEl && defaultVal) selectEl.value = defaultVal;
            return;
        }
        for (let h24 = 0; h24 < 24; h24++) {
            for (const m of [0, 15, 30, 45]) {
                const ampm = h24 >= 12 ? 'PM' : 'AM';
                const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
                const label = `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
                const opt = document.createElement('option');
                opt.value = label;
                opt.textContent = label;
                selectEl.appendChild(opt);
            }
        }
        if (defaultVal) selectEl.value = defaultVal;
    }

    function parseDateTime12h(dateStr, timeStr) {
        if (!dateStr || !timeStr) return null;
        const match = /^(\d{2}):(\d{2})\s(AM|PM)$/i.exec(timeStr.trim());
        if (!match) return null;
        let hour = Number(match[1]);
        const minute = Number(match[2]);
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hour !== 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
        const dt = new Date(`${dateStr}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`);
        return Number.isNaN(dt.getTime()) ? null : dt;
    }

    function computeDurationFromDates(pricingType, pickupDate, pickupTime, returnDate, returnTime) {
        const start = parseDateTime12h(pickupDate, pickupTime);
        const end = parseDateTime12h(returnDate, returnTime);
        if (!start || !end || end <= start) return 1;
        const diffHours = (end - start) / (1000 * 60 * 60);
        if (pricingType === 'hourly') return Math.max(1, Math.ceil(diffHours));
        if (pricingType === 'daily') return Math.max(1, Math.ceil(diffHours / 24));
        if (pricingType === 'weekly') return Math.max(1, Math.ceil(diffHours / (24 * 7)));
        if (pricingType === 'monthly') return Math.max(1, Math.ceil(diffHours / (24 * 30)));
        return 1;
    }

    function openModal(id) {
        const bike = allBikes.find(b => String(b._id) === String(id));
        if (!bike) return;

        const modalImg = document.getElementById('modal-bike-image');
        modalImg.onerror = () => { modalImg.onerror = null; modalImg.src = FALLBACK_SVG; };
        modalImg.setAttribute('referrerpolicy', 'no-referrer');
        modalImg.src = normalizeBikeImage(bike.imageUrl) || FALLBACK_SVG;

        document.getElementById('modal-bike-title').innerText = bike.title || bike.model || 'RBikes';
        document.getElementById('modal-owner-name').innerText = `Owner: ${bike.owner?.fullname || 'RBikes Fleet'}`;
        const availEl = document.getElementById('modal-availability');
        if (availEl) {
            const isAvail = bike.isAvailable !== false;
            availEl.innerText = isAvail ? 'Available for booking' : 'Currently unavailable';
            availEl.style.color = isAvail ? '#15803d' : '#b91c1c';
        }

        const fmtPrice = val => `₹${Number(val || 0).toLocaleString('en-IN')}`;
        document.getElementById('p-hourly').innerText = fmtPrice(bike.pricing?.hourly);
        document.getElementById('p-daily').innerText = fmtPrice(bike.pricing?.daily);
        document.getElementById('p-weekly').innerText = fmtPrice(bike.pricing?.weekly);
        document.getElementById('p-monthly').innerText = fmtPrice(bike.pricing?.monthly);

        const today = new Date();
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
        const toIsoDate = d => d.toISOString().slice(0, 10);
        const pickupDateEl = document.getElementById('modal-pickup-date');
        const returnDateEl = document.getElementById('modal-return-date');
        if (pickupDateEl) pickupDateEl.value = toIsoDate(today);
        if (returnDateEl) returnDateEl.value = toIsoDate(tomorrow);

        populateTimeDropdown(document.getElementById('modal-pickup-time'), '04:15 PM');
        populateTimeDropdown(document.getElementById('modal-return-time'), '04:15 PM');

        document.getElementById('booking-policy-checkbox').checked = false;

        const modal = document.getElementById('bike-modal');
        modal.style.display = 'flex';

        const bookBtn = document.getElementById('modal-book-btn');
        bookBtn.onclick = () => handleBooking(bike._id);
    }

    function closeModal() {
        const modal = document.getElementById('bike-modal');
        if (modal) modal.style.display = 'none';
    }

    async function handleBooking(bikeId) {
        const pricingInput = document.querySelector('input[name="pricingType"]:checked');
        const pricingType = pricingInput ? pricingInput.value : 'daily';
        const pickupDate = document.getElementById('modal-pickup-date')?.value || '';
        const pickupTime = document.getElementById('modal-pickup-time')?.value || '04:15 PM';
        const returnDate = document.getElementById('modal-return-date')?.value || '';
        const returnTime = document.getElementById('modal-return-time')?.value || '04:15 PM';

        const start = parseDateTime12h(pickupDate, pickupTime);
        const end = parseDateTime12h(returnDate, returnTime);
        if (!start || !end || end <= start) {
            alert('Return date and time must be after pickup date and time.');
            return;
        }

        const duration = computeDurationFromDates(pricingType, pickupDate, pickupTime, returnDate, returnTime);
        const params = new URLSearchParams({
            bikeId,
            pricingType,
            duration: String(duration),
            pickupDate,
            pickupTime,
            returnDate,
            returnTime
        });

        const userData = localStorage.getItem('user');
        let user = null;
        try { user = userData ? JSON.parse(userData) : null; } catch { user = null; }

        if (!user || !user.token) {
            window.location.href = `auth.html?return=${encodeURIComponent(`booking-details.html?${params.toString()}`)}`;
            return;
        }

        const policyChecked = document.getElementById('booking-policy-checkbox').checked;
        if (!policyChecked) {
            alert('Please read and agree to the Privacy Policy & User Terms before booking.');
            return;
        }

        window.location.href = `booking-details.html?${params.toString()}`;
    }

    window.openModal = openModal;
    window.closeModal = closeModal;

    document.addEventListener('DOMContentLoaded', () => {
        const stateStyle = document.createElement('style');
        stateStyle.textContent =
            '.bike-skeleton{height:330px;border-radius:18px;background:linear-gradient(90deg,#f1f5f2 25%,#e2ebe4 37%,#f1f5f2 63%);background-size:400% 100%;animation:bikeSkeleton 1.4s ease infinite}@keyframes bikeSkeleton{0%{background-position:100% 0}100%{background-position:-100% 0}}.empty-state{grid-column:1/-1;text-align:center;padding:3rem;color:#5c6f64;background:#ffffff;border:1px dashed #c9ded0;border-radius:18px;display:grid;gap:14px;justify-items:center}';
        document.head.appendChild(stateStyle);

        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const category = btn.dataset.category || btn.textContent.trim();
                applyCategory(category);
            });
        });

        window.addEventListener('click', event => {
            const modal = document.getElementById('bike-modal');
            if (event.target === modal) closeModal();
        });

        void fetchBikes();
    });
})();
