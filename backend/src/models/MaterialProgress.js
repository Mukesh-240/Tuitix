const mongoose = require('mongoose');

const materialProgressSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    materialId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'StudyMaterial',
        required: true
    },
    progressPercent: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
    },
    timeSpent: {
        type: Number, // in minutes
        default: 0
    },
    isBookmarked: {
        type: Boolean,
        default: false
    },
    understanding: {
        type: String,
        enum: ['yes', 'somewhat', 'no', 'not_rated'],
        default: 'not_rated'
    },
    lastAccessed: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('MaterialProgress', materialProgressSchema);
