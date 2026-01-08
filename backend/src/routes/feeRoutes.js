const express = require('express');
const router = express.Router();
const { getFeeAnalysis, recordPayment } = require('../controllers/feeController');
const { protect } = require('../middleware/authMiddleware');

router.get('/analysis/:classId', protect, getFeeAnalysis);
router.post('/pay', protect, recordPayment);

module.exports = router;
