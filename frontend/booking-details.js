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
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) {
            window.location.href = 'auth.html';
            return;
        }

        const formData = new FormData();
        formData.append('bikeId', bikeId);
        formData.append('pricingType', pricingType);
        formData.append('duration', duration);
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

            const message = `Hello, I just booked your bike ${booking.bikeTitle} via RBike!\n\n` +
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
