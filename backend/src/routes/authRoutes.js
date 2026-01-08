const express = require('express');
const router = express.Router();
const { registerTeacher, loginTeacher, getMe, loginStudent, verifyOTP, firebaseTeacherAuth } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/teacher/register', registerTeacher);
router.post('/teacher/login', loginTeacher);
router.post('/teacher/firebase', firebaseTeacherAuth);
router.get('/me', protect, getMe);

router.post('/student/login', loginStudent);
router.post('/student/register-password', registerStudentPassword);

module.exports = router;
