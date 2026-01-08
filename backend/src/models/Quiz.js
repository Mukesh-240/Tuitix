const mongoose = require('mongoose');

const quizSchema = new mongoose.Schema({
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
    duration: {
        type: Number, // in minutes
        required: true
    },
    passingScore: {
        type: Number,
        required: true,
        default: 40
    },
    type: {
        type: String,
        enum: ['practice', 'graded', 'mock'],
        default: 'practice'
    },
    settings: {
        shuffleQuestions: { type: Boolean, default: true },
        shuffleOptions: { type: Boolean, default: true },
        negativeMarking: { type: Boolean, default: false },
        showSolutions: {
            type: String,
            enum: ['immediate', 'after_due', 'never'],
            default: 'immediate'
        },
        allowedAttempts: { type: Number, default: 1 } // 0 for unlimited
    },
    questions: [{
        questionText: { type: String, required: true },
        questionType: {
            type: String,
            enum: ['mcq', 'multi_select', 'tf', 'fib', 'short_answer', 'numeric', 'image'],
            required: true
        },
        imageUrl: String,
        options: [String], // For MCQ/TF
        correctAnswer: mongoose.Schema.Types.Mixed, // String, Number, or Array
        explanation: String,
        hint: String,
        difficulty: { type: String, enum: ['easy', 'medium', 'hard'] },
        topic: String,
        points: { type: Number, default: 1 }
    }],
    dueDate: Date,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Quiz', quizSchema);
