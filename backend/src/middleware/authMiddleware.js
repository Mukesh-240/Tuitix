const jwt = require('jsonwebtoken');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');

const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            // Get token from header
            token = req.headers.authorization.split(' ')[1];

            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Try finding teacher
            req.teacher = await Teacher.findById(decoded.id).select('-password');

            if (!req.teacher) {
                // Try finding student
                req.student = await Student.findById(decoded.id);
            }

            if (!req.teacher && !req.student) {
                return res.status(401).json({ message: 'Not authorized, user not found' });
            }

            req.user = req.teacher || req.student;

            next();
        } catch (error) {
            console.log(error);
            return res.status(401).json({ message: 'Not authorized' });
        }
    } else {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }
};

// Student-only middleware
const protectStudent = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            token = req.headers.authorization.split(' ')[1];

            if (!token || token === 'null' || token === 'undefined') {
                return res.status(401).json({ message: 'Not authorized, token missing or invalid' });
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            req.student = await Student.findById(decoded.id);

            if (!req.student) {
                return res.status(401).json({ message: 'Not authorized, student not found' });
            }

            next();
        } catch (error) {
            console.error(`[Auth] JWT Error: ${error.message}`);
            res.status(401).json({ message: 'Not authorized, token invalid' });
        }
    } else {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

module.exports = { protect, protectStudent };
