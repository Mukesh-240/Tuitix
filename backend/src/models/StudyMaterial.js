const mongoose = require('mongoose');

const studyMaterialSchema = new mongoose.Schema({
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
        type: String
    },
    type: {
        type: String,
        enum: ['pdf', 'video', 'link', 'text'],
        required: true
    },
    url: {
        type: String,
        required: true
    },
    duration: {
        type: Number, // in minutes
        default: 0
    },
    subject: {
        type: String
    },
    topic: {
        type: String
    },
    difficulty: {
        type: String,
        enum: ['basic', 'intermediate', 'advanced'],
        default: 'intermediate'
    },
    tags: [String],
    isPinned: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('StudyMaterial', studyMaterialSchema);
