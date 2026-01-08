const mongoose = require('mongoose');

const feeRecordSchema = new mongoose.Schema({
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
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    month: {
        type: Date, // First day of the month representing the fee cycle
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['paid', 'pending', 'overdue'],
        default: 'pending'
    },
    paidDate: {
        type: Date
    },
    paymentMethod: {
        type: String,
        enum: ['cash', 'online', 'bank_transfer', 'other'],
        default: 'cash'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Unique index to prevent duplicate fee records for same student-class-month
feeRecordSchema.index({ classId: 1, studentId: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('FeeRecord', feeRecordSchema);
