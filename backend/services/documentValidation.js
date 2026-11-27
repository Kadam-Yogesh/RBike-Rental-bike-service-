const fs = require('node:fs/promises');
const path = require('node:path');
function imageMime(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}
const documentPath = (value) => {
    const directory = path.resolve(__dirname, '../../uploads');
    const resolved = path.resolve(value || '');
    return resolved.startsWith(directory + path.sep) ? resolved : null;
};
async function validateBookingImages(req, res, next) {
    const files = Object.values(req.files || {}).flat();
    res.on('finish', () => { if (res.statusCode >= 400) for (const file of files) fs.unlink(file.path).catch(() => {}); });
    try {
        for (const file of files) {
            const buffer = await fs.readFile(file.path);
            if (!imageMime(buffer) || imageMime(buffer) !== file.mimetype) return res.status(400).json({ message: 'Upload genuine JPEG, PNG or WebP images.' });
        }
        next();
    } catch { res.status(400).json({ message: 'Unable to validate uploaded images.' }); }
}
module.exports = { imageMime, documentPath, validateBookingImages };
