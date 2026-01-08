
const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    classId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class',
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
    type: {
        type: String,
        enum: ['homework', 'project', 'worksheet', 'essay'],
        default: 'homework'
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium'
    },
    dueDate: {
        type: Date,
        required: true
    },
    maxMarks: {
        type: Number,
        required: true,
        default: 100
    },
    requiresFileUpload: {
        type: Boolean,
        default: false
    },
    attachments: [{
        name: String,
        url: String,
        fileType: String
    }],
    rubric: [{
        criterion: String,
        points: Number
    }],
    latePenalty: {
        type: Number, // Percentage per day
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Assignment', assignmentSchema);
