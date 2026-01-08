const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const {
    createMaterial, getMaterials, updateProgress, getMyProgress
} = require('../controllers/materialController');
const { protect } = require('../middleware/authMiddleware');

// Configure Multer for PDF uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/materials/');
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const filetypes = /pdf|doc|docx|mp4|webm/;
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb('Error: Only PDFs, Docs, and Videos are allowed!');
        }
    }
});

router.route('/')
    .get(protect, getMaterials)
    .post(protect, upload.single('file'), createMaterial);

router.route('/:id/progress')
    .post(protect, updateProgress);

router.route('/my-progress')
    .get(protect, getMyProgress);

module.exports = router;
