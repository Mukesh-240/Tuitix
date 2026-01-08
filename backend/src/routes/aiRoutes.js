const express = require('express');
const router = express.Router();
const { chatWithAssistant, executePlannedActions, getAIUsage } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

router.post('/chat', protect, chatWithAssistant);
router.post('/execute', protect, executePlannedActions);
router.get('/usage', protect, getAIUsage);

module.exports = router;
