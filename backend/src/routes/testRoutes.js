const express = require('express');
const router = express.Router();
const { protect: authenticateTeacher } = require('../middleware/authMiddleware');
const {
    createTest,
    getTests,
    getAllTests,
    addMarks,
    getTestAnalysis,
    getStudentPerformance,
    generateInsights,
    generateStudentAnalysis
} = require('../controllers/testController');

// All routes require teacher authentication
router.use(authenticateTeacher);

// Test CRUD
router.post('/', createTest);
router.get('/all', getAllTests);
router.get('/class/:classId', getTests);

// Marks entry
router.post('/:testId/marks', addMarks);

// Analysis
router.get('/:testId/analysis', getTestAnalysis);
router.get('/student/:studentId/performance', getStudentPerformance);
router.get('/student/:studentId/ai-analysis', generateStudentAnalysis);

// AI Insights
router.get('/insights/generate', generateInsights);

module.exports = router;
