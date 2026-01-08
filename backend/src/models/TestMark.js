const mongoose = require('mongoose');

const testMarkSchema = new mongoose.Schema({
    testId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Test',
        required: true
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    marks: {
        type: Number,
        default: null // null if absent
    },
    status: {
        type: String,
        enum: ['present', 'absent'],
        default: 'present'
    },
    // Performance tracking
    percentile: { type: Number, default: 0 },
    rank: { type: Number, default: 0 },
    grade: {
        type: String,
        enum: ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F', null],
        default: null
    },
    // Comparison with previous test
    previousMarks: { type: Number, default: null },
    marksChange: { type: Number, default: 0 },
    rankChange: { type: Number, default: 0 },

    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Compound index for unique student per test
testMarkSchema.index({ testId: 1, studentId: 1 }, { unique: true });
testMarkSchema.index({ studentId: 1, createdAt: -1 });

// Helper to calculate grade based on percentage
testMarkSchema.methods.calculateGrade = function (maxMarks) {
    if (this.status === 'absent' || this.marks === null) return null;
    const percentage = (this.marks / maxMarks) * 100;
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C+';
    if (percentage >= 40) return 'C';
    if (percentage >= 33) return 'D';
    return 'F';
};

module.exports = mongoose.model('TestMark', testMarkSchema);
