document.addEventListener('DOMContentLoaded', () => {
    // 1. Check Auth
    const userData = localStorage.getItem('user');
    if (!userData) {
        window.location.href = 'auth.html';
        return;
    }

    const user = JSON.parse(userData);
    if (user.role !== 'admin' && user.ownerStatus !== 'approved') {
        location.replace('partner.html');
        return;
    }
    const form = document.getElementById('add-bike-form');

    const API_BASE_URL = window.location.origin;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Validate Terms Acceptance
        const ownerTermsChecked = document.getElementById('owner-terms-checkbox').checked;
        if (!ownerTermsChecked) {
            alert('You must accept the Owner Terms & Conditions to list your bike.');
            return;
        }

        // Prepare Data
        const bikeData = {
            title: document.getElementById('title').value,
            bikeNumber: document.getElementById('bikeNumber').value,
            model: document.getElementById('model').value,
            category: document.getElementById('category').value,
            imageUrl: document.getElementById('imageUrl').value,
            location: document.getElementById('location').value,
            pricing: {
                hourly: parseFloat(document.getElementById('h-price').value),
                daily: parseFloat(document.getElementById('d-price').value),
                weekly: parseFloat(document.getElementById('w-price').value),
                monthly: parseFloat(document.getElementById('m-price').value)
            },
            specs: {
                feature1: document.getElementById('spec1').value || "Verified Condition",
                feature2: document.getElementById('spec2').value || "Eco Efficient"
            }
        };

        try {
            const photo = document.getElementById("bikePhoto").files[0]; if (photo) { const data = new FormData(); data.append("photo", photo); const uploaded = await fetch("/api/bike-photos", { method: "POST", headers: { Authorization: `Bearer ${user.token}` }, body: data }); const result = await uploaded.json(); if (!uploaded.ok) throw Error(result.message); bikeData.imageUrl = result.imageUrl; } if (!bikeData.imageUrl) throw Error("Upload a bike photo or provide an HTTPS image URL."); const response = await fetch(`${API_BASE_URL}/api/bikes/add`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${user.token}`
                },
                body: JSON.stringify(bikeData)
            });

            const result = await response.json();

            if (response.ok) {
                alert('Success! Your bike has been submitted for approval.');
                window.location.href = `listing-receipt.html?id=${result.bike._id}`;
            } else {
                alert(result.message || 'Error submitting bike');
            }
        } catch (error) {
            console.error('Submission error:', error);
            alert('Server error. Please try again later.');
        }
    });
});
