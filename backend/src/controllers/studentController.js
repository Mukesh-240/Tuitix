const Student = require('../models/Student');
const Class = require('../models/Class');
const logActivity = require('../utils/activityLogger'); // Add logger import

// @desc    Get all students for a teacher
// @route   GET /api/students
// @access  Private
const getStudents = async (req, res) => {
    try {
        const students = await Student.find({ teacherId: req.teacher.id }).populate('classIds', 'className classColor');
        res.status(200).json(students);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Add new student
// @route   POST /api/students
// @access  Private
const addStudent = async (req, res) => {
    const { name, phoneNumber, dateOfJoin, classIds, feesStatus, customMonthlyFee } = req.body;

    if (!name || !phoneNumber || !dateOfJoin) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        // Generate random secure password (8 chars alphanumeric)
        const dictionary = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$';
        let generatedPassword = '';
        for (let i = 0; i < 8; i++) {
            generatedPassword += dictionary.charAt(Math.floor(Math.random() * dictionary.length));
        }

        const student = await Student.create({
            teacherId: req.teacher.id,
            name,
            phoneNumber,
            dateOfJoin,
            password: generatedPassword, // Hook will hash this
            plainPassword: generatedPassword, // Save plain copy for teacher view
            feesStatus: feesStatus || false,
            classIds: classIds || [],
            customMonthlyFee: customMonthlyFee !== undefined ? customMonthlyFee : null
        });

        // Sync Class.studentIds
        if (classIds && classIds.length > 0) {
            await Class.updateMany(
                { _id: { $in: classIds } },
                { $push: { studentIds: student.id } }
            );
        }

        // Log activity
        await logActivity(
            req.teacher.id,
            'student_added',
            'New Student Joined',
            `${name} has been added to your tuition`,
            student._id
        );

        // Return student info AND the generated password so teacher can share it
        res.status(201).json({
            ...student.toObject(),
            generatedPassword // Explicitly return the plain text password one time
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update student
// @route   PUT /api/students/:id
// @access  Private
const updateStudent = async (req, res) => {
    try {
        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (student.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        const oldClassIds = student.classIds.map(id => id.toString());
        const newClassIds = req.body.classIds || oldClassIds;

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true }
        );

        // Sync Class.studentIds
        const addedClasses = newClassIds.filter(id => !oldClassIds.includes(id));
        const removedClasses = oldClassIds.filter(id => !newClassIds.includes(id));

        if (removedClasses.length > 0) {
            await Class.updateMany(
                { _id: { $in: removedClasses } },
                { $pull: { studentIds: student.id } }
            );
        }

        if (addedClasses.length > 0) {
            await Class.updateMany(
                { _id: { $in: addedClasses } },
                { $push: { studentIds: student.id } }
            );
        }

        res.status(200).json(updatedStudent);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Delete student
// @route   DELETE /api/students/:id
// @access  Private
const deleteStudent = async (req, res) => {
    try {
        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (student.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        await student.deleteOne();

        // Remove student from classes
        await Class.updateMany(
            { studentIds: req.params.id },
            { $pull: { studentIds: req.params.id } }
        );

        res.status(200).json({ id: req.params.id });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getStudents,
    addStudent,
    updateStudent,
    deleteStudent,
};
