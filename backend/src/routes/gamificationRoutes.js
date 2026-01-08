const express = require('express');
const router = express.Router();
const {
    getMyStats, getLeaderboard, getMyHistory
} = require('../controllers/gamificationController');
const { protect } = require('../middleware/authMiddleware');

router.get('/me', protect, getMyStats);
router.get('/leaderboard', protect, getLeaderboard);
router.get('/history', protect, getMyHistory);

module.exports = router;
