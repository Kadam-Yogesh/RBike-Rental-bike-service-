const express = require('express');
const multer = require('multer');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { protect, authorize } = require('../middleware/authMiddleware');
const { imageMime } = require('../services/documentValidation');
const router = express.Router();
const directory = path.resolve(__dirname, '../../uploads/bikes');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
router.post('/', protect, authorize('partner', 'admin'), upload.single('photo'), async (req, res) => {
    const mime = req.file && imageMime(req.file.buffer);
    if (!mime || mime !== req.file.mimetype) return res.status(400).json({ message: 'Choose a JPEG, PNG or WebP bike photo under 5 MB.' });
    await fs.mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime]}`;
    await fs.writeFile(path.join(directory, filename), req.file.buffer, { flag: 'wx' });
    res.status(201).json({ imageUrl: `/bike-photos/${filename}` });
});
module.exports = router;
