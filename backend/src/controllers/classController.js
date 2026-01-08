const Class = require('../models/Class');
const logActivity = require('../utils/activityLogger');

// @desc    Get all classes for a teacher
// @route   GET /api/classes
// @access  Private
const getClasses = async (req, res) => {
    try {
        const classes = await Class.find({ teacherId: req.teacher.id });
        res.status(200).json(classes);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get single class
// @route   GET /api/classes/:id
// @access  Private
const getClass = async (req, res) => {
    try {
        const classItem = await Class.findById(req.params.id).populate('studentIds', 'name phoneNumber feesStatus customMonthlyFee');

        if (!classItem) {
            return res.status(404).json({ message: 'Class not found' });
        }

        if (classItem.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        res.status(200).json(classItem);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create new class
// @route   POST /api/classes
// @access  Private
const createClass = async (req, res) => {
    const { className, classColor, studentIds, defaultMonthlyFee, feeDueDayOfMonth } = req.body;

    if (!className || !classColor) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        const newClass = await Class.create({
            teacherId: req.teacher.id,
            className,
            classColor,
            studentIds: studentIds || [],
            defaultMonthlyFee: defaultMonthlyFee || 0,
            feeDueDayOfMonth: feeDueDayOfMonth || 1
        });

        // Create associated Chat Group
        const ChatGroup = require('../models/ChatGroup');
        const initialMembers = [
            { userId: req.teacher.id, odType: 'Teacher', role: 'admin' },
            ...(studentIds || []).map(sid => ({ userId: sid, odType: 'Student', role: 'member' }))
        ];

        await ChatGroup.create({
            name: className,
            description: `Official class group for ${className}`,
            createdBy: req.teacher.id,
            classId: newClass._id,
            members: initialMembers,
            settings: { onlyAdminCanPost: false } // Default to open chat
        });

        // Sync with Students if any provided
        if (studentIds && studentIds.length > 0) {
            const Student = require('../models/Student');
            await Student.updateMany(
                { _id: { $in: studentIds } },
                { $push: { classIds: newClass._id } }
            );
        }

        res.status(201).json(newClass);

        // Log activity
        logActivity(
            req.teacher.id,
            'class_created',
            'New Class Started',
            `Started a new class: ${className}`,
            newClass._id
        );
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update class
// @route   PUT /api/classes/:id
// @access  Private
const updateClass = async (req, res) => {
    try {
        const classItem = await Class.findById(req.params.id);

        if (!classItem) {
            return res.status(404).json({ message: 'Class not found' });
        }

        // Check if user owns the class
        if (classItem.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        // Student sync logic
        const oldStudentIds = classItem.studentIds.map(id => id.toString());
        const newStudentIds = req.body.studentIds ? req.body.studentIds.map(id => id.toString()) : oldStudentIds;

        // If studentIds specifically passed, update relation
        let updatedClass;
        if (req.body.studentIds) {
            const addedStudents = newStudentIds.filter(id => !oldStudentIds.includes(id));
            const removedStudents = oldStudentIds.filter(id => !newStudentIds.includes(id));

            // Required Const: Student model
            const Student = require('../models/Student');

            if (removedStudents.length > 0) {
                await Student.updateMany(
                    { _id: { $in: removedStudents } },
                    { $pull: { classIds: classItem.id } }
                );
            }

            if (addedStudents.length > 0) {
                await Student.updateMany(
                    { _id: { $in: addedStudents } },
                    { $push: { classIds: classItem.id } }
                );
            }

            // Sync Chat Group Members
            const ChatGroup = require('../models/ChatGroup');
            const chatGroup = await ChatGroup.findOne({ classId: classItem._id });

            if (chatGroup) {
                if (removedStudents.length > 0) {
                    await ChatGroup.updateOne(
                        { _id: chatGroup._id },
                        { $pull: { members: { userId: { $in: removedStudents } } } }
                    );
                }
                if (addedStudents.length > 0) {
                    const newMembers = addedStudents.map(sid => ({
                        userId: sid,
                        odType: 'Student',
                        role: 'member'
                    }));
                    await ChatGroup.updateOne(
                        { _id: chatGroup._id },
                        { $push: { members: { $each: newMembers } } }
                    );
                }
            }

            // Update Class
            updatedClass = await Class.findByIdAndUpdate(
                req.params.id,
                req.body,
                { new: true }
            );

        } else {
            // Normal update
            updatedClass = await Class.findByIdAndUpdate(
                req.params.id,
                req.body,
                { new: true }
            );
        }

        res.status(200).json(updatedClass);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Delete class
// @route   DELETE /api/classes/:id
// @access  Private
const deleteClass = async (req, res) => {
    try {
        const classItem = await Class.findById(req.params.id);

        if (!classItem) {
            return res.status(404).json({ message: 'Class not found' });
        }

        // Check if user owns the class
        if (classItem.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        await classItem.deleteOne();

        res.status(200).json({ id: req.params.id });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getClasses,
    getClass,
    createClass,
    updateClass,
    deleteClass,
};
