const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const admin = require('../config/firebaseAdmin');

// Generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

// Recursive Function to generate a unique random tuition code
const generateUniqueTuitionCode = async () => {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += characters.charAt(Math.floor(Math.random() * characters.length));
    }

    // Check if exists
    const existing = await Teacher.findOne({ tuitionCode: code });
    if (existing) {
        return generateUniqueTuitionCode(); // Try again
    }
    return code;
};

// @desc    Register new teacher
// @route   POST /api/auth/teacher/register
// @access  Public
const registerTeacher = async (req, res) => {
    const { firstName, lastName, email, password, tuitionCode, phoneNumber } = req.body;

    try {
        if (!firstName || !lastName || !email || !password || !tuitionCode) {
            return res.status(400).json({ message: 'Please add all required fields' });
        }

        // Check if teacher exists
        const teacherExists = await Teacher.findOne({ email });
        if (teacherExists) {
            return res.status(400).json({ message: 'Teacher with this email already exists' });
        }

        // Check tuition code
        const codeExists = await Teacher.findOne({ tuitionCode });
        if (codeExists) {
            return res.status(400).json({ message: 'Tuition code already taken' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create teacher
        const teacher = await Teacher.create({
            firstName,
            lastName,
            email,
            password: hashedPassword,
            tuitionCode,
            phoneNumber
        });

        if (teacher) {
            res.status(201).json({
                _id: teacher.id,
                name: `${teacher.firstName} ${teacher.lastName}`,
                email: teacher.email,
                tuitionCode: teacher.tuitionCode,
                plan: teacher.plan,
                isPro: teacher.isPro,
                token: generateToken(teacher.id),
            });
        } else {
            res.status(400).json({ message: 'Invalid teacher data' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Authenticate teacher
// @route   POST /api/auth/teacher/login
// @access  Public
const loginTeacher = async (req, res) => {
    const { tuitionCode, password } = req.body;

    try {
        // Check for unique tuitionCode
        const teacher = await Teacher.findOne({ tuitionCode });

        if (teacher && (await bcrypt.compare(password, teacher.password))) {
            res.json({
                _id: teacher.id,
                name: `${teacher.firstName} ${teacher.lastName}`,
                email: teacher.email,
                tuitionCode: teacher.tuitionCode,
                plan: teacher.plan,
                isPro: teacher.isPro,
                token: generateToken(teacher.id),
            });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get teacher data
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
    try {
        const teacher = await Teacher.findById(req.teacher.id).select('-password');
        res.status(200).json(teacher);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Student Login
// @route   POST /api/auth/student/login
// @access  Public
const loginStudent = async (req, res) => {
    const { phoneNumber, tuitionCode, password } = req.body;

    try {
        // 1. Find Teacher by tuitionCode
        const teacher = await Teacher.findOne({ tuitionCode });
        if (!teacher) {
            return res.status(400).json({ message: 'Invalid Tuition Code' });
        }

        // 2. Find Student
        const student = await Student.findOne({
            phoneNumber,
            teacherId: teacher.id
        });

        if (!student) {
            return res.status(400).json({ message: 'Phone number not registered with this Tuition Code' });
        }

        // 3. Verify credentials
        if (!password) {
            return res.status(400).json({ message: 'Password is required' });
        }

        // Check if password matches (Using method on model)
        const isMatch = await student.matchPassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        res.json({
            _id: student.id,
            name: student.name,
            phoneNumber: student.phoneNumber,
            teacher: teacher,
            token: generateToken(student.id),
            role: 'student'
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Register Student Password (First time)
// @route   POST /api/auth/student/register-password
// @access  Public
const registerStudentPassword = async (req, res) => {
    const { studentId, password } = req.body;

    try {
        const student = await Student.findById(studentId);

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (student.password) {
            return res.status(400).json({ message: 'Password already set' });
        }

        student.password = password;
        await student.save();

        const studentWithTeacher = await Student.findById(studentId).populate('teacherId', 'firstName lastName tuitionCode');

        res.json({
            _id: student.id,
            name: student.name,
            phoneNumber: student.phoneNumber,
            teacher: studentWithTeacher.teacherId,
            token: generateToken(student.id),
            role: 'student'
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Firebase Auth for Teacher
// @route   POST /api/auth/teacher/firebase
// @access  Public
const firebaseTeacherAuth = async (req, res) => {
    const { idToken } = req.body;

    try {
        // Verify Firebase Token
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        const { uid: googleId, email, name } = decodedToken;
        const [firstName, ...lastNameParts] = (name || 'User').split(' ');
        const lastName = lastNameParts.join(' ');

        // Check if teacher exists by googleId
        let teacher = await Teacher.findOne({ googleId });

        if (!teacher) {
            // Check if teacher exists by email (link accounts if first time using Firebase)
            teacher = await Teacher.findOne({ email });

            if (teacher) {
                // Link GoogleId/FirebaseUid to existing account
                teacher.googleId = googleId;
                await teacher.save();
            } else {
                // Create new teacher
                const tuitionCode = await generateUniqueTuitionCode();
                teacher = await Teacher.create({
                    firstName: firstName || 'User',
                    lastName: lastName || '',
                    email,
                    googleId,
                    tuitionCode,
                    // No password needed for OAuth users
                });
            }
        }

        res.json({
            _id: teacher.id,
            name: `${teacher.firstName} ${teacher.lastName}`,
            email: teacher.email,
            tuitionCode: teacher.tuitionCode,
            plan: teacher.plan,
            isPro: teacher.isPro,
            token: generateToken(teacher.id),
        });

    } catch (error) {
        console.error('Firebase Auth Error:', error);
        res.status(401).json({ message: 'Firebase authentication failed' });
    }
};

module.exports = {
    registerTeacher,
    loginTeacher,
    getMe,
    loginStudent,
    registerStudentPassword,
    firebaseTeacherAuth
};
