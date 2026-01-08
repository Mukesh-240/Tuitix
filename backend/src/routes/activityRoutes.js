const express = require('express');
const router = express.Router();
const Activity = require('../models/Activity');
const { protect } = require('../middleware/authMiddleware');

// Get recent activities
router.get('/', protect, async (req, res) => {
    try {
        const activities = await Activity.find({ teacherId: req.user._id })
            .sort({ createdAt: -1 })
            .limit(20);
        res.json(activities);
    } catch (error) {
        console.error('Error fetching activities:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
