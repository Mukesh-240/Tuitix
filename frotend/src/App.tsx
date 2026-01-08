
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import StudentLayout from './components/StudentLayout';
import Dashboard from './pages/teacher/Dashboard';
import Login from './pages/common/Login';
import Register from './pages/common/Register';

import { LayoutDashboard, User } from 'lucide-react';
import Classes from './pages/teacher/Classes';
import Students from './pages/teacher/Students';
import Attendance from './pages/teacher/Attendance';
import Calendar from './pages/teacher/Calendar';
import Assignments from './pages/teacher/Assignments';
import Materials from './pages/teacher/Materials';
import AttendanceAnalysis from './pages/teacher/AttendanceAnalysis';
import FeesAnalysis from './pages/teacher/FeesAnalysis';
import LessonPlanStudio from './pages/teacher/LessonPlanStudio';
import Gradebook from './pages/teacher/Gradebook';
import PerformanceAnalysis from './pages/teacher/PerformanceAnalysis';
import AIInsights from './pages/teacher/AIInsights';


import StudentLogin from './pages/student/Login';
import StudentDashboard from './pages/student/Dashboard';
import StudentCalendar from './pages/student/Calendar';
import StudentAttendance from './pages/student/Attendance'; // Will create this
import StudentAssignments from './pages/student/Assignments';
import StudentMaterials from './pages/student/Materials';

import StudentGamification from './pages/student/Gamification';
import AgenticLearning from './pages/student/AgenticLearning';

import GroupChat from './pages/common/GroupChat';

// Protected Route Wrapper
const ProtectedRoute = ({ children, role }: { children: React.ReactNode, role?: string }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return null;

  if (!isAuthenticated) {
    return <Navigate to={role === 'student' ? "/student/login" : "/teacher/login"} replace />;
  }

  // Optional role check
  if (role && user?.role && user.role !== role) {
    return <Navigate to={user.role === 'teacher' ? "/teacher/dashboard" : "/student/dashboard"} replace />;
  }

  return children;
};

const Landing = () => (
  <div className="flex flex-col items-center justify-center min-h-screen space-y-8 bg-neutral-bg">
    <div className="text-center space-y-2">
      <div className="w-20 h-20 bg-primary rounded-2xl mx-auto flex items-center justify-center shadow-lg mb-6">
        <span className="text-white text-4xl font-bold">T</span>
      </div>
      <h1 className="text-5xl font-extrabold text-neutral-text tracking-tight">Tuitix</h1>
      <p className="text-neutral-textSecondary text-xl max-w-md mx-auto">The all-in-one platform for modern tuition management.</p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl px-4">
      <a href="/teacher/login" className="group flex flex-col p-8 bg-white border border-neutral-border rounded-2xl shadow-sm hover:shadow-xl hover:border-primary transition-all duration-300">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
          <LayoutDashboard size={24} />
        </div>
        <h3 className="text-xl font-bold text-neutral-text mb-2">Teacher Portal</h3>
        <p className="text-neutral-textSecondary text-sm mb-6">Manage classes, students, and track attendance seamlessly.</p>
        <span className="text-primary font-semibold flex items-center">Open Portal →</span>
      </a>

      <a href="/student/login" className="group flex flex-col p-8 bg-white border border-neutral-border rounded-2xl shadow-sm hover:shadow-xl hover:border-primary transition-all duration-300">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
          <User size={24} />
        </div>
        <h3 className="text-xl font-bold text-neutral-text mb-2">Student Portal</h3>
        <p className="text-neutral-textSecondary text-sm mb-6">View your schedule, attendance, and keep track of your progress.</p>
        <span className="text-primary font-semibold flex items-center">Open Portal →</span>
      </a>
    </div>
  </div>
);



function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />

          {/* Public Routes */}
          <Route path="/teacher/login" element={<Login />} />
          <Route path="/teacher/register" element={<Register />} />
          <Route path="/student/login" element={<StudentLogin />} />

          {/* Teacher Protected Routes */}
          <Route path="/teacher" element={
            <ProtectedRoute role="teacher">
              <Layout />
            </ProtectedRoute>
          }>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="classes" element={<Classes />} />
            <Route path="students" element={<Students />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="assignments" element={<Assignments />} />
            <Route path="materials" element={<Materials />} />
            <Route path="classes/analysis/:classId" element={<AttendanceAnalysis />} />
            <Route path="classes/fees/:classId" element={<FeesAnalysis />} />
            <Route path="chat" element={<GroupChat />} />
            <Route path="lesson-studio" element={<LessonPlanStudio />} />
            <Route path="gradebook" element={<Gradebook />} />
            <Route path="gradebook/analysis/:testId" element={<PerformanceAnalysis />} />
            <Route path="ai-insights" element={<AIInsights />} />

          </Route>

          {/* Student Protected Routes */}
          <Route path="/student" element={
            <ProtectedRoute role="student">
              <StudentLayout />
            </ProtectedRoute>
          }>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="calendar" element={<StudentCalendar />} />
            <Route path="attendance" element={<StudentAttendance />} />
            <Route path="assignments" element={<StudentAssignments />} />
            <Route path="materials" element={<StudentMaterials />} />

            <Route path="agentic-learning" element={<AgenticLearning />} />
            <Route path="gamification" element={<StudentGamification />} />
            <Route path="chat" element={<GroupChat />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
