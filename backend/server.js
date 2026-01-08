const express = require('express');
const http = require('http');
const dotenv = require('dotenv');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./src/config/db');

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

// Connect to Database
connectDB();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], // Vite default port
    credentials: true
}));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/classes', require('./src/routes/classRoutes'));
app.use('/api/students', require('./src/routes/studentRoutes'));
app.use('/api/events', require('./src/routes/eventRoutes'));
app.use('/api/attendance', require('./src/routes/attendanceRoutes'));
app.use('/api/assignments', require('./src/routes/assignmentRoutes'));
app.use('/api/materials', require('./src/routes/materialRoutes'));
app.use('/api/gamification', require('./src/routes/gamificationRoutes'));
app.use('/api/ai', require('./src/routes/aiRoutes'));
app.use('/api/learning', require('./src/routes/learningRoutes'));
app.use('/api/agentic', require('./src/routes/agenticRoutes'));
app.use('/api/chat', require('./src/routes/chatRoutes'));
app.use('/api/lesson-plans', require('./src/routes/lessonPlanRoutes'));
app.use('/api/fees', require('./src/routes/feeRoutes'));
app.use('/api/tests', require('./src/routes/testRoutes'));
app.use('/api/activities', require('./src/routes/activityRoutes'));
app.use('/api/notifications', require('./src/routes/notificationRoutes'));

app.get('/', (req, res) => {
    res.send('Tuition Management API is running...');
});

// Start Background Schedulers
const { checkUpcomingEvents } = require('./src/services/notificationService');
const { checkFeeResets } = require('./src/services/feeService');

// Check upcoming events every 1 minute
setInterval(checkUpcomingEvents, 60000);

// Check for fee resets every 1 hour (runs logic only once per day)
setInterval(checkFeeResets, 3600000);
checkFeeResets(); // Initial check on startup

// Start server
server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
