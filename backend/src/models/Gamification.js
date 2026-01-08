const mongoose = require('mongoose');

// Summary table for student level and stats
const gamificationStatsSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
        unique: true
    },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
    points: { type: Number, default: 0 },
    streak: {
        current: { type: Number, default: 0 },
        longest: { type: Number, default: 0 },
        lastActionDate: { type: Date }
    },
    badges: [{
        badgeId: String,
        earnedAt: { type: Date, default: Date.now }
    }],
    updatedAt: { type: Date, default: Date.now }
});

// History of point transactions
const pointTransactionSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    points: { type: Number, required: true },
    xp: { type: Number, required: true },
    reason: { type: String, required: true },
    relatedEntityId: mongoose.Schema.Types.ObjectId, // ID of assignment, quiz, etc.
    timestamp: { type: Date, default: Date.now }
});

const GamificationStats = mongoose.model('GamificationStats', gamificationStatsSchema);
const PointTransaction = mongoose.model('PointTransaction', pointTransactionSchema);

module.exports = { GamificationStats, PointTransaction };
