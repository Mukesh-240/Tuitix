const Attendance = require('../models/Attendance');
const Class = require('../models/Class');
const logActivity = require('../utils/activityLogger');

// @desc    Get attendance for a specific class and date (optional) or monthly range
// @route   GET /api/attendance
// @access  Private
const getAttendance = async (req, res) => {
    const { classId, date } = req.query;

    try {
        let query = {};

        if (req.teacher) {
            query.teacherId = req.teacher.id;
            if (classId) query.classId = classId;
        } else if (req.student) {
            // Find attendance records where this student is present in the records array
            query["records.studentId"] = req.student.id;
        } else {
            return res.status(401).json({ message: 'Not authorized' });
        }

        if (classId && !req.student) query.classId = classId;
        if (date) {
            const d = new Date(date);
            const nextDay = new Date(d);
            nextDay.setDate(d.getDate() + 1);
            query.date = { $gte: d, $lt: nextDay };
        }

        const attendance = await Attendance.find(query)
            .populate('records.studentId', 'name')
            .populate('classId', 'className classColor');
        res.status(200).json(attendance);
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Mark/Update attendance
// @route   POST /api/attendance
// @access  Private
const markAttendance = async (req, res) => {
    const { classId, date, records, notificationSent } = req.body;

    if (!classId || !date || !records) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        // Check if attendance already exists for this class and date
        const d = new Date(date);
        const nextDay = new Date(d);
        nextDay.setDate(d.getDate() + 1);

        let attendance = await Attendance.findOne({
            classId,
            date: { $gte: d, $lt: nextDay }
        });

        if (attendance) {
            // Update existing
            attendance.records = records;
            attendance.notificationSent = notificationSent || attendance.notificationSent;
            await attendance.save();
            return res.status(200).json(attendance);
        }

        // Create new
        attendance = await Attendance.create({
            teacherId: req.teacher.id,
            classId,
            date,
            records,
            notificationSent: notificationSent || false
        });

        res.status(201).json(attendance);

        // Log activity
        logActivity(
            req.teacher.id,
            'test_marks', // Using test_marks icon for attendance activity for now, or add a proper type
            'Attendance Marked',
            `Attendance for ${new Date(date).toLocaleDateString()} has been recorded.`,
            attendance._id
        );
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get attendance analysis for a class
// @route   GET /api/attendance/analysis/:classId
// @access  Private
const getAttendanceAnalysis = async (req, res) => {
    const { classId } = req.params;
    const { startDate, endDate } = req.query;

    try {
        const query = {
            classId,
            teacherId: req.teacher.id,
            date: {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            }
        };

        const sessions = await Attendance.find(query)
            .populate('records.studentId', 'name')
            .sort({ date: 1 });

        const currentClass = await Class.findById(classId).populate('studentIds', 'name');

        if (!currentClass) {
            return res.status(404).json({ message: 'Class not found' });
        }

        const totalStudents = currentClass.studentIds.length;
        const totalSessionsInRange = sessions.length;

        // KPI calculations
        let totalPresentMarks = 0;
        const studentStats = {};

        currentClass.studentIds.forEach(s => {
            studentStats[s._id] = {
                name: s.name,
                present: 0,
                absent: 0
            };
        });

        sessions.forEach(session => {
            session.records.forEach(record => {
                const sId = record.studentId?._id?.toString() || record.studentId?.toString();
                if (studentStats[sId]) {
                    if (record.status === 'present') {
                        studentStats[sId].present++;
                        totalPresentMarks++;
                    } else {
                        studentStats[sId].absent++;
                    }
                }
            });
        });

        const studentList = Object.keys(studentStats).map(id => {
            const stats = studentStats[id];
            const pct = totalSessionsInRange > 0 ? (stats.present / totalSessionsInRange) * 100 : 0;
            return {
                id,
                name: stats.name,
                present: stats.present,
                absent: stats.absent,
                attendancePercent: parseFloat(pct.toFixed(1))
            };
        });

        const overallPct = (totalSessionsInRange > 0 && totalStudents > 0)
            ? (totalPresentMarks / (totalSessionsInRange * totalStudents)) * 100
            : 0;

        const sortedByAttendance = [...studentList].sort((a, b) => b.attendancePercent - a.attendancePercent);

        // Trends (Line Chart)
        const trends = sessions.map(s => {
            const presentInSession = s.records.filter(r => r.status === 'present').length;
            const pct = totalStudents > 0 ? (presentInSession / totalStudents) * 100 : 0;
            return {
                date: s.date.toISOString().split('T')[0],
                attendance: parseFloat(pct.toFixed(1))
            };
        });

        // Patterns (Weekday Bar Chart)
        const weekdayStats = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 0: [] }; // Mon-Sun
        sessions.forEach(s => {
            const day = new Date(s.date).getDay();
            const presentInSession = s.records.filter(r => r.status === 'present').length;
            const pct = totalStudents > 0 ? (presentInSession / totalStudents) * 100 : 0;
            weekdayStats[day].push(pct);
        });

        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const patterns = [1, 2, 3, 4, 5, 6, 0].map(day => {
            const group = weekdayStats[day];
            const avg = group.length > 0 ? group.reduce((a, b) => a + b, 0) / group.length : 0;
            return {
                day: dayNames[day],
                attendance: parseFloat(avg.toFixed(1))
            };
        });

        res.status(200).json({
            kpis: {
                overallPct: parseFloat(overallPct.toFixed(1)),
                totalSessions: totalSessionsInRange,
                topStudent: sortedByAttendance[0] || null,
                bottomStudent: sortedByAttendance[sortedByAttendance.length - 1] || null
            },
            trends,
            breakdown: [
                { name: 'Present', value: totalPresentMarks },
                { name: 'Absent', value: (totalSessionsInRange * totalStudents) - totalPresentMarks }
            ],
            patterns,
            rankings: {
                highest: sortedByAttendance.slice(0, 5),
                lowest: [...studentList].sort((a, b) => a.attendancePercent - b.attendancePercent).slice(0, 5)
            },
            fullTable: studentList
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getAttendance,
    markAttendance,
    getAttendanceAnalysis
};
