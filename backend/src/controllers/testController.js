const Test = require('../models/Test');
const TestMark = require('../models/TestMark');
const Student = require('../models/Student');
const Class = require('../models/Class');
const Attendance = require('../models/Attendance');
const FeeRecord = require('../models/FeeRecord');
const { Mistral } = require('@mistralai/mistralai');

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

// ============================================================================
// CREATE TEST
// ============================================================================
const createTest = async (req, res) => {
    try {
        const { classId, testName, subject, maxMarks, passMarks, testDate } = req.body;

        // Validate class belongs to teacher
        const classData = await Class.findOne({ _id: classId, teacherId: req.teacher._id });
        if (!classData) {
            return res.status(404).json({ message: 'Class not found' });
        }

        const test = new Test({
            teacherId: req.teacher._id,
            classId,
            testName,
            subject,
            maxMarks,
            passMarks,
            testDate: new Date(testDate),
            stats: {
                totalStudents: classData.studentIds?.length || 0
            }
        });

        await test.save();

        res.status(201).json({
            message: 'Test created successfully',
            test,
            studentCount: classData.studentIds?.length || 0
        });
    } catch (error) {
        console.error('[createTest] Error:', error);
        res.status(500).json({ message: 'Failed to create test: ' + error.message });
    }
};

// ============================================================================
// GET TESTS FOR CLASS
// ============================================================================
const getTests = async (req, res) => {
    try {
        const { classId } = req.params;

        const tests = await Test.find({
            teacherId: req.teacher._id,
            classId
        })
            .sort({ testDate: -1 })
            .lean();

        res.json(tests);
    } catch (error) {
        console.error('[getTests] Error:', error);
        res.status(500).json({ message: 'Failed to fetch tests' });
    }
};

// ============================================================================
// GET ALL TESTS (FOR TEACHER)
// ============================================================================
const getAllTests = async (req, res) => {
    try {
        const tests = await Test.find({ teacherId: req.teacher._id })
            .populate('classId', 'className classColor')
            .sort({ testDate: -1 })
            .lean();

        res.json(tests);
    } catch (error) {
        console.error('[getAllTests] Error:', error);
        res.status(500).json({ message: 'Failed to fetch tests' });
    }
};

// ============================================================================
// ADD/UPDATE MARKS (BULK)
// ============================================================================
const addMarks = async (req, res) => {
    try {
        const { testId } = req.params;
        const { marks } = req.body; // Array of { studentId, marks, status }

        const test = await Test.findOne({ _id: testId, teacherId: req.teacher._id });
        if (!test) {
            return res.status(404).json({ message: 'Test not found' });
        }

        // Get previous test for comparison
        const previousTest = await Test.findOne({
            teacherId: req.teacher._id,
            classId: test.classId,
            testDate: { $lt: test.testDate }
        }).sort({ testDate: -1 });

        let previousMarksMap = {};
        let previousRanksMap = {};
        if (previousTest) {
            const prevMarks = await TestMark.find({ testId: previousTest._id }).lean();
            prevMarks.forEach(m => {
                previousMarksMap[m.studentId.toString()] = m.marks;
                previousRanksMap[m.studentId.toString()] = m.rank;
            });
        }

        // Upsert all marks
        const bulkOps = marks.map(m => ({
            updateOne: {
                filter: { testId, studentId: m.studentId },
                update: {
                    $set: {
                        marks: m.status === 'absent' ? null : m.marks,
                        status: m.status || 'present',
                        previousMarks: previousMarksMap[m.studentId] || null,
                        marksChange: m.status === 'absent' ? 0 :
                            (m.marks - (previousMarksMap[m.studentId] || m.marks))
                    }
                },
                upsert: true
            }
        }));

        await TestMark.bulkWrite(bulkOps);

        // Calculate ranks and grades
        const allMarks = await TestMark.find({ testId, status: 'present' })
            .sort({ marks: -1 })
            .lean();

        const rankUpdates = allMarks.map((m, idx) => ({
            updateOne: {
                filter: { _id: m._id },
                update: {
                    $set: {
                        rank: idx + 1,
                        percentile: ((allMarks.length - idx) / allMarks.length) * 100,
                        grade: calculateGrade(m.marks, test.maxMarks),
                        rankChange: previousRanksMap[m.studentId?.toString()]
                            ? previousRanksMap[m.studentId.toString()] - (idx + 1)
                            : 0
                    }
                }
            }
        }));

        await TestMark.bulkWrite(rankUpdates);

        // Update test stats
        const presentStudents = marks.filter(m => m.status === 'present').length;
        const presentMarks = marks.filter(m => m.status === 'present').map(m => m.marks);
        const avgMarks = presentMarks.length > 0
            ? presentMarks.reduce((a, b) => a + b, 0) / presentMarks.length
            : 0;
        const passCount = presentMarks.filter(m => m >= test.passMarks).length;
        const highestMark = Math.max(...presentMarks, 0);
        const lowestMark = presentMarks.length > 0 ? Math.min(...presentMarks) : 0;

        const highestStudent = marks.find(m => m.marks === highestMark);
        const lowestStudent = marks.find(m => m.marks === lowestMark);

        test.stats = {
            totalStudents: marks.length,
            presentStudents,
            classAverage: Math.round((avgMarks / test.maxMarks) * 100),
            passRate: presentStudents > 0 ? Math.round((passCount / presentStudents) * 100) : 0,
            highestMarks: highestMark,
            lowestMarks: lowestMark,
            highestStudent: highestStudent?.studentId,
            lowestStudent: lowestStudent?.studentId
        };

        await test.save();

        // Log Activity
        const logActivity = require('../utils/activityLogger');
        await logActivity(
            req.teacher._id,
            'test_marks',
            'Test Marks Uploaded',
            `Marks uploaded for ${test.testName} (${test.classId?.className || 'Unknown Class'})`,
            test._id
        );

        res.json({
            message: 'Marks saved successfully',
            stats: test.stats,
            presentCount: presentStudents,
            absentCount: marks.length - presentStudents
        });
    } catch (error) {
        console.error('[addMarks] Error:', error);
        res.status(500).json({ message: 'Failed to save marks: ' + error.message });
    }
};

// Helper function
function calculateGrade(marks, maxMarks) {
    if (marks === null) return null;
    const percentage = (marks / maxMarks) * 100;
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C+';
    if (percentage >= 40) return 'C';
    if (percentage >= 33) return 'D';
    return 'F';
}

// ============================================================================
// GET TEST ANALYSIS
// ============================================================================
const getTestAnalysis = async (req, res) => {
    try {
        const { testId } = req.params;

        const test = await Test.findOne({ _id: testId, teacherId: req.teacher._id })
            .populate('classId', 'className')
            .lean();

        if (!test) {
            return res.status(404).json({ message: 'Test not found' });
        }

        const marks = await TestMark.find({ testId })
            .populate('studentId', 'name phoneNumber')
            .sort({ rank: 1 })
            .lean();

        // Distribution buckets
        const distribution = [
            { range: '0-50', count: 0, color: '#EF4444' },
            { range: '50-60', count: 0, color: '#F59E0B' },
            { range: '60-70', count: 0, color: '#F59E0B' },
            { range: '70-80', count: 0, color: '#10B981' },
            { range: '80-90', count: 0, color: '#10B981' },
            { range: '90-100', count: 0, color: '#FBBF24' }
        ];

        marks.forEach(m => {
            if (m.status === 'absent') return;
            const pct = (m.marks / test.maxMarks) * 100;
            if (pct < 50) distribution[0].count++;
            else if (pct < 60) distribution[1].count++;
            else if (pct < 70) distribution[2].count++;
            else if (pct < 80) distribution[3].count++;
            else if (pct < 90) distribution[4].count++;
            else distribution[5].count++;
        });

        // Top & struggling students
        const presentMarks = marks.filter(m => m.status === 'present');
        const topPerformers = presentMarks.slice(0, 5).map(m => ({
            id: m.studentId?._id,
            name: m.studentId?.name,
            marks: m.marks,
            grade: m.grade,
            rank: m.rank,
            rankChange: m.rankChange,
            isRisingStar: m.rankChange >= 3
        }));

        const strugglingStudents = presentMarks
            .filter(m => (m.marks / test.maxMarks) * 100 < 60)
            .map(m => ({
                id: m.studentId?._id,
                name: m.studentId?.name,
                marks: m.marks,
                percentage: Math.round((m.marks / test.maxMarks) * 100),
                grade: m.grade,
                rankChange: m.rankChange
            }));

        res.json({
            test,
            stats: test.stats,
            distribution,
            topPerformers,
            strugglingStudents,
            allStudents: marks.map(m => ({
                id: m.studentId?._id,
                name: m.studentId?.name,
                marks: m.marks,
                status: m.status,
                grade: m.grade,
                rank: m.rank,
                percentile: m.percentile,
                rankChange: m.rankChange,
                marksChange: m.marksChange
            }))
        });
    } catch (error) {
        console.error('[getTestAnalysis] Error:', error);
        res.status(500).json({ message: 'Failed to fetch analysis' });
    }
};

// ============================================================================
// GET STUDENT PERFORMANCE HISTORY
// ============================================================================
const getStudentPerformance = async (req, res) => {
    try {
        const { studentId } = req.params;

        const student = await Student.findOne({
            _id: studentId,
            teacherId: req.teacher._id
        }).lean();

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Get all test marks for this student
        const testMarks = await TestMark.find({ studentId })
            .populate({
                path: 'testId',
                select: 'testName subject maxMarks passMarks testDate classId'
            })
            .sort({ 'testId.testDate': -1 })
            .lean();

        // Calculate overall stats
        const presentTests = testMarks.filter(tm => tm.status === 'present');
        const totalMarks = presentTests.reduce((sum, tm) => sum + tm.marks, 0);
        const totalMaxMarks = presentTests.reduce((sum, tm) => sum + tm.testId.maxMarks, 0);
        const overallPercentage = totalMaxMarks > 0 ? Math.round((totalMarks / totalMaxMarks) * 100) : 0;

        // Subject-wise breakdown
        const subjectStats = {};
        presentTests.forEach(tm => {
            const subject = tm.testId.subject;
            if (!subjectStats[subject]) {
                subjectStats[subject] = { total: 0, maxTotal: 0, tests: 0 };
            }
            subjectStats[subject].total += tm.marks;
            subjectStats[subject].maxTotal += tm.testId.maxMarks;
            subjectStats[subject].tests++;
        });

        const subjectBreakdown = Object.entries(subjectStats).map(([subject, stats]) => ({
            subject,
            percentage: Math.round((stats.total / stats.maxTotal) * 100),
            tests: stats.tests,
            trend: 'stable' // Can be enhanced with trend calculation
        }));

        // Trend data for chart
        const trendData = presentTests
            .sort((a, b) => new Date(a.testId.testDate) - new Date(b.testId.testDate))
            .map(tm => ({
                date: tm.testId.testDate,
                testName: tm.testId.testName,
                percentage: Math.round((tm.marks / tm.testId.maxMarks) * 100),
                rank: tm.rank
            }));

        // Get attendance data
        const attendance = await Attendance.find({
            studentId,
            teacherId: req.teacher._id
        }).lean();
        const attendancePercent = attendance.length > 0
            ? Math.round((attendance.filter(a => a.status === 'present').length / attendance.length) * 100)
            : 0;

        // Get fee status
        const latestFee = await FeeRecord.findOne({ studentId })
            .sort({ createdAt: -1 })
            .lean();
        const feeStatus = latestFee?.status || 'unknown';

        res.json({
            student,
            overallPercentage,
            testCount: presentTests.length,
            currentRank: presentTests[0]?.rank || null,
            rankHistory: trendData.map(t => t.rank),
            subjectBreakdown,
            trendData,
            attendancePercent,
            feeStatus,
            recentTests: testMarks.slice(0, 10)
        });
    } catch (error) {
        console.error('[getStudentPerformance] Error:', error);
        res.status(500).json({ message: 'Failed to fetch student performance' });
    }
};

// ============================================================================
// GENERATE AI INSIGHTS
// ============================================================================
const generateInsights = async (req, res) => {
    try {
        // Fetch all data for analysis
        const tests = await Test.find({ teacherId: req.teacher._id })
            .populate('classId', 'className')
            .lean();

        const testMarks = await TestMark.find({
            testId: { $in: tests.map(t => t._id) }
        }).populate('studentId', 'name').lean();

        const attendance = await Attendance.find({ teacherId: req.teacher._id }).lean();
        const feeRecords = await FeeRecord.find({ teacherId: req.teacher._id }).lean();

        // Prepare data summary for AI
        const dataSummary = {
            testsCount: tests.length,
            studentsWithMarks: [...new Set(testMarks.map(tm => tm.studentId?._id?.toString()))].length,
            averageClassScore: tests.reduce((sum, t) => sum + (t.stats?.classAverage || 0), 0) / (tests.length || 1),

            // Find students with significant grade drops
            gradeDrops: findGradeDrops(testMarks, tests),

            // Find low attendance students
            lowAttendance: findLowAttendance(attendance),

            // Find fee defaults
            feeDefaults: findFeeDefaults(feeRecords),

            // Find improvements
            improvements: findImprovements(testMarks, tests)
        };

        // Generate AI insights
        const prompt = `Analyze this teacher's data and generate actionable insights:

Data Summary:
- Total Tests: ${dataSummary.testsCount}
- Students Tracked: ${dataSummary.studentsWithMarks}
- Average Class Score: ${dataSummary.averageClassScore}%

Students with Grade Drops (>20%): ${JSON.stringify(dataSummary.gradeDrops.slice(0, 5))}
Low Attendance Students (<80%): ${JSON.stringify(dataSummary.lowAttendance.slice(0, 5))}
Fee Defaults (3+ months): ${dataSummary.feeDefaults.length} students
Significant Improvements (>15%): ${JSON.stringify(dataSummary.improvements.slice(0, 5))}

Generate a JSON response with:
{
    "urgentAlerts": [{"title": "...", "description": "...", "studentName": "...", "riskLevel": "high|medium", "recommendations": ["...", "..."]}],
    "moderateAlerts": [{"title": "...", "description": "..."}],
    "positiveNews": [{"title": "...", "description": "...", "studentName": "..."}],
    "patterns": [{"pattern": "...", "affectedCount": X, "insight": "..."}],
    "predictions": [{"prediction": "...", "confidence": X}]
}

Focus on actionable insights. Limit to 5 items per category.`;

        const chatResponse = await mistral.chat.complete({
            model: 'mistral-large-latest',
            messages: [{ role: 'user', content: prompt }],
            responseFormat: { type: 'json_object' }
        });

        let insights = {};
        try {
            insights = JSON.parse(chatResponse.choices[0].message.content);
        } catch {
            insights = {
                urgentAlerts: dataSummary.gradeDrops.map(d => ({
                    title: 'Grade Drop Alert',
                    description: `${d.name}: ${d.previousPct}% → ${d.currentPct}%`,
                    studentName: d.name,
                    riskLevel: 'high',
                    recommendations: ['Schedule 1-on-1 session', 'Daily practice']
                })),
                positiveNews: dataSummary.improvements.map(i => ({
                    title: 'Improvement',
                    description: `${i.name} improved by ${i.improvement}%`,
                    studentName: i.name
                })),
                patterns: [],
                predictions: []
            };
        }

        res.json({
            summary: dataSummary,
            insights,
            generatedAt: new Date()
        });
    } catch (error) {
        console.error('[generateInsights] Error:', error);
        res.status(500).json({ message: 'Failed to generate insights: ' + error.message });
    }
};

// Helper functions for data analysis
function findGradeDrops(testMarks, tests) {
    const studentTests = {};
    testMarks.forEach(tm => {
        const sid = tm.studentId?._id?.toString();
        if (!sid) return;
        if (!studentTests[sid]) studentTests[sid] = { name: tm.studentId?.name, tests: [] };
        const test = tests.find(t => t._id.toString() === tm.testId?.toString());
        if (test && tm.status === 'present') {
            studentTests[sid].tests.push({
                date: test.testDate,
                pct: Math.round((tm.marks / test.maxMarks) * 100)
            });
        }
    });

    const drops = [];
    Object.values(studentTests).forEach(s => {
        if (s.tests.length < 2) return;
        s.tests.sort((a, b) => new Date(b.date) - new Date(a.date));
        const current = s.tests[0].pct;
        const previous = s.tests[1].pct;
        if (previous - current >= 20) {
            drops.push({ name: s.name, previousPct: previous, currentPct: current, drop: previous - current });
        }
    });

    return drops.sort((a, b) => b.drop - a.drop);
}

function findLowAttendance(attendance) {
    const studentAttendance = {};
    attendance.forEach(a => {
        const sid = a.studentId?.toString();
        if (!sid) return;
        if (!studentAttendance[sid]) studentAttendance[sid] = { present: 0, total: 0 };
        studentAttendance[sid].total++;
        if (a.status === 'present') studentAttendance[sid].present++;
    });

    return Object.entries(studentAttendance)
        .map(([id, data]) => ({
            studentId: id,
            percentage: Math.round((data.present / data.total) * 100)
        }))
        .filter(s => s.percentage < 80)
        .sort((a, b) => a.percentage - b.percentage);
}

function findFeeDefaults(feeRecords) {
    const now = new Date();
    const threeMonthsAgo = new Date(now.setMonth(now.getMonth() - 3));

    return feeRecords.filter(f =>
        f.status === 'overdue' && new Date(f.dueDate) < threeMonthsAgo
    );
}

function findImprovements(testMarks, tests) {
    const studentTests = {};
    testMarks.forEach(tm => {
        const sid = tm.studentId?._id?.toString();
        if (!sid) return;
        if (!studentTests[sid]) studentTests[sid] = { name: tm.studentId?.name, tests: [] };
        const test = tests.find(t => t._id.toString() === tm.testId?.toString());
        if (test && tm.status === 'present') {
            studentTests[sid].tests.push({
                date: test.testDate,
                pct: Math.round((tm.marks / test.maxMarks) * 100)
            });
        }
    });

    const improvements = [];
    Object.values(studentTests).forEach(s => {
        if (s.tests.length < 2) return;
        s.tests.sort((a, b) => new Date(b.date) - new Date(a.date));
        const current = s.tests[0].pct;
        const previous = s.tests[1].pct;
        if (current - previous >= 15) {
            improvements.push({ name: s.name, previousPct: previous, currentPct: current, improvement: current - previous });
        }
    });

    return improvements.sort((a, b) => b.improvement - a.improvement);
}

// ============================================================================
// GENERATE STUDENT AI ANALYSIS
// ============================================================================
const generateStudentAnalysis = async (req, res) => {
    try {
        const { studentId } = req.params;

        // Get student performance data
        const perfData = await getStudentPerformanceData(studentId, req.teacher._id);
        if (!perfData) {
            return res.status(404).json({ message: 'Student not found' });
        }

        const prompt = `Analyze this student deeply:
Student: ${perfData.student.name}
Test History: ${JSON.stringify(perfData.trendData)}
Overall Percentage: ${perfData.overallPercentage}%
Attendance: ${perfData.attendancePercent}%
Fee Status: ${perfData.feeStatus}
Subject Breakdown: ${JSON.stringify(perfData.subjectBreakdown)}

Generate a comprehensive JSON analysis:
{
    "strengths": ["strength 1", "strength 2"],
    "weaknesses": ["weakness 1", "weakness 2"],
    "trends": {
        "improving": true/false,
        "subjects": {"Math": "improving", "English": "declining"}
    },
    "predictions": {
        "nextTestScore": "80-85%",
        "riskLevel": "low | medium | high"
    },
    "recommendations": ["Action 1", "Action 2", "Action 3"],
    "parentSummary": "Brief 3-4 sentence summary for parents"
}`;

        const chatResponse = await mistral.chat.complete({
            model: 'mistral-large-latest',
            messages: [{ role: 'user', content: prompt }],
            responseFormat: { type: 'json_object' }
        });

        let analysis = {};
        try {
            analysis = JSON.parse(chatResponse.choices[0].message.content);
        } catch {
            analysis = {
                strengths: ['Consistent attendance'],
                weaknesses: ['Needs more practice'],
                trends: { improving: perfData.overallPercentage > 60 },
                predictions: { nextTestScore: `${perfData.overallPercentage - 5}-${perfData.overallPercentage + 5}%` },
                recommendations: ['Regular practice', 'Focus on weak subjects'],
                parentSummary: `${perfData.student.name} has an overall score of ${perfData.overallPercentage}%.`
            };
        }

        res.json({
            ...perfData,
            aiAnalysis: analysis,
            generatedAt: new Date()
        });
    } catch (error) {
        console.error('[generateStudentAnalysis] Error:', error);
        res.status(500).json({ message: 'Failed to generate analysis: ' + error.message });
    }
};

// Helper to get student performance data
async function getStudentPerformanceData(studentId, teacherId) {
    const student = await Student.findOne({ _id: studentId, teacherId }).lean();
    if (!student) return null;

    const testMarks = await TestMark.find({ studentId })
        .populate({ path: 'testId', select: 'testName subject maxMarks testDate' })
        .lean();

    const presentTests = testMarks.filter(tm => tm.status === 'present');
    const totalMarks = presentTests.reduce((sum, tm) => sum + tm.marks, 0);
    const totalMaxMarks = presentTests.reduce((sum, tm) => sum + tm.testId.maxMarks, 0);

    const subjectStats = {};
    presentTests.forEach(tm => {
        const subject = tm.testId.subject;
        if (!subjectStats[subject]) subjectStats[subject] = { total: 0, maxTotal: 0 };
        subjectStats[subject].total += tm.marks;
        subjectStats[subject].maxTotal += tm.testId.maxMarks;
    });

    const attendance = await Attendance.find({ studentId, teacherId }).lean();
    const latestFee = await FeeRecord.findOne({ studentId }).sort({ createdAt: -1 }).lean();

    return {
        student,
        overallPercentage: totalMaxMarks > 0 ? Math.round((totalMarks / totalMaxMarks) * 100) : 0,
        subjectBreakdown: Object.entries(subjectStats).map(([subject, s]) => ({
            subject,
            percentage: Math.round((s.total / s.maxTotal) * 100)
        })),
        trendData: presentTests.map(tm => ({
            testName: tm.testId.testName,
            percentage: Math.round((tm.marks / tm.testId.maxMarks) * 100)
        })),
        attendancePercent: attendance.length > 0
            ? Math.round((attendance.filter(a => a.status === 'present').length / attendance.length) * 100)
            : 0,
        feeStatus: latestFee?.status || 'unknown'
    };
}

module.exports = {
    createTest,
    getTests,
    getAllTests,
    addMarks,
    getTestAnalysis,
    getStudentPerformance,
    generateInsights,
    generateStudentAnalysis
};
