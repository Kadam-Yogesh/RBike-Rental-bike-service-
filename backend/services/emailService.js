const nodemailer = require('nodemailer');

/**
 * Send an email via Resend (if RESEND_API_KEY is set) or SMTP (if configured).
 * Falls back to console logging in local dev when no provider is configured.
 */
async function sendEmail({ to, subject, text, html }) {
    const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
    if (!recipients.length) return { sent: false };

    if (process.env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from: process.env.RESEND_FROM || 'RBike <onboarding@resend.dev>',
                to: recipients,
                subject,
                text,
                html
            })
        });
        if (!res.ok) {
            const errBody = await res.text();
            throw new Error(`Resend API error (${res.status}): ${errBody}`);
        }
        return { sent: true };
    }

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        console.log(`[RBike Email] Provider not configured. To: ${recipients.join(', ')} | Subject: ${subject}`);
        return { sent: false };
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });

    await transporter.sendMail({
        from: process.env.SMTP_FROM || `"RBikes" <${user}>`,
        to: recipients.join(', '),
        subject,
        text,
        html
    });
    return { sent: true };
}

/**
 * Notify admin(s) when a bike is submitted or updated for approval.
 */
async function notifyAdminBikeApproval({ adminEmails, bike, owner, isUpdate = false }) {
    const actionLabel = isUpdate ? 'Updated Bike Pending Re-Approval' : 'New Bike Pending Approval';
    const subject = `RBikes Admin: ${actionLabel} — ${bike.title}`;
    const ownerName = owner?.fullname || 'Bike Owner';
    const ownerEmail = owner?.email || 'N/A';
    const ownerPhone = owner?.phone || 'N/A';
    const daily = bike.pricing?.daily ?? 'N/A';
    const hourly = bike.pricing?.hourly ?? 'N/A';

    const text = [
        `${actionLabel}`,
        `Bike: ${bike.title} (${bike.model || ''})`,
        `Category: ${bike.category || 'N/A'}`,
        `Number: ${bike.bikeNumber || 'N/A'}`,
        `Location: ${bike.location || 'N/A'}`,
        `Pricing: ₹${hourly}/hr | ₹${daily}/day`,
        `Owner: ${ownerName} (${ownerEmail}, ${ownerPhone})`,
        `Review in Admin Panel: https://rbikes.in/admin.html`
    ].join('\n');

    const html = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;">
        <h2 style="color:#166534;margin-top:0;">${actionLabel}</h2>
        <p style="color:#334155;">A bike requires your review in the RBikes Admin Panel:</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 0;color:#64748b;">Bike</td><td style="padding:6px 0;font-weight:600;">${bike.title} (${bike.model || ''})</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Category</td><td style="padding:6px 0;">${bike.category || 'N/A'}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Bike Number</td><td style="padding:6px 0;">${bike.bikeNumber || 'N/A'}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Location</td><td style="padding:6px 0;">${bike.location || 'N/A'}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Pricing</td><td style="padding:6px 0;">₹${hourly}/hr · ₹${daily}/day</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Owner</td><td style="padding:6px 0;">${ownerName} (${ownerEmail} · ${ownerPhone})</td></tr>
        </table>
        <p style="margin-top:18px;"><a href="https://rbikes.in/admin.html" style="background:#166534;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600;">Open Admin Panel</a></p>
    </div>`;

    return sendEmail({ to: adminEmails, subject, text, html });
}

async function getAdminEmails(User) {
    const admins = await User.find({ role: 'admin' }).select('email').lean();
    return [...new Set([
        ...admins.map(a => a.email).filter(Boolean),
        process.env.ADMIN_EMAIL
    ].filter(Boolean))];
}

/**
 * Notify admin(s) when a user submits a new booking request.
 * Never includes sensitive Aadhaar or driving licence numbers.
 */
async function notifyAdminNewBooking({ adminEmails, booking, user, bike }) {
    const subject = `RBikes Admin: New Booking Request #${booking._id} — ${bike?.title || 'Bike'}`;
    const userName = user?.fullname || 'User';
    const userEmail = user?.email || 'N/A';
    const userPhone = user?.phone || 'N/A';
    const bikeTitle = bike?.title || booking?.bikeTitle || 'N/A';
    const bikeNumber = bike?.bikeNumber || 'N/A';
    const startDate = booking?.startDate ? new Date(booking.startDate).toLocaleString('en-IN') : 'N/A';
    const endDate = booking?.endDate ? new Date(booking.endDate).toLocaleString('en-IN') : 'N/A';
    const totalPrice = booking?.totalPrice ?? 'N/A';

    const text = [
        `New Booking Request Pending Admin Approval`,
        `Booking ID: ${booking._id}`,
        `User: ${userName} (${userEmail}, ${userPhone})`,
        `Bike: ${bikeTitle} (#${bikeNumber})`,
        `Rental Window: ${startDate} to ${endDate}`,
        `Total Price: ₹${totalPrice}`,
        `Please verify the user's driving licence validity, expiry date, and Aadhaar card in the Admin Panel: https://rbikes.in/admin.html`
    ].join('\n');

    const html = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;">
        <h2 style="color:#166534;margin-top:0;">New Booking Request Pending Approval</h2>
        <p style="color:#334155;">A user has submitted a new booking request. Please verify their driving licence validity, expiry date, and Aadhaar card before approving or rejecting.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 0;color:#64748b;">Booking ID</td><td style="padding:6px 0;font-weight:600;">${booking._id}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">User</td><td style="padding:6px 0;">${userName} (${userEmail} · ${userPhone})</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Bike</td><td style="padding:6px 0;font-weight:600;">${bikeTitle} (#${bikeNumber})</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Rental Window</td><td style="padding:6px 0;">${startDate} → ${endDate}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Total Price</td><td style="padding:6px 0;">₹${totalPrice}</td></tr>
        </table>
        <p style="margin-top:18px;"><a href="https://rbikes.in/admin.html" style="background:#166534;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600;">Review in Admin Panel</a></p>
    </div>`;

    return sendEmail({ to: adminEmails, subject, text, html });
}

/**
 * Notify admin(s) when a bike owner pauses bike availability.
 */
async function notifyAdminBikeAvailabilityPaused({ adminEmails, bike, owner, pausedAt = new Date() }) {
    const subject = `RBikes Admin: Bike Availability Paused — ${bike.title}`;
    const ownerName = owner?.fullname || 'Bike Owner';
    const ownerEmail = owner?.email || 'N/A';
    const ownerPhone = owner?.phone || 'N/A';
    const pausedTime = new Date(pausedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    const text = [
        `Bike Availability Paused`,
        `Owner: ${ownerName} (${ownerEmail}, ${ownerPhone})`,
        `Bike: ${bike.title} (${bike.model || ''}) #${bike.bikeNumber || 'N/A'}`,
        `Location: ${bike.location || 'N/A'}`,
        `Availability Status: Paused (Unavailable)`,
        `Paused At: ${pausedTime} IST`
    ].join('\n');

    const html = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;">
        <h2 style="color:#991b1b;margin-top:0;">Bike Availability Paused</h2>
        <p style="color:#334155;">A bike owner has paused the availability of their bike:</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 0;color:#64748b;">Owner</td><td style="padding:6px 0;">${ownerName} (${ownerEmail} · ${ownerPhone})</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Bike</td><td style="padding:6px 0;font-weight:600;">${bike.title} (${bike.model || ''}) #${bike.bikeNumber || 'N/A'}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Location</td><td style="padding:6px 0;">${bike.location || 'N/A'}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Availability Status</td><td style="padding:6px 0;font-weight:600;color:#991b1b;">Paused (Unavailable)</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Paused Date &amp; Time</td><td style="padding:6px 0;">${pausedTime} IST</td></tr>
        </table>
    </div>`;

    return sendEmail({ to: adminEmails, subject, text, html });
}

module.exports = {
    sendEmail,
    getAdminEmails,
    notifyAdminBikeApproval,
    notifyAdminNewBooking,
    notifyAdminBikeAvailabilityPaused
};
