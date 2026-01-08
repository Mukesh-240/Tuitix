const { GamificationStats, PointTransaction } = require('../models/Gamification');

// @desc    Get my gamification stats
// @route   GET /api/gamification/me
// @access  Private (Student)
const getMyStats = async (req, res) => {
    try {
        let stats = await GamificationStats.findOne({ studentId: req.student.id });
        if (!stats) {
            stats = await GamificationStats.create({ studentId: req.student.id });
        }
        res.status(200).json(stats);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get leaderboard
// @route   GET /api/gamification/leaderboard
// @access  Private
const getLeaderboard = async (req, res) => {
    try {
        // Simple global leaderboard for now
        // Could filter by teacher/class in future
        const leaderboard = await GamificationStats.find()
            .sort({ xp: -1 })
            .limit(10)
            .populate('studentId', 'name');

        res.status(200).json(leaderboard);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get my point transactions
// @route   GET /api/gamification/history
// @access  Private (Student)
const getMyHistory = async (req, res) => {
    try {
        const history = await PointTransaction.find({ studentId: req.student.id })
            .sort({ timestamp: -1 })
            .limit(20);
        res.status(200).json(history);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getMyStats,
    getLeaderboard,
    getMyHistory
};
