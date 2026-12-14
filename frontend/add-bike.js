document.addEventListener('DOMContentLoaded', () => {
    // 1. Check Auth
    const userData = localStorage.getItem('user');
    if (!userData) {
        window.location.href = 'auth.html';
        return;
    }

    const user = JSON.parse(userData);
    const form = document.getElementById('add-bike-form');

    const API_BASE_URL = window.location.origin;
    const editId = new URLSearchParams(window.location.search).get('edit');

    if (editId) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.textContent = 'Update & Submit for Approval';
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.textContent = 'Cancel Edit';
            cancelBtn.className = 'btn-outline';
            cancelBtn.style.marginLeft = '10px';
            cancelBtn.addEventListener('click', () => {
                window.location.href = user.portal === 'admin' ? 'admin.html' : 'partner.html';
            });
            submitBtn.insertAdjacentElement('afterend', cancelBtn);
        }
        fetch(`${API_BASE_URL}/api/bikes/${encodeURIComponent(editId)}`, {
            headers: { Authorization: `Bearer ${user.token}` }
        })
            .then(r => r.json())
            .then(bike => {
                if (!bike || !bike._id) return;
                document.getElementById('title').value = bike.title || '';
                document.getElementById('bikeNumber').value = bike.bikeNumber || '';
                document.getElementById('model').value = bike.model || '';
                document.getElementById('category').value = bike.category || '';
                document.getElementById('transmission').value = bike.details?.transmission || '';
                document.getElementById('imageUrl').value = bike.imageUrl || '';
                document.getElementById('location').value = bike.location || '';
                document.getElementById('h-price').value = bike.pricing?.hourly ?? '';
                document.getElementById('d-price').value = bike.pricing?.daily ?? '';
                document.getElementById('w-price').value = bike.pricing?.weekly ?? '';
                document.getElementById('m-price').value = bike.pricing?.monthly ?? '';
                document.getElementById('spec1').value = bike.specs?.feature1 || '';
                document.getElementById('spec2').value = bike.specs?.feature2 || '';
            })
            .catch(err => console.error('Failed to load bike for edit:', err));
    }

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
            details: { transmission: document.getElementById('transmission').value },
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
            const photo = document.getElementById("bikePhoto").files[0]; if (photo) { const data = new FormData(); data.append("photo", photo); const uploaded = await fetch("/api/bike-photos", { method: "POST", headers: { Authorization: `Bearer ${user.token}` }, body: data }); const result = await uploaded.json(); if (!uploaded.ok) throw Error(result.message); bikeData.imageUrl = result.imageUrl; } if (!bikeData.imageUrl) throw Error("Upload a bike photo or provide an HTTPS image URL.");
            const endpoint = editId ? `${API_BASE_URL}/api/bikes/${encodeURIComponent(editId)}` : `${API_BASE_URL}/api/bikes/add`;
            const response = await fetch(endpoint, {
                method: editId ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${user.token}`
                },
                body: JSON.stringify(bikeData)
            });

            const result = await response.json();

            if (response.ok) {
                if (editId) {
                    alert('Bike updated and submitted for admin approval.');
                    window.location.href = user.portal === 'admin' ? 'admin.html' : 'partner.html';
                } else {
                    alert('Success! Your bike has been submitted for approval.');
                    window.location.href = `listing-receipt.html?id=${result.bike._id}`;
                }
            } else {
                alert(result.message || 'Error submitting bike');
            }
        } catch (error) {
            console.error('Submission error:', error);
            alert('Server error. Please try again later.');
        }
    });
});
