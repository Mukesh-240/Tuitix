const Activity = require('../models/Activity');

const logActivity = async (teacherId, type, title, description, relatedId = null) => {
    try {
        await Activity.create({
            teacherId,
            type,
            title,
            description,
            relatedId
        });
    } catch (error) {
        console.error('Failed to log activity:', error);
        // Don't throw error to prevent blocking main flow
    }
};

module.exports = logActivity;
