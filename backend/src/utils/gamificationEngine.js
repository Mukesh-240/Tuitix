const { GamificationStats, PointTransaction } = require('../models/Gamification');

/**
 * Utility to award points and XP to a student
 */
const awardPoints = async (studentId, points, xp, reason, relatedEntityId = null) => {
    try {
        // 1. Create transaction record
        await PointTransaction.create({
            studentId,
            points,
            xp,
            reason,
            relatedEntityId
        });

        // 2. Update/Create summary stats
        let stats = await GamificationStats.findOne({ studentId });
        if (!stats) {
            stats = new GamificationStats({ studentId });
        }

        stats.points += points;
        stats.xp += xp;

        // Level up logic (Simple: every 100 XP is a new level)
        // More complex logic can be added later
        stats.level = Math.floor(stats.xp / 100) + 1;

        // 3. Streak logic
        const now = new Date();
        const lastAction = stats.streak.lastActionDate;

        if (!lastAction) {
            stats.streak.current = 1;
        } else {
            const diffTime = Math.abs(now - lastAction);
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays === 1) {
                // Consecutive day
                stats.streak.current += 1;
            } else if (diffDays > 1) {
                // Streak broken
                stats.streak.current = 1;
            }
            // If diffDays is 0, they already active today, no change to current streak count
        }

        if (stats.streak.current > (stats.streak.longest || 0)) {
            stats.streak.longest = stats.streak.current;
        }

        stats.streak.lastActionDate = now;
        stats.updatedAt = now;

        await stats.save();
        return stats;
    } catch (error) {
        console.error('Gamification Error:', error);
        // Don't throw, we don't want to break the main flow (submission/quiz) if points fail
        return null;
    }
};

module.exports = { awardPoints };
