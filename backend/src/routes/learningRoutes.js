const express = require('express');
const router = express.Router();
const {
    submitProfile,
    startDiagnostic,
    submitDiagnosticAnswer,
    getGapAnalysis,
    getLearningPath,
    completeSession,
    submitRetentionCheck,
    startMasteryTest,
    submitMasteryTest,
    submitReflection,
    getSession,
    getSessionHistory
} = require('../controllers/learningController');
const { protectStudent } = require('../middleware/authMiddleware');

// All routes require student authentication
router.use(protectStudent);

// Stage 1: Profile
router.post('/profile', submitProfile);

// Stage 2: Diagnostic
router.get('/:sessionId/diagnostic/start', startDiagnostic);
router.post('/:sessionId/diagnostic/submit', submitDiagnosticAnswer);

// Stage 3: Gap Analysis
router.get('/:sessionId/gap-analysis', getGapAnalysis);

// Stage 4: Learning Path
router.get('/:sessionId/learning-path', getLearningPath);
router.post('/:sessionId/learning-path/complete', completeSession);

// Stage 5: Retention
router.post('/:sessionId/retention/submit', submitRetentionCheck);

// Stage 6: Mastery
router.get('/:sessionId/mastery/start', startMasteryTest);
router.post('/:sessionId/mastery/submit', submitMasteryTest);

// Stage 7: Reflection
router.post('/:sessionId/reflection/submit', submitReflection);

// History & Status
router.get('/history', getSessionHistory);
router.get('/:sessionId', getSession);

module.exports = router;
