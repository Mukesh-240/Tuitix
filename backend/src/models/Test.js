const mongoose = require('mongoose');

const testSchema = new mongoose.Schema({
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
    testName: {
        type: String,
        required: true,
        trim: true
    },
    subject: {
        type: String,
        enum: ['Math', 'Physics', 'Chemistry', 'Biology', 'English', 'Social Science', 'Computer Science', 'Other'],
        required: true
    },
    maxMarks: {
        type: Number,
        required: true,
        min: 1
    },
    passMarks: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: function (v) {
                return v <= this.maxMarks;
            },
            message: 'Pass marks must be less than or equal to max marks'
        }
    },
    testDate: {
        type: Date,
        required: true
    },
    // Computed stats (updated after marks entry)
    stats: {
        totalStudents: { type: Number, default: 0 },
        presentStudents: { type: Number, default: 0 },
        classAverage: { type: Number, default: 0 },
        passRate: { type: Number, default: 0 },
        highestMarks: { type: Number, default: 0 },
        lowestMarks: { type: Number, default: 0 },
        highestStudent: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
        lowestStudent: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' }
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for efficient queries
testSchema.index({ teacherId: 1, classId: 1, testDate: -1 });
testSchema.index({ teacherId: 1, createdAt: -1 });

module.exports = mongoose.model('Test', testSchema);
