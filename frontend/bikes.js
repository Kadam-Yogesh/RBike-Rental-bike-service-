const API_BASE_URL = window.location.origin;
const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);

let allBikes = [];

document.addEventListener('DOMContentLoaded', () => {
    const stateStyle = document.createElement('style');
    stateStyle.textContent = '.bike-skeleton{height:330px;border-radius:18px;background:linear-gradient(90deg,#f1f5f2 25%,#e2ebe4 37%,#f1f5f2 63%);background-size:400% 100%;animation:bikeSkeleton 1.4s ease infinite}@keyframes bikeSkeleton{0%{background-position:100% 0}100%{background-position:-100% 0}}.empty-state{grid-column:1/-1;text-align:center;padding:3rem;color:#637a6b;background:#f8fbf8;border:1px dashed #c9ded0;border-radius:18px}';
    document.head.appendChild(stateStyle);
    const grid = document.getElementById('bike-grid');
    if (grid) grid.innerHTML = '<div class="bike-skeleton" aria-label="Loading bikes"></div><div class="bike-skeleton" aria-hidden="true"></div><div class="bike-skeleton" aria-hidden="true"></div>';
    
    fetchBikes();

    // Filtering logic
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const category = btn.innerText.trim();
            filterBikes(category);
        });
    });
});

async function fetchBikes() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/bikes`);
        if (!res.ok) throw new Error('Failed to fetch bikes');
        allBikes = await res.json();
        if (!allBikes.length) {
            document.getElementById('bike-grid').innerHTML = '<div class="empty-state" role="status">No approved bikes are available right now. Please check again soon.</div>';
            return;
        }
        renderBikes(allBikes);
    } catch (err) {
        console.error('Fetch bikes error:', err);
        const grid = document.getElementById('bike-grid');
        if (grid) grid.innerHTML = '<div style="text-align:center; grid-column: 1/-1; padding: 3rem; color: #ff5722;">Error loading bikes. Please ensure the backend server is running.</div>';
    }
}

function normalizeBikeImage(url) {
    let value = String(url || '').trim().replace(/\\/g, '/');
    if (!value) return '';
    value = value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/(?:bike-photos|uploads\/bikes)\/.+)$/i, '$1');
    if (/^\/?uploads\/bikes\/([^/?#]+)$/i.test(value)) return `/bike-photos/${value.replace(/^\/?uploads\/bikes\//i, '')}`;
    if (/^bike-photos\/([^/?#]+)$/i.test(value)) return `/${value}`;
    return value;
}

function renderBikes(bikes) {
    const grid = document.getElementById('bike-grid');
    if (!bikes.length) {
        grid.innerHTML = '<div class="empty-state" role="status">No bikes match this category. Try another filter.</div>';
        return;
    }
    grid.innerHTML = bikes.map(bike => `
        <div class="bike-card">
            <div class="bike-image">
                <div class="bike-tag">${bike.category}</div>
                <img src="${normalizeBikeImage(bike.imageUrl)}" alt="${bike.title}" referrerpolicy="no-referrer">
            </div>
            <div class="bike-info">
                <h3 class="bike-title">${bike.title}</h3>
                <div class="bike-specs">
                    <span>${bike.specs.feature1}</span>
                    <span>${bike.specs.feature2}</span>
                </div>
                <div class="bike-location" style="font-size: 0.8rem; color: #94a3b8; margin: 0.3rem 0; display: flex; align-items: center; gap: 4px;">
                    <span>📍</span> ${bike.location || 'Pune City'}
                </div>
                <div class="bike-footer">
                    <div class="bike-price">₹${bike.pricing.hourly.toFixed(2)} <span>/hour</span></div>
                    <button onclick="openModal('${bike._id}')" class="btn btn-outline" style="padding: 0.5rem 1.2rem; font-size: 0.9rem; cursor:pointer;">Book Now</button>
                </div>
            </div>
        </div>
    `).join('');
    grid.querySelectorAll('img').forEach(image => image.addEventListener('error', () => {
        image.onerror = null;
        image.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"%3E%3Crect width="320" height="200" fill="%23e3f3e7"/%3E%3Ctext x="160" y="105" text-anchor="middle" fill="%2308733e" font-family="Arial" font-size="20"%3ERBike%3C/text%3E%3C/svg%3E';
    }));
}

function filterBikes(category) {
    if (category === 'All Bikes') {
        renderBikes(allBikes);
    } else {
        // Map UI labels to backend enums if they differ
        const catMap = {
            'City Cruisers': 'City',
            'Mountain': 'Mountain',
            'Electric (e-Bikes)': 'Electric',
            'Road': 'Road'
        };
        const searchCat = catMap[category] || category;
        const filtered = allBikes.filter(b => b.category === searchCat);
        renderBikes(filtered);
    }
}

function openModal(id) {
    const bike = allBikes.find(b => b._id === id);
    if (!bike) return;

    // Populate Modal Info
    document.getElementById('modal-bike-image').src = bike.imageUrl;
    document.getElementById('modal-bike-category').innerText = bike.category;
    document.getElementById('modal-bike-title').innerText = bike.title;
    document.getElementById('modal-bike-location').innerText = `Location: ${bike.location || 'Pune City'}`;
    document.getElementById('modal-bike-specs').innerText = `${bike.specs.feature1} | ${bike.specs.feature2}`;
    
    // Populate Owner Info (with fallbacks)
    document.getElementById('modal-owner-name').innerText = `Owner: ${bike.owner ? bike.owner.fullname : 'RBike Fleet'}`;
    document.getElementById('modal-owner-contact').innerText = 'Bike Owner contact';
    
    const addressEl = document.getElementById('modal-owner-address');
    if (false) {
        addressEl.innerText = `📍 ${bike.owner.address}`;
        addressEl.style.display = 'block';
    } else {
        addressEl.style.display = 'none';
    }

    // Populate Pricing
    document.getElementById('p-hourly').innerText = `₹${bike.pricing.hourly.toFixed(2)}`;
    document.getElementById('p-daily').innerText = `₹${bike.pricing.daily.toFixed(2)}`;
    document.getElementById('p-weekly').innerText = `₹${bike.pricing.weekly.toFixed(2)}`;
    document.getElementById('p-monthly').innerText = `₹${bike.pricing.monthly.toFixed(2)}`;

    // Reset duration and checkbox
    document.getElementById('modal-duration').value = 1;
    document.getElementById('booking-policy-checkbox').checked = false;

    // Show Modal
    const modal = document.getElementById('bike-modal');
    modal.style.display = 'flex';

    // Set up booking button
    const bookBtn = document.getElementById('modal-book-btn');
    bookBtn.onclick = () => handleBooking(bike._id);
}

function closeModal() {
    document.getElementById('bike-modal').style.display = 'none';
}

// Close modal when clicking overlay
window.onclick = function(event) {
    const modal = document.getElementById('bike-modal');
    if (event.target == modal) {
        closeModal();
    }
}

async function handleBooking(bikeId) {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;
    
    if (!user || !user.token) {
        alert('Please login to book a bike');
        window.location.href = 'auth.html';
        return;
    }

    const pricingType = document.querySelector('input[name="pricingType"]:checked').value;
    const duration = document.getElementById('modal-duration').value;
    const policyChecked = document.getElementById('booking-policy-checkbox').checked;

    // --- BEST PRACTICE: Validation before redirection ---
    if (!policyChecked) {
        alert('Please read and agree to the Privacy Policy & User Terms before booking.');
        return;
    }

    // Redirect to Booking Details page instead of direct API call
    const params = new URLSearchParams({
        bikeId,
        pricingType,
        duration
    });
    
    window.location.href = `booking-details.html?${params.toString()}`;
}
