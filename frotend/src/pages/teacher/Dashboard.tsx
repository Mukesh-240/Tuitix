import { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import {
    Users, GraduationCap, Calendar, Clock, Plus, ArrowRight,
    FileText, DollarSign, CheckCircle2, BookOpen
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';

interface Activity {
    _id: string;
    type: string;
    title: string;
    description: string;
    createdAt: string;
}

const Dashboard = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState({
        classesCount: 0,
        studentsCount: 0,
        eventsCount: 0,
        attendanceToday: 0
    });
    const [activities, setActivities] = useState<Activity[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            if (!user?.token) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            const [classesRes, studentsRes, eventsRes, activitiesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/classes', config),
                axios.get('http://localhost:3001/api/students', config),
                axios.get('http://localhost:3001/api/events', config),
                axios.get('http://localhost:3001/api/activities', config)
            ]);

            setStats({
                classesCount: classesRes.data.length,
                studentsCount: studentsRes.data.length,
                eventsCount: eventsRes.data.length,
                attendanceToday: 0
            });
            setActivities(activitiesRes.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const statCards = [
        { label: 'Total Classes', value: stats.classesCount, icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Total Students', value: stats.studentsCount, icon: Users, color: 'text-teal-600', bg: 'bg-teal-50' },
        { label: 'Upcoming Events', value: stats.eventsCount, icon: Calendar, color: 'text-purple-600', bg: 'bg-purple-50' },
        { label: 'Attendance', value: typeof stats.attendanceToday === 'number' ? `${stats.attendanceToday}%` : '-', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
    ];

    const getActivityIcon = (type: string) => {
        switch (type) {
            case 'student_added': return <Users size={16} className="text-teal-600" />;
            case 'test_marks': return <CheckCircle2 size={16} className="text-purple-600" />;
            case 'assignment_created': return <FileText size={16} className="text-blue-600" />;
            case 'fee_payment': return <DollarSign size={16} className="text-green-600" />;
            case 'material_added': return <BookOpen size={16} className="text-amber-600" />;
            default: return <Clock size={16} className="text-neutral-textSecondary" />;
        }
    };

    const getActivityColor = (type: string) => {
        switch (type) {
            case 'student_added': return 'bg-teal-50 border-teal-100';
            case 'test_marks': return 'bg-purple-50 border-purple-100';
            case 'assignment_created': return 'bg-blue-50 border-blue-100';
            case 'fee_payment': return 'bg-green-50 border-green-100';
            case 'material_added': return 'bg-amber-50 border-amber-100';
            default: return 'bg-neutral-bg border-neutral-border';
        }
    };

    const formatTimeAgo = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (seconds < 60) return 'Just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        return `${days}d ago`;
    };

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-neutral-text mb-2">Dashboard</h1>
                <p className="text-neutral-textSecondary">Overview of your tuition center.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {statCards.map((stat, index) => (
                    <div key={index} className="card group hover:-translate-y-1 transition-transform bg-white border border-neutral-border rounded-lg p-5 shadow-elevation-1 hover:shadow-elevation-2">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-sm font-medium text-neutral-textSecondary mb-1">{stat.label}</p>
                                <h3 className="text-2xl font-bold text-neutral-text">{loading ? '...' : stat.value}</h3>
                            </div>
                            <div className={`p-2 rounded-md ${stat.bg} ${stat.color}`}>
                                <stat.icon size={20} />
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 card h-full min-h-[400px] flex flex-col bg-white border border-neutral-border rounded-lg shadow-sm">
                    <div className="p-6 border-b border-neutral-border flex justify-between items-center">
                        <h3 className="text-lg font-bold text-neutral-text">Recent Activity</h3>
                        <Link to="/teacher/activity" className="text-xs font-bold text-primary hover:underline">View All</Link>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6">
                        {activities.length > 0 ? (
                            <div className="space-y-4">
                                {activities.map((activity) => (
                                    <div key={activity._id} className="flex gap-4 group">
                                        <div className="flex flex-col items-center">
                                            <div className={clsx(
                                                "w-8 h-8 rounded-full flex items-center justify-center border shrink-0",
                                                getActivityColor(activity.type)
                                            )}>
                                                {getActivityIcon(activity.type)}
                                            </div>
                                            <div className="w-0.5 h-full bg-neutral-border group-last:hidden mt-2"></div>
                                        </div>
                                        <div className="pb-6 flex-1">
                                            <div className="flex justify-between items-start">
                                                <h4 className="text-sm font-bold text-neutral-text">{activity.title}</h4>
                                                <span className="text-[10px] font-medium text-neutral-textSecondary whitespace-nowrap">
                                                    {formatTimeAgo(activity.createdAt)}
                                                </span>
                                            </div>
                                            <p className="text-sm text-neutral-textSecondary mt-0.5">{activity.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-center py-12 bg-neutral-bg/30 rounded-lg border border-dashed border-neutral-border">
                                <div className="bg-white p-4 rounded-full shadow-sm mb-3">
                                    <Clock size={24} className="text-neutral-textSecondary" />
                                </div>
                                <p className="text-neutral-text font-medium mb-1">No recent activity</p>
                                <p className="text-sm text-neutral-textSecondary max-w-xs">
                                    Actions like adding students, creating assignments, and uploading marks will appear here.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="card h-full flex flex-col bg-white border border-neutral-border rounded-lg shadow-sm">
                    <div className="p-6 border-b border-neutral-border">
                        <h3 className="text-lg font-bold text-neutral-text">Quick Actions</h3>
                    </div>
                    <div className="p-6 space-y-3">
                        <Link to="/teacher/classes" className="w-full btn-primary flex items-center justify-center space-x-2 py-3">
                            <Plus size={18} /> <span>Create New Class</span>
                        </Link>
                        <Link to="/teacher/students" className="w-full btn-secondary flex items-center justify-center space-x-2 py-3 hover:bg-slate-100">
                            <Users size={18} /> <span>Add Student</span>
                        </Link>
                        <Link to="/teacher/calendar" className="w-full btn-secondary flex items-center justify-center space-x-2 py-3 hover:bg-slate-100">
                            <Calendar size={18} /> <span>Schedule Event</span>
                        </Link>
                    </div>

                    <div className="mt-auto p-6 pt-0">
                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-100">
                            <h4 className="text-blue-800 font-bold text-sm mb-1">Need Help?</h4>
                            <p className="text-blue-600 text-xs mb-3">Check out our documentation for guides.</p>
                            <div className="flex items-center text-blue-700 text-xs font-bold cursor-pointer hover:underline">
                                Read Docs <ArrowRight size={12} className="ml-1" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
