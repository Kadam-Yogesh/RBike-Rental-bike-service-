const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');
const { Readable } = require('node:stream');
const { randomUUID } = require('node:crypto');
const { protect, authorize } = require('../middleware/authMiddleware');
const { imageMime } = require('../services/documentValidation');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

router.post('/', protect, authorize('partner', 'admin'), upload.single('photo'), async (req, res) => {
    const mime = req.file && imageMime(req.file.buffer);
    const declaredMime = req.file?.mimetype === 'image/jpg' || req.file?.mimetype === 'image/pjpeg' ? 'image/jpeg' : req.file?.mimetype;
    if (!mime || mime !== declaredMime) return res.status(400).json({ message: 'Choose a JPEG, PNG or WebP bike photo under 5 MB.' });

    const filename = `${randomUUID()}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime]}`;
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'bikePhotos' });

    await new Promise((resolve, reject) => {
        const uploadStream = bucket.openUploadStream(filename, { contentType: mime });
        uploadStream.on('finish', resolve);
        uploadStream.on('error', reject);
        Readable.from(req.file.buffer).pipe(uploadStream);
    });

    res.status(201).json({ imageUrl: `/bike-photos/${filename}` });
});

module.exports = router;
