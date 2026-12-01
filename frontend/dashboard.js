const DEMO_BIKES = [
    { _id: 'demo-activa', title: 'Honda Activa 6G', model: 'Activa 6G', category: 'City', imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', location: 'Alandi, Pune', owner: { fullname: 'Aarav Kulkarni' }, specs: { feature1: '110cc · Automatic', feature2: 'Helmet included' }, pricing: { hourly: 79, daily: 299, weekly: 1499, monthly: 4499 }, isAvailable: true },
    { _id: 'demo-hunter', title: 'Royal Enfield Hunter 350', model: 'Hunter 350', category: 'Road', imageUrl: 'https://images.unsplash.com/photo-1558980394-0c7f0b70c0d4?auto=format&fit=crop&w=900&q=80', location: 'Kalyani Nagar, Pune', owner: { fullname: 'Rohan Patil' }, specs: { feature1: '349cc · Manual', feature2: 'Verified owner' }, pricing: { hourly: 149, daily: 599, weekly: 2999, monthly: 8999 }, isAvailable: true },
    { _id: 'demo-ather', title: 'Ather 450X', model: '450X Gen 3', category: 'Electric', imageUrl: 'https://images.unsplash.com/photo-1558980664-10ea6c9d6a16?auto=format&fit=crop&w=900&q=80', location: 'Viman Nagar, Pune', owner: { fullname: 'Neha Deshmukh' }, specs: { feature1: 'Electric · Automatic', feature2: 'Fast charging' }, pricing: { hourly: 99, daily: 399, weekly: 1999, monthly: 5999 }, isAvailable: true }
];

const dashboardGuard = document.createElement('script'); dashboardGuard.src = 'auth-guard.js'; document.head.appendChild(dashboardGuard);
document.addEventListener('DOMContentLoaded', () => {
    
    // 1. Check Authentication
    const userData = localStorage.getItem('user');
    if (!userData) {
        window.location.href = 'auth.html';
        return;
    }

    const user = JSON.parse(userData);
    const dateLabel = document.querySelector('.workspace-header .workspace-kicker');
    if (dateLabel) dateLabel.textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase();
    
    // Set UI Elements
    document.getElementById('user-name-display').innerText = user.fullname.split(' ')[0];
    document.getElementById('nav-user-indicator').style.display = 'inline-block';

    // Populate Profile Card
    document.getElementById('profile-avatar').innerText = user.fullname.charAt(0).toUpperCase();
    document.getElementById('profile-fullname').innerText = user.fullname;
    document.getElementById('profile-email').innerText = user.email;
    if (user.address) {
        document.getElementById('profile-address').innerText = '📍 ' + user.address;
    }

    // Show Admin Panel button if role is admin
    if (user.role === 'admin') {
        const adminBtn = document.createElement('a');
        adminBtn.href = 'admin.html';
        adminBtn.className = 'btn';
        adminBtn.innerText = 'Admin Panel';
        adminBtn.style.background = '#ff5722';
        adminBtn.style.marginLeft = '1rem';
        document.querySelector('.nav-links').appendChild(adminBtn);
    }

    // 2. Load Bookings
    fetchBookings(user.token);

    // 3. Load Ride Sharing Info
    fetchMyRides(user.token);

    // 4. Load Bikes
    fetchBikes(user.token);
});

// Logout function
function logout() {
    window.RBikeLogout ? window.RBikeLogout() : (localStorage.removeItem('user'), location.replace('index.html'));
}

// Fetch user's bookings
async function fetchBookings(token) {
    try {
        const res = await fetch('/api/bookings/my-bookings', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        const bookings = await res.json();
        const container = document.getElementById('my-bookings-container');
        
        if (!res.ok) throw new Error(bookings.message);

        if (bookings.length === 0) {
            container.innerHTML = `<div class="empty-state">You have no active bookings right now. Time to rent a bike!</div>`;
            return;
        }

        let html = '';
        bookings.forEach(b => {
            const dateStr = new Date(b.bookingDate).toLocaleString();
            html += `
                <div class="booking-item">
                    <div class="booking-details">
                        <h4>${b.bike ? b.bike.title : 'Deleted Bike'}</h4>
                        <p>Booked on: ${dateStr}</p>
                        <p>Plan: ${b.pricingType || 'Legacy'} (${b.duration || 1} ${b.pricingType ? (b.pricingType === 'hourly' ? 'hours' : b.pricingType.replace('ly', 's')) : 'units'})</p>
                        <p><strong>Total Price: ₹${(b.totalPrice || 0).toFixed(2)}</strong></p>
                        ${b.discountAmount > 0 ? `<p>Membership savings: ₹${b.discountAmount.toFixed(2)} (${b.discountPercent}%)</p>` : ''}
                        <div style="margin-top: 1rem;">
                            <a href="receipt.html?id=${b._id}" class="btn" style="background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); padding: 0.4rem 0.8rem; font-size: 0.8rem; border-radius: 4px; color: #fff; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;">
                                📄 Download Agreement
                            </a>
                        </div>
                    </div>
                    <div class="booking-status status-${b.status}">${b.status}</div>
                </div>
            `;
        });
        container.innerHTML = html;
    } catch (error) {
        console.error('Fetch bookings error:', error);
        document.getElementById('my-bookings-container').innerHTML = `<div class="empty-state" style="color:red">Failed to load bookings.</div>`;
    }
}

function renderDemoBikeFallback(container) {
    container.innerHTML = DEMO_BIKES.map(bike => `
        <div class="bike-card">
            <div class="bike-image"><div class="bike-tag">${bike.category}</div><img src="${bike.imageUrl}" alt="${bike.title}"></div>
            <div class="bike-info"><h3 class="bike-title">${bike.title}</h3><div class="bike-specs"><span>${bike.specs.feature1}</span><span>${bike.specs.feature2}</span></div><div class="bike-owner-line">Verified owner · ${bike.owner.fullname}</div><div class="bike-footer"><div class="bike-price">₹${bike.pricing.hourly} <span>/hour</span></div><a class="btn" href="bikes.html">View details</a></div></div>
        </div>`).join('');
    addImageFallbacks(container);
}

function addImageFallbacks(container) {
    const fallback = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"%3E%3Crect width="320" height="200" fill="%23e3f3e7"/%3E%3Ccircle cx="105" cy="145" r="27" fill="none" stroke="%2308733e" stroke-width="8"/%3E%3Ccircle cx="230" cy="145" r="27" fill="none" stroke="%2308733e" stroke-width="8"/%3E%3Cpath d="M105 145l45-55 55 55m-55-55h55l25 55m-80-55h-25" fill="none" stroke="%2308733e" stroke-width="8" stroke-linecap="round"/%3E%3Ctext x="160" y="35" text-anchor="middle" fill="%2308733e" font-family="Arial" font-size="16" font-weight="700"%3ERBike%3C/text%3E%3C/svg%3E';
    container.querySelectorAll('img').forEach(image => image.addEventListener('error', () => { image.onerror = null; image.src = fallback; }));
}

// Fetch available bikes to book
async function fetchBikes(token) {
    try {
        const res = await fetch('/api/bikes');
        const bikes = await res.json();
        const container = document.getElementById('dashboard-bike-grid');

        if (!res.ok) throw new Error(bikes.message);

        // Keep the rider workspace useful in local demos and fresh deployments
        // before the optional Render demo seed has been run.
        if (!Array.isArray(bikes) || bikes.length === 0) bikes.push(...DEMO_BIKES);

        if (bikes.length === 0) {
            container.innerHTML = `<div class="empty-state">No bikes currently available.</div>`;
            return;
        }

        let html = '';
        bikes.forEach(bike => {
            html += `
                <div class="bike-card">
                    <div class="bike-image">
                        <div class="bike-tag">${bike.category}</div>
                        <img src="${bike.imageUrl}" alt="${bike.title}">
                    </div>
                    <div class="bike-info">
                        <h3 class="bike-title">${bike.title}</h3>
                        <div class="bike-specs">
                            <span>${bike.specs.feature1 || ''}</span>
                        </div>
                            <div class="bike-owner-line">Verified owner · ${bike.owner?.fullname || 'RBike partner'}</div>
                            <div style="font-size: 0.8rem; color: #94a3b8; margin: 0.5rem 0;">
                            <div>Hourly: ₹${bike.pricing.hourly.toFixed(2)} | Daily: ₹${bike.pricing.daily.toFixed(2)}</div>
                        </div>
                        <div class="booking-form">
                            <label>Choose Plan</label>
                            <select id="type-${bike._id}">
                                <option value="hourly">Hourly</option>
                                <option value="daily">Daily</option>
                            </select>
                            <label>Duration</label>
                            <input type="number" id="dur-${bike._id}" value="1" min="1">
                            <button onclick="bookBike('${bike._id}')" class="btn">Book Now</button>
                        </div>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
        addImageFallbacks(container);
    } catch (error) {
        console.error('Fetch bikes error:', error);
        renderDemoBikeFallback(document.getElementById('dashboard-bike-grid'));
    }
}

// Fetch user's ride sharing info (Updated for Advanced System)
async function fetchMyRides(token) {
    try {
        // 1. Fetch Offered Rides
        const resOffered = await fetch('/api/rides/my-offered', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dataOffered = await resOffered.json();
        
        const offerContainer = document.getElementById('my-ride-offers-container');
        if (dataOffered.success && dataOffered.rides.length > 0) {
            let html = '';
            dataOffered.rides.forEach(r => {
                html += `
                    <div class="booking-item">
                        <div class="booking-details">
                            <h4>${r.from} ➔ ${r.to}</h4>
                            <p>${new Date(r.date).toLocaleDateString()} at ${r.time}</p>
                            <p>${r.bikeDetails.model} | ${r.seatsTotal} seats | Income: ₹${r.totalEarnings}</p>
                        </div>
                        <div class="booking-status status-${r.status}">${r.status}</div>
                    </div>
                `;
            });
            offerContainer.innerHTML = html;
        } else {
            offerContainer.innerHTML = `<div class="empty-state">You haven't offered any rides yet.</div>`;
        }

        // 2. Fetch Joined/Requested Rides
        const resRequests = await fetch('/api/rides/my-requests', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dataRequests = await resRequests.json();
        
        const joinedContainer = document.getElementById('my-joined-rides-container');
        if (dataRequests.success && dataRequests.requests.length > 0) {
            let html = '';
            dataRequests.requests.forEach(req => {
                html += `
                    <div class="booking-item">
                        <div class="booking-details">
                            <h4>${req.ride.from} ➔ ${req.ride.to}</h4>
                            <p>Driver: ${req.ride.driver.fullname}</p>
                            <p>${new Date(req.ride.date).toLocaleDateString()} at ${req.ride.time}</p>
                        </div>
                        <div class="booking-status status-${req.status}">${req.status}</div>
                    </div>
                `;
            });
            joinedContainer.innerHTML = html;
        } else {
            joinedContainer.innerHTML = `<div class="empty-state">You haven't joined any rides yet.</div>`;
        }

    } catch (error) {
        console.error('Fetch rides error:', error);
        document.getElementById('my-ride-offers-container').innerHTML = `<div class="empty-state" style="color:red">Failed to load rides.</div>`;
    }
}

async function bookBike(bikeId) {
    const pricingType = document.getElementById(`type-${bikeId}`).value;
    const duration = parseInt(document.getElementById(`dur-${bikeId}`).value);
    if (duration <= 0) {
        alert("Please enter a valid duration.");
        return;
    }
    const params = new URLSearchParams({ bikeId, pricingType, duration });
    window.location.href = `booking-details.html?${params.toString()}`;
}
