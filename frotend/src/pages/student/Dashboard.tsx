import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import {
    BookOpen, Users, Calendar, ClipboardCheck, TrendingUp,
    Clock, AlertCircle, Trophy, Flame, Zap,
    Target, FileText, CheckSquare
} from 'lucide-react';
import { clsx } from 'clsx';

const StudentDashboard = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState({
        totalClasses: 0,
        present: 0,
        absent: 0,
        attendancePercentage: 0
    });
    const [gamification, setGamification] = useState<any>(null);
    const [upcomingClasses, setUpcomingClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStudentData();
        // Set up polling for "Instant Sync"
        const interval = setInterval(fetchStudentData, 10000);
        return () => clearInterval(interval);
    }, []);

    const fetchStudentData = async () => {
        setLoading(true);
        try {
            if (!user?.token) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // 1. Fetch Attendance
            const attRes = await axios.get('http://localhost:3001/api/attendance', config);
            const myRecords = attRes.data;

            let present = 0;
            let absent = 0;

            myRecords.forEach((att: any) => {
                // Robust matching: studentId could be string OR object with _id
                const myRecord = att.records.find((r: any) => {
                    const rId = r.studentId?._id || r.studentId;
                    const uId = user?._id;
                    return rId && uId && rId.toString() === uId.toString();
                });
                if (myRecord) {
                    if (myRecord.status === 'present') present++;
                    else if (myRecord.status === 'absent') absent++;
                }
            });

            const total = present + absent;
            setStats({
                totalClasses: total,
                present,
                absent,
                attendancePercentage: total > 0 ? Math.round((present / total) * 100) : 0
            });

            // 2. Fetch Events
            const eventsRes = await axios.get('http://localhost:3001/api/events', config);
            const allEvents = eventsRes.data;

            // Filter upcoming
            const now = new Date();
            const upcoming = allEvents
                .filter((e: any) => new Date(e.date) >= new Date(now.setHours(0, 0, 0, 0)))
                .map((e: any) => ({
                    id: e._id,
                    title: e.title,
                    date: new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
                    time: e.startTime,
                    color: e.classId?.classColor || '#0891B2'
                }))
                .slice(0, 3); // Top 3

            setUpcomingClasses(upcoming);

            // 3. Fetch Gamification
            const gmRes = await axios.get('http://localhost:3001/api/gamification/me', config);
            setGamification(gmRes.data);

        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col lg:flex-row gap-6">
                {/* Welcome Card */}
                <div className="flex-1 bg-white p-6 rounded-2xl border border-neutral-border shadow-elevation-1 flex items-center justify-between overflow-hidden relative group">
                    <div className="flex items-center space-x-5 relative z-10">
                        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center text-primary transform group-hover:rotate-6 transition-transform">
                            <Users size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-neutral-text">Hi, {user?.name}! 👋</h1>
                            <p className="text-neutral-textSecondary text-sm">You're doing great. Keep up the learning streak!</p>
                        </div>
                    </div>

                    {gamification && (
                        <div className="flex items-center space-x-6 relative z-10">
                            <div className="text-center">
                                <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Level</p>
                                <div className="w-10 h-10 bg-amber-400 text-white rounded-lg flex items-center justify-center font-bold text-lg shadow-lg shadow-amber-200">
                                    {gamification.level}
                                </div>
                            </div>
                            <div className="h-10 w-[1px] bg-neutral-border" />
                            <div className="flex flex-col items-end">
                                <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Current Streak</p>
                                <div className="flex items-center text-orange-500 font-bold text-xl">
                                    <Flame size={20} className="mr-1 fill-orange-500" />
                                    {gamification.streak?.current || 0} Days
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Decorative background circle */}
                    <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors" />
                </div>

                {/* XP Bar Card */}
                <div className="w-full lg:w-80 bg-white p-6 rounded-2xl border border-neutral-border shadow-elevation-1">
                    <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center space-x-2">
                            <Zap size={18} className="text-primary fill-primary" />
                            <span className="text-sm font-bold text-neutral-text">XP Progress</span>
                        </div>
                        <span className="text-xs font-bold text-primary">{gamification?.xp % 100 || 0}/100</span>
                    </div>
                    <div className="w-full h-3 bg-neutral-bg rounded-full overflow-hidden mb-3">
                        <div
                            className="h-full bg-primary transition-all duration-1000 ease-out shadow-[0_0_12px_rgba(8,145,178,0.4)]"
                            style={{ width: `${gamification ? (gamification.xp % 100) : 0}%` }}
                        />
                    </div>
                    <p className="text-[10px] text-neutral-textSecondary">
                        Earn <b>{100 - (gamification?.xp % 100 || 0)} more XP</b> to reach Level {gamification ? gamification.level + 1 : 2}
                    </p>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: 'Classes Attended', value: stats.totalClasses > 0 ? stats.present : '-', icon: ClipboardCheck, color: 'text-success', bg: 'bg-green-50' },
                    { label: 'Absent', value: stats.totalClasses > 0 ? stats.absent : '-', icon: AlertCircle, color: 'text-danger', bg: 'bg-red-50' },
                    { label: 'Attendance Rate', value: stats.totalClasses > 0 ? `${stats.attendancePercentage}%` : '-', icon: TrendingUp, color: 'text-primary', bg: 'bg-cyan-50' },
                    { label: 'Total Scheduled', value: stats.totalClasses > 0 ? stats.totalClasses : '-', icon: Calendar, color: 'text-neutral-text', bg: 'bg-slate-50' },
                ].map((stat, i) => (
                    <div key={i} className="bg-white p-6 rounded-xl border border-neutral-border shadow-elevation-1 hover:shadow-elevation-2 transition-all duration-300 group">
                        <div className="flex justify-between items-start mb-4">
                            <div className={clsx("p-2.5 rounded-lg transition-transform group-hover:scale-110 duration-300", stat.bg, stat.color)}>
                                <stat.icon size={22} />
                            </div>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-neutral-textSecondary mb-1 tracking-tight">{stat.label}</p>
                            <h3 className="text-2xl font-extrabold text-neutral-text">{stat.value}</h3>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Upcoming Schedule */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold text-neutral-text flex items-center">
                            <Clock size={20} className="mr-2 text-primary" />
                            Upcoming Classes
                        </h2>
                        <button className="text-sm font-medium text-primary hover:underline">View All</button>
                    </div>

                    <div className="space-y-4">
                        {loading ? (
                            <div className="p-12 text-center text-primary font-medium">Loading schedule...</div>
                        ) : upcomingClasses.length === 0 ? (
                            <div className="bg-white p-10 rounded-xl border border-neutral-border border-dashed text-center">
                                <p className="text-neutral-textSecondary italic">No upcoming classes scheduled.</p>
                            </div>
                        ) : (
                            upcomingClasses.map((item) => (
                                <div key={item.id} className="bg-white p-5 rounded-xl border border-neutral-border shadow-sm hover:shadow-md transition-all flex items-center justify-between group">
                                    <div className="flex items-center space-x-4">
                                        <div className="w-1.5 h-10 rounded-full" style={{ backgroundColor: item.color }}></div>
                                        <div>
                                            <h4 className="font-bold text-neutral-text group-hover:text-primary transition-colors">{item.title}</h4>
                                            <div className="flex items-center text-xs text-neutral-textSecondary mt-1">
                                                <Calendar size={12} className="mr-1" />
                                                {item.date}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="inline-flex items-center px-3 py-1 bg-neutral-bg text-neutral-text text-sm font-bold rounded-full border border-neutral-border">
                                            {item.time}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Daily Challenges */}
                <div className="space-y-4">
                    <h2 className="text-lg font-bold text-neutral-text flex items-center">
                        <Target size={20} className="mr-2 text-amber-500" />
                        Daily Quests
                    </h2>
                    <div className="bg-white rounded-2xl border border-neutral-border shadow-elevation-1 overflow-hidden">
                        <div className="p-1 border-b border-neutral-bg">
                            {[
                                { title: 'The Daily Reader', reward: '5 XP', task: 'View any study material', icon: BookOpen, color: 'text-blue-500' },
                                { title: 'Knowledge Knight', reward: '20 XP', task: 'Complete a pending quiz', icon: CheckSquare, color: 'text-purple-500' },
                                { title: 'Submit Wizard', reward: '15 XP', task: 'Turn in an assignment', icon: FileText, color: 'text-green-500' }
                            ].map((quest, i) => (
                                <div key={i} className="p-4 hover:bg-neutral-bg transition-colors flex items-center justify-between group cursor-pointer border-b border-neutral-bg last:border-0">
                                    <div className="flex items-center space-x-4">
                                        <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform", quest.color.replace('text', 'bg').replace('500', '50'))}>
                                            <quest.icon size={20} className={quest.color} />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-neutral-text">{quest.title}</h4>
                                            <p className="text-[10px] text-neutral-textSecondary uppercase font-bold tracking-widest">{quest.task}</p>
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        <span className="text-xs font-bold text-primary">+{quest.reward}</span>
                                        <span className="text-[8px] text-neutral-textSecondary">Bonus</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="p-4 bg-neutral-bg/50">
                            <button className="w-full py-2 bg-white border border-neutral-border rounded-xl text-xs font-bold text-neutral-textSecondary hover:text-primary transition-colors flex items-center justify-center space-x-2">
                                <Trophy size={14} className="text-amber-500" />
                                <span>View Leaderboard</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentDashboard;
