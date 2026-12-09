document.addEventListener('DOMContentLoaded', () => {
    const API_BASE_URL = window.location.origin;

    const urlParams = new URLSearchParams(window.location.search);
    const bikeId = urlParams.get('bikeId');
    const pricingType = urlParams.get('pricingType');
    const duration = urlParams.get('duration');

    if (!bikeId || !pricingType || !duration) {
        alert('Invalid booking parameters');
        window.location.href = 'bikes.html';
        return;
    }

    const form = document.getElementById('booking-details-form');
    const pricingInput = document.getElementById('booking-pricing');
    const durationInput = document.getElementById('booking-duration');
    const summary = document.getElementById('booking-bike-summary');
    const pricePreview = document.getElementById('booking-price-preview');
    pricingInput.value = ['hourly', 'daily', 'weekly', 'monthly'].includes(pricingType) ? pricingType : 'daily';
    durationInput.value = Math.max(1, Math.min(365, Number(duration) || 1));
    let bike;
    const updatePreview = () => {
        const value = Number(bike?.pricing?.[pricingInput.value] || 0) * Number(durationInput.value || 0);
        pricePreview.textContent = value ? `Estimated total: ₹${value.toFixed(2)}` : '';
    };
    pricingInput.addEventListener('change', updatePreview);
    durationInput.addEventListener('input', updatePreview);
    fetch(`${API_BASE_URL}/api/bikes/${encodeURIComponent(bikeId)}`)
        .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Bike unavailable'); bike = data; summary.textContent = `${bike.title} · ${bike.category} · Pickup: ${bike.location}`; updatePreview(); })
        .catch(error => { summary.textContent = error.message; });
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) {
            window.location.href = 'auth.html';
            return;
        }

        const formData = new FormData();
        formData.append('bikeId', bikeId);
        const selectedPricing = pricingInput.value;
        const selectedDuration = Number(durationInput.value);
        if (!['hourly', 'daily', 'weekly', 'monthly'].includes(selectedPricing) || !Number.isInteger(selectedDuration) || selectedDuration < 1 || selectedDuration > 365) {
            alert('Choose a valid rental plan and duration.');
            return;
        }
        formData.append('pricingType', selectedPricing);
        formData.append('duration', selectedDuration);
        formData.append('licenseNumber', document.getElementById('licenseNumber').value);
        formData.append('phoneNumber', document.getElementById('phoneNumber').value);
        formData.append('licenseImage', document.getElementById('licenseImageInput').files[0]);
        formData.append('aadhaarImage', document.getElementById('aadhaarImageInput').files[0]);

        try {
            // Show loading state
            const submitBtn = form.querySelector('button');
            submitBtn.innerText = 'Uploading Documents...';
            submitBtn.disabled = true;

            const res = await fetch(`${API_BASE_URL}/api/bookings`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${user.token}`
                },
                body: formData
            });

            const data = await res.json();

            if (res.ok) {
                showSuccessModal(data);
            } else {
                alert(data.message || 'Booking failed');
                submitBtn.innerText = 'Create Booking & Verify Docs';
                submitBtn.disabled = false;
            }
        } catch (error) {
            console.error('Booking Error:', error);
            alert('Something went wrong. Please try again.');
        }
    });

    function showSuccessModal(booking) {
        document.getElementById('booking-summary').innerText = `Your booking for ${booking.bikeTitle} has been created. Total: ₹${booking.totalPrice.toFixed(2)}.${booking.discountAmount > 0 ? ` Membership savings: ₹${booking.discountAmount.toFixed(2)} (${booking.discountPercent}%).` : ''}`;
        
        const modal = document.getElementById('success-modal');
        modal.style.display = 'flex';

        const whatsappBtn = document.getElementById('whatsapp-btn');
        whatsappBtn.onclick = () => {
            const ownerPhone = booking.bikeOwner ? booking.bikeOwner.phone : '';
            if (!ownerPhone) {
                alert('Owner contact not available');
                return;
            }

            const message = `Hello, I just booked your bike ${booking.bikeTitle} via RBikes!\n\n` +
                            `Booking Details:\n` +
                            `- ID: ${booking._id}\n` +
                            `- Duration: ${booking.duration} ${booking.pricingType}(s)\n` +
                            `- Price: ₹${booking.totalPrice}\n\n` +
                            `Please let me know the next steps. Thanks!`;

            const whatsappUrl = `https://wa.me/${ownerPhone}?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
        };

        // Set Receipt Download Link
        const downloadBtn = document.getElementById('download-receipt-btn');
        downloadBtn.href = `receipt.html?id=${booking._id}`;
    }
});
