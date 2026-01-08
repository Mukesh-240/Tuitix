const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
    assignmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assignment',
        required: true
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'submitted', 'late', 'graded'],
        default: 'pending'
    },
    submittedAt: {
        type: Date
    },
    content: {
        type: String
    },
    attachments: [{
        name: String,
        url: String,
        fileType: String
    }],
    grade: {
        type: Number
    },
    feedback: {
        type: String
    },
    feedbackVoice: {
        type: String // URL to voice note
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('AssignmentSubmission', submissionSchema);
