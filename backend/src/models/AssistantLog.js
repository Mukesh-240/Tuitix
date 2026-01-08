const mongoose = require('mongoose');

const assistantLogSchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    userMessage: {
        type: String,
        required: true
    },
    plan: {
        type: Object // Stores the generated PLAN JSON
    },
    executed: {
        type: Boolean,
        default: false
    },
    toolExecutionResults: [
        {
            tool: String,
            args: Object,
            result: Object,
            success: Boolean,
            error: String
        }
    ],
    timestamp: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('AssistantLog', assistantLogSchema);
