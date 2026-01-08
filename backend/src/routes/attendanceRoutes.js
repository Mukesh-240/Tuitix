const express = require('express');
const router = express.Router();
const { getAttendance, markAttendance, getAttendanceAnalysis } = require('../controllers/attendanceController');
const { protect } = require('../middleware/authMiddleware');

router.route('/').get(protect, getAttendance).post(protect, markAttendance);
router.route('/analysis/:classId').get(protect, getAttendanceAnalysis);

module.exports = router;
