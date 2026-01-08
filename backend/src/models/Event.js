const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    classId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class'
        // No longer required - lesson plan events don't need a class
    },
    lessonPlanId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'LessonPlan'
    },
    eventType: {
        type: String,
        enum: ['class', 'test', 'session', 'lesson', 'quiz'],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String
    },
    date: {
        type: Date,
        required: true
    },
    startTime: {
        type: String, // Storing as string "HH:MM" usually easiest, or Date
        required: true
    },
    endTime: {
        type: String, // Storing as string "HH:MM"
        required: true
    },
    venue: {
        type: String
    },
    notificationSent: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Event', eventSchema);
