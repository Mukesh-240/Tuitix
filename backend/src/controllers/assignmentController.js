const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Student = require('../models/Student');
const { awardPoints } = require('../utils/gamificationEngine');
const logActivity = require('../utils/activityLogger'); // Add logger import

// @desc    Create new assignment
// @route   POST /api/assignments
// @access  Private (Teacher)
const createAssignment = async (req, res) => {
    const {
        classId, title, description, type, difficulty,
        dueDate, maxMarks, attachments, rubric, latePenalty, requiresFileUpload
    } = req.body;

    if (!classId || !title || !dueDate) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        const assignment = await Assignment.create({
            teacherId: req.teacher.id,
            classId,
            title,
            description,
            type,
            difficulty,
            dueDate,
            maxMarks,
            attachments,
            rubric,
            latePenalty,
            requiresFileUpload
        });

        // Log activity
        await logActivity(
            req.teacher.id,
            'assignment_created',
            'New Assignment Created',
            `Created ${type} "${title}" for your class`,
            assignment._id
        );

        res.status(201).json(assignment);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get assignments
// @route   GET /api/assignments
// @access  Private
const getAssignments = async (req, res) => {
    const { classId } = req.query;

    try {
        let query = {};
        if (req.teacher) {
            query.teacherId = req.teacher.id;
            if (classId) query.classId = classId;
        } else if (req.student) {
            // Student sees assignments for their classes
            query.classId = { $in: req.student.classIds };
        }

        const assignments = await Assignment.find(query).sort({ dueDate: 1 });
        res.status(200).json(assignments);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get single assignment with submission status
// @route   GET /api/assignments/:id
// @access  Private
const getAssignment = async (req, res) => {
    try {
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found' });
        }

        let submission = null;
        if (req.student) {
            submission = await AssignmentSubmission.findOne({
                assignmentId: assignment._id,
                studentId: req.student.id
            });
        }

        res.status(200).json({ assignment, submission });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Submit assignment
// @route   POST /api/assignments/:id/submit
// @access  Private (Student)
const submitAssignment = async (req, res) => {
    const { content, attachments } = req.body;

    try {
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found' });
        }

        let submission = await AssignmentSubmission.findOne({
            assignmentId: assignment._id,
            studentId: req.student.id
        });

        const status = new Date() > new Date(assignment.dueDate) ? 'late' : 'submitted';

        if (submission) {
            submission.content = content || submission.content;
            submission.attachments = attachments || submission.attachments;
            submission.status = status;
            submission.submittedAt = new Date();
            await submission.save();
        } else {
            submission = await AssignmentSubmission.create({
                assignmentId: assignment._id,
                studentId: req.student.id,
                content,
                attachments,
                status,
                submittedAt: new Date()
            });
        }

        // Award points
        const points = status === 'submitted' ? 15 : 10; // 10 base + 5 on-time
        await awardPoints(req.student.id, points, points, `Submitted Assignment: ${assignment.title}`, assignment._id);

        res.status(200).json(submission);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Grade submission
// @route   PUT /api/assignments/submissions/:id/grade
// @access  Private (Teacher)
const gradeSubmission = async (req, res) => {
    const { grade, feedback, feedbackVoice } = req.body;

    try {
        const submission = await AssignmentSubmission.findById(req.params.id);
        if (!submission) {
            return res.status(404).json({ message: 'Submission not found' });
        }

        submission.grade = grade;
        submission.feedback = feedback;
        submission.feedbackVoice = feedbackVoice;
        submission.status = 'graded';
        await submission.save();

        res.status(200).json(submission);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get submissons for an assignment
// @route   GET /api/assignments/:id/submissions
// @access  Private (Teacher)
const getSubmissions = async (req, res) => {
    try {
        const submissions = await AssignmentSubmission.find({ assignmentId: req.params.id })
            .populate('studentId', 'name phoneNumber');
        res.status(200).json(submissions);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    createAssignment,
    getAssignments,
    getAssignment,
    submitAssignment,
    gradeSubmission,
    getSubmissions
};
