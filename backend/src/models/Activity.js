const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    type: {
        type: String,
        enum: ['student_added', 'test_marks', 'assignment_created', 'fee_payment', 'material_added', 'class_created'],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    relatedId: {
        type: mongoose.Schema.Types.ObjectId,
        // Dynamic reference not easily enforceable in simple Mongoose without populate options
        // We'll store the ID and handle references manually if needed
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for getting recent activities quickly
activitySchema.index({ teacherId: 1, createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
