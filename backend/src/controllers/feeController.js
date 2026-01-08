const FeeRecord = require('../models/FeeRecord');
const Class = require('../models/Class');
const Student = require('../models/Student');
const { startOfMonth, endOfMonth, subMonths, format } = require('date-fns');

// @desc    Get Fee Analysis for a Class
// @route   GET /api/fees/analysis/:classId
// @access  Private
const getFeeAnalysis = async (req, res) => {
    try {
        const { classId } = req.params;
        const { month } = req.query; // 'YYYY-MM-DD' - default to current month

        const targetDate = month ? new Date(month) : new Date();
        const start = startOfMonth(targetDate);
        const end = endOfMonth(targetDate);

        // 1. Fetch Class and Students
        const classDoc = await Class.findById(classId).populate('studentIds');
        if (!classDoc) return res.status(404).json({ message: 'Class not found' });

        if (classDoc.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        const students = classDoc.studentIds.filter(s => s);

        // 2. Fetch Paid Records for this month
        const records = await FeeRecord.find({
            classId,
            month: start, // Assuming we store 1st of month
            status: 'paid'
        });

        // 3. Calculate KPIs
        const totalStudents = students.length;

        let totalExpected = 0;
        let totalCollected = 0;
        const studentStatusList = [];

        // Check if query month is current month to allow fallback to student.feesStatus
        const isCurrentMonth = format(start, 'yyyy-MM') === format(startOfMonth(new Date()), 'yyyy-MM');

        // Build status list
        for (const student of students) {
            let expectedAmount = student.customMonthlyFee !== null && student.customMonthlyFee !== undefined
                ? student.customMonthlyFee
                : classDoc.defaultMonthlyFee;

            const record = records.find(r => r.studentId.toString() === student._id.toString());

            // Fallback logic
            let isPaid = !!record;
            let collectedAmount = record ? record.amount : 0;

            if (!isPaid && isCurrentMonth && student.feesStatus) {
                isPaid = true;
                collectedAmount = expectedAmount;
            }

            totalExpected += expectedAmount;
            if (isPaid) totalCollected += collectedAmount;

            studentStatusList.push({
                _id: student._id,
                name: student.name,
                phoneNumber: student.phoneNumber,
                expectedAmount,
                paidAmount: collectedAmount,
                status: isPaid ? 'paid' : 'pending',
                paidDate: record?.paidDate || (isPaid && !record ? new Date() : null),
                paymentMethod: record?.paymentMethod || null
            });
        }

        const collectionRate = totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 0;
        const paidCount = students.filter(s => {
            const rec = records.find(r => r.studentId.toString() === s._id.toString());
            if (rec) return true;
            return isCurrentMonth && s.feesStatus; // Count legacy status
        }).length;

        const pendingCount = totalStudents - paidCount;

        // 4. Trend Analysis (Last 6 months)
        const trends = [];
        for (let i = 5; i >= 0; i--) {
            const d = subMonths(new Date(), i);
            const mStart = startOfMonth(d);

            // This is expensive in loop, but acceptable for MVP
            const mRecords = await FeeRecord.find({
                classId,
                month: mStart,
                status: 'paid'
            });

            const collected = mRecords.reduce((sum, r) => sum + r.amount, 0);
            trends.push({
                month: format(d, 'MMM'),
                collected
            });
        }

        res.json({
            kpis: {
                totalExpected,
                totalCollected,
                collectionRate,
                paidCount,
                pendingCount,
                totalStudents // Added for frontend empty check
            },
            studentTable: studentStatusList,
            trends,
            classDetails: {
                className: classDoc.className,
                classColor: classDoc.classColor,
                feeDueDay: classDoc.feeDueDayOfMonth
            }
        });

    } catch (error) {
        console.error('Fee Analysis Error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Record a Payment
// @route   POST /api/fees/pay
// @access  Private
const recordPayment = async (req, res) => {
    try {
        const { classId, studentId, amount, month, paymentMethod } = req.body;

        const mStart = startOfMonth(new Date(month));

        // Create or Update
        const record = await FeeRecord.findOneAndUpdate(
            { classId, studentId, month: mStart },
            {
                teacherId: req.teacher.id,
                amount,
                status: 'paid',
                paidDate: new Date(),
                paymentMethod: paymentMethod || 'cash'
            },
            { upsert: true, new: true }
        );

        res.json(record);
    } catch (error) {
        console.error('Record Payment Error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getFeeAnalysis,
    recordPayment
};
