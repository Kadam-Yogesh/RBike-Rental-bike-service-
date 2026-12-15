const User = require('../models/User');
const EmailOtp = require('../models/EmailOtp');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const sendOtpEmail = async (email, otp) => {
    const subject = 'RBike Email Verification OTP';
    const text = `Your RBike verification code is ${otp}. It expires in 10 minutes.`;
    const html = `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:20px;">
        <h2 style="color:#166534;">RBike Email Verification</h2>
        <p>Use the following OTP to verify your email address:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:14px 20px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;display:inline-block;color:#14532d;">${otp}</div>
        <p style="color:#52525b;font-size:13px;margin-top:16px;">This code expires in 10 minutes. If you did not request this, please ignore this email.</p>
    </div>`;

    if (process.env.RESEND_API_KEY) {
        try {
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: process.env.RESEND_FROM || 'RBike <onboarding@resend.dev>',
                    to: [email],
                    subject,
                    text,
                    html
                })
            });
            if (res.ok) {
                return { sentViaSmtp: true };
            }
            const errBody = await res.text();
            console.error(`Resend API error (${res.status}): ${errBody}`);
            if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
                throw new Error(`Resend API error (${res.status}): ${errBody}`);
            }
        } catch (resendErr) {
            if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
                throw resendErr;
            }
            console.warn('Resend failed, falling back to SMTP:', resendErr.message);
        }
    }

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        console.log(`[RBike OTP] Email provider not configured. OTP for ${email}: ${otp}`);
        return { sentViaSmtp: false };
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        auth: { user, pass }
    });

    await transporter.sendMail({
        from: process.env.SMTP_FROM || `"RBike" <${user}>`,
        to: email,
        subject,
        text,
        html
    });
    return { sentViaSmtp: true };
};

// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d'
    });
};

const getPortal = user => user.role === 'admin'
    ? 'admin'
    : user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus)
        ? 'partner'
        : 'rider';

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
    try {
        const { fullname, phone, password, confirmPassword, termsAccepted, address, accountType = 'user' } = req.body;
        if (!['user', 'owner'].includes(accountType)) {
            return res.status(400).json({ message: 'Choose to register as a user or bike owner.' });
        }

        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

        if (typeof fullname !== 'string' || fullname.trim().length < 2) {
            return res.status(400).json({ field: 'fullname', message: 'Please enter your full name (at least 2 characters).' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ field: 'email', message: 'Please enter a valid email address.' });
        }
        if (!/^[0-9]{10}$/.test(cleanPhone)) {
            return res.status(400).json({ field: 'phone', message: 'Please enter a valid 10-digit mobile number.' });
        }
        if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
            return res.status(400).json({ field: 'password', message: 'Password must contain at least 6 characters' });
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
            return res.status(400).json({ field: 'confirmPassword', message: 'Passwords do not match.' });
        }
        if (typeof address !== 'string' || !address.trim()) {
            return res.status(400).json({ field: 'address', message: 'Please enter your address.' });
        }

        // --- BEST PRACTICE: Server-side validation ---
        if (termsAccepted !== true) {
            return res.status(400).json({ field: 'terms', message: 'Terms and Conditions must be accepted' });
        }

        // Separate duplicate account checks
        const emailExists = await User.findOne({ email });
        if (emailExists) {
            return res.status(409).json({ field: 'email', message: 'Email address already exists.' });
        }

        const phoneExists = await User.findOne({ phone: cleanPhone });
        if (phoneExists) {
            return res.status(409).json({ field: 'phone', message: 'Mobile number already exists.' });
        }

        // Verify email OTP
        const verifiedOtp = await EmailOtp.findOne({
            email,
            verified: true,
            expiresAt: { $gt: new Date() }
        });
        if (!verifiedOtp) {
            return res.status(400).json({ message: 'Please verify your email with the OTP before registering.' });
        }

        // Create user
        const user = await User.create({
            fullname,
            email,
            phone: phone.trim(),
            address: address || '',
            password,
            accountType,
            termsAccepted: true,
            acceptedAt: new Date()
        });

        await EmailOtp.deleteMany({ email });

        if (user) {
            res.status(201).json({
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                accountType: user.accountType || 'user',
                ownerStatus: user.ownerStatus || 'none',
                portal: getPortal(user),
                token: generateToken(user._id)
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        console.error('Registration Error:', error);
        if (error.code === 11000) return res.status(409).json({ message: 'An account with these details already exists.' });
        res.status(500).json({ message: error.message });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
    try {
        const { password } = req.body;
        const requestedPortal = req.body.portal === 'user' ? 'rider' : req.body.portal === 'owner' ? 'partner' : req.body.portal;
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';

        if (requestedPortal !== undefined && !['rider', 'partner', 'admin'].includes(requestedPortal)) {
            return res.status(400).json({ message: 'Choose a valid portal and enter your password.' });
        }

        if ((!email && !phone) || typeof password !== 'string' || !password) {
            return res.status(400).json({
                field: (!email && !phone) ? 'identifier' : 'password',
                message: 'Please enter all required fields.'
            });
        }

        const isEmailValid = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const isPhoneValid = phone && /^[0-9]{10}$/.test(phone);
        if ((email && !isEmailValid) || (phone && !isPhoneValid)) {
            return res.status(400).json({
                field: 'identifier',
                message: 'Please enter a valid email address or mobile number.'
            });
        }

        // Find user by email or phone
        let query = {};
        if (email) query.email = email;
        else query.phone = phone;

        const user = await User.findOne(query);

        if (user && (await user.comparePassword(password))) {
            const accountPortal = getPortal(user);
            if (requestedPortal !== undefined && requestedPortal !== accountPortal) {
                const portalLabels = { rider: 'User', partner: 'Bike Owner', admin: 'Admin' };
                const label = portalLabels[accountPortal] || accountPortal;
                return res.status(403).json({ message: `This account is registered as a ${label}. Please use the ${label} portal to sign in.`, portal: accountPortal });
            }
            res.json({
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                phone: user.phone,
                address: user.address || '',
                role: user.role,
                accountType: user.accountType || 'user',
                ownerStatus: user.ownerStatus || 'none',
                portal: accountPortal,
                token: generateToken(user._id)
            });
        } else {
            res.status(401).json({ message: 'Incorrect email/mobile number or password.' });
        }
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Send email OTP for registration
// @route   POST /api/auth/send-otp
// @access  Public
exports.sendOtp = async (req, res) => {
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'Enter a valid email address.' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'An account with this email already exists.' });
        }

        const otp = String(crypto.randomInt(100000, 1000000));
        await EmailOtp.deleteMany({ email });
        await EmailOtp.create({
            email,
            otpHash: hashOtp(otp),
            verified: false,
            attempts: 0,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000)
        });

        const { sentViaSmtp } = await sendOtpEmail(email, otp);
        res.json({
            message: sentViaSmtp
                ? 'OTP sent to your email address.'
                : 'OTP generated (check server logs — SMTP is not configured).'
        });
    } catch (error) {
        console.error('Send OTP Error:', error);
        res.status(500).json({ message: 'Failed to send OTP. Please try again.' });
    }
};

// @desc    Verify email OTP for registration
// @route   POST /api/auth/verify-otp
// @access  Public
exports.verifyOtp = async (req, res) => {
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({ message: 'Enter a valid email and 6-digit OTP.' });
        }

        const record = await EmailOtp.findOne({ email }).sort({ _id: -1 });
        if (!record || record.expiresAt <= new Date()) {
            return res.status(400).json({ message: 'OTP expired or not found. Please request a new one.' });
        }

        if (record.attempts >= 5) {
            return res.status(429).json({ message: 'Too many invalid attempts. Please request a new OTP.' });
        }

        if (record.otpHash !== hashOtp(otp)) {
            record.attempts += 1;
            await record.save();
            return res.status(400).json({ message: 'Invalid OTP. Please try again.' });
        }

        record.verified = true;
        record.expiresAt = new Date(Date.now() + 15 * 60 * 1000);
        await record.save();

        res.json({ verified: true, message: 'Email verified successfully.' });
    } catch (error) {
        console.error('Verify OTP Error:', error);
        res.status(500).json({ message: 'Failed to verify OTP.' });
    }
};
