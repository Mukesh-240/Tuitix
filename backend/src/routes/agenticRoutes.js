const express = require('express');
const router = express.Router();
const {
    startAgenticSession,
    getSession,
    getCurriculum,
    getLesson,
    completeLesson,
    getQuiz,
    submitQuiz,
    getSessionSummary,
    getSessionHistory
} = require('../controllers/agenticController');
const { protectStudent } = require('../middleware/authMiddleware');

// All routes require student authentication
router.use(protectStudent);

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

// Start new session (POST: topic, learnerType, depth)
router.post('/start', startAgenticSession);

// Get session history
router.get('/history', getSessionHistory);

// Get specific session
router.get('/:sessionId', getSession);

// ============================================================================
// CURRICULUM
// ============================================================================

// Get or generate curriculum
router.get('/:sessionId/curriculum', getCurriculum);

// ============================================================================
// LESSONS
// ============================================================================

// Get lesson content (generates if not exists)
router.get('/:sessionId/lesson/:index', getLesson);

// Mark lesson as complete
router.post('/:sessionId/lesson/:index/complete', completeLesson);

// ============================================================================
// QUIZZES
// ============================================================================

// Get quiz questions (generates if not exists)
router.get('/:sessionId/quiz/:index', getQuiz);

// Submit quiz answers
router.post('/:sessionId/quiz/:index/submit', submitQuiz);

// ============================================================================
// SUMMARY
// ============================================================================

// Get session summary (what learned, next topics)
router.get('/:sessionId/summary', getSessionSummary);

module.exports = router;
