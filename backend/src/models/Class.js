const mongoose = require('mongoose');

const classSchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    className: {
        type: String,
        required: true
    },
    classColor: {
        type: String,
        required: true
    },
    studentIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
    }],
    defaultMonthlyFee: {
        type: Number,
        default: 0,
        min: 0
    },
    feeDueDayOfMonth: {
        type: Number,
        default: 1,
        min: 1,
        max: 28
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Class', classSchema);
