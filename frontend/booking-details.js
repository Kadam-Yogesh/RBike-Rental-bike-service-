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
    const summary = document.getElementById('booking-bike-summary');
    const pricePreview = document.getElementById('booking-price-preview');

    const pickupDateEl = document.getElementById('pickup-date');
    const pickupHourEl = document.getElementById('pickup-hour');
    const pickupMinEl = document.getElementById('pickup-minute');
    const pickupAmPmEl = document.getElementById('pickup-ampm');
    const hourlyGroupEl = document.getElementById('hourly-duration-group');
    const hourlyDurationEl = document.getElementById('hourly-duration');
    const returnGroupEl = document.getElementById('return-datetime-group');
    const returnDateEl = document.getElementById('return-date');
    const returnHourEl = document.getElementById('return-hour');
    const returnMinEl = document.getElementById('return-minute');
    const returnAmPmEl = document.getElementById('return-ampm');

    for (const sel of [pickupHourEl, returnHourEl]) {
        for (let h = 1; h <= 12; h++) {
            const opt = document.createElement('option');
            opt.value = String(h);
            opt.textContent = String(h).padStart(2, '0');
            sel.appendChild(opt);
        }
    }
    for (const sel of [pickupMinEl, returnMinEl]) {
        for (const m of ['00', '15', '30', '45']) {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = m;
            sel.appendChild(opt);
        }
    }

    const toIstDateStr = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
    const formatIst = (d) => d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });

    const buildIstDate = (dateStr, hour12, minStr, ampm) => {
        if (!dateStr) return null;
        let h = Number(hour12);
        if (ampm === 'AM' && h === 12) h = 0;
        if (ampm === 'PM' && h !== 12) h += 12;
        return new Date(`${dateStr}T${String(h).padStart(2, '0')}:${minStr}:00+05:30`);
    };

    const setPickerFromDate = (d, dateEl, hourEl, minEl, ampmEl) => {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false
        }).formatToParts(d).reduce((acc, p) => (acc[p.type] = p.value, acc), {});
        dateEl.value = `${parts.year}-${parts.month}-${parts.day}`;
        let h24 = Number(parts.hour) % 24;
        const ampm = h24 >= 12 ? 'PM' : 'AM';
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        hourEl.value = String(h12);
        const m = Number(parts.minute);
        minEl.value = m < 15 ? '00' : m < 30 ? '15' : m < 45 ? '30' : '45';
        ampmEl.value = ampm;
    };

    const nowPlus30 = new Date(Date.now() + 30 * 60 * 1000);
    pickupDateEl.min = toIstDateStr(new Date());
    setPickerFromDate(nowPlus30, pickupDateEl, pickupHourEl, pickupMinEl, pickupAmPmEl);

    pricingInput.value = ['hourly', 'daily', 'weekly', 'monthly'].includes(pricingType) ? pricingType : 'daily';
    if (pricingInput.value === 'hourly' && ['1','2','3','4','6','8','12'].includes(String(duration))) {
        hourlyDurationEl.value = String(duration);
    }

    let bike;

    const applyDefaultReturn = () => {
        const start = buildIstDate(pickupDateEl.value, pickupHourEl.value, pickupMinEl.value, pickupAmPmEl.value);
        if (!start) return;
        const plan = pricingInput.value;
        const ret = new Date(start.getTime());
        if (plan === 'daily') ret.setTime(ret.getTime() + 24 * 3600 * 1000);
        else if (plan === 'weekly') ret.setDate(ret.getDate() + 7);
        else if (plan === 'monthly') ret.setMonth(ret.getMonth() + 1);
        returnDateEl.min = pickupDateEl.value;
        setPickerFromDate(ret, returnDateEl, returnHourEl, returnMinEl, returnAmPmEl);
    };

    const getSchedule = () => {
        const plan = pricingInput.value;
        const start = buildIstDate(pickupDateEl.value, pickupHourEl.value, pickupMinEl.value, pickupAmPmEl.value);
        if (!start) return { error: 'Select a valid pickup date and time.' };
        if (start.getTime() < Date.now() - 5 * 60 * 1000) return { error: 'Pickup date and time cannot be in the past.' };

        let end;
        let units = 1;
        let durationLabel = '';
        if (plan === 'hourly') {
            units = Number(hourlyDurationEl.value || 1);
            end = new Date(start.getTime() + units * 3600 * 1000);
            durationLabel = `${units} hour${units > 1 ? 's' : ''}`;
        } else {
            end = buildIstDate(returnDateEl.value, returnHourEl.value, returnMinEl.value, returnAmPmEl.value);
            if (!end || end <= start) return { error: 'Return date and time must be after pickup.' };
            const diffMs = end.getTime() - start.getTime();
            if (plan === 'daily') {
                units = Math.max(1, Math.ceil(diffMs / 86400000));
                durationLabel = `${units} day${units > 1 ? 's' : ''}`;
            } else if (plan === 'weekly') {
                units = Math.max(1, Math.ceil(diffMs / (7 * 86400000)));
                durationLabel = `${units} week${units > 1 ? 's' : ''}`;
            } else {
                units = Math.max(1, Math.round(diffMs / (30 * 86400000)) || 1);
                durationLabel = `${units} month${units > 1 ? 's' : ''}`;
            }
        }
        return { start, end, units, durationLabel, plan };
    };

    const syncPlanUi = () => {
        const isHourly = pricingInput.value === 'hourly';
        hourlyGroupEl.style.display = isHourly ? 'block' : 'none';
        returnGroupEl.style.display = isHourly ? 'none' : 'grid';
        if (!isHourly) applyDefaultReturn();
    };

    const updatePreview = () => {
        const sched = getSchedule();
        if (sched.error) {
            pricePreview.style.color = '#991b1b';
            pricePreview.textContent = sched.error;
            return;
        }
        pricePreview.style.color = '#14532d';
        const rate = Number(bike?.pricing?.[sched.plan] || 0);
        const total = rate * sched.units;
        pricePreview.innerHTML =
            `<strong>Booking Summary</strong><br>` +
            `Plan: <strong>${sched.plan.toUpperCase()}</strong> · Duration: <strong>${sched.durationLabel}</strong><br>` +
            `Pickup: <strong>${formatIst(sched.start)} IST</strong><br>` +
            `Return: <strong>${formatIst(sched.end)} IST</strong><br>` +
            (total ? `Estimated Total: <strong>₹${total.toFixed(2)}</strong>` : '');
    };

    syncPlanUi();
    pricingInput.addEventListener('change', () => { syncPlanUi(); updatePreview(); });
    for (const el of [pickupDateEl, pickupHourEl, pickupMinEl, pickupAmPmEl]) {
        el.addEventListener('change', () => {
            if (pricingInput.value !== 'hourly') applyDefaultReturn();
            updatePreview();
        });
    }
    for (const el of [hourlyDurationEl, returnDateEl, returnHourEl, returnMinEl, returnAmPmEl]) {
        el.addEventListener('change', updatePreview);
    }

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

        const sched = getSchedule();
        if (sched.error) {
            alert(sched.error);
            return;
        }

        const formData = new FormData();
        formData.append('bikeId', bikeId);
        formData.append('pricingType', sched.plan);
        formData.append('duration', sched.units);
        formData.append('startDate', sched.start.toISOString());
        formData.append('endDate', sched.end.toISOString());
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
