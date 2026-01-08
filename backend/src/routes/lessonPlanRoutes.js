const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    generateLessonPlan,
    confirmLessonPlan,
    getMyLessonPlans,
    getLessonPlan,
    updateLessonPlan,
    deleteLessonPlan
} = require('../controllers/lessonPlanController');

// All routes require teacher authentication
router.use(protect);

// Generate new lesson plan with AI
router.post('/generate', generateLessonPlan);

// Get all my lesson plans
router.get('/', getMyLessonPlans);

// Get single lesson plan
router.get('/:id', getLessonPlan);

// Update lesson plan (inline edits)
router.put('/:id', updateLessonPlan);

// Confirm lesson plan (finalize + calendar sync)
router.post('/:id/confirm', confirmLessonPlan);

// Delete lesson plan
router.delete('/:id', deleteLessonPlan);

module.exports = router;
