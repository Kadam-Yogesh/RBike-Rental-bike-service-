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

module.exports = { sendEmail, notifyAdminBikeApproval };
