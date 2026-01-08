import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Trophy, Medal, Flame, Zap,
    History, Award, Target
} from 'lucide-react';
import { clsx } from 'clsx';

const Gamification = () => {
    const [stats, setStats] = useState<any>(null);
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [history, setHistory] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [statsRes, lbRes, histRes] = await Promise.all([
                axios.get('http://localhost:3001/api/gamification/me'),
                axios.get('http://localhost:3001/api/gamification/leaderboard'),
                axios.get('http://localhost:3001/api/gamification/history')
            ]);
            setStats(statsRes.data);
            setLeaderboard(lbRes.data);
            setHistory(histRes.data);
        } catch (error) {
            console.error('Error fetching gamification data:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="p-12 text-center text-primary font-bold animate-pulse">Loading your stats...</div>;

    return (
        <div className="space-y-8 max-w-6xl mx-auto">
            {/* Top Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-neutral-border shadow-elevation-1 flex flex-col items-center text-center group">
                    <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center mb-4 group-hover:rotate-6 transition-transform">
                        <Trophy size={32} />
                    </div>
                    <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Current Level</p>
                    <h3 className="text-3xl font-black text-neutral-text">Level {stats?.level}</h3>
                    <p className="text-sm text-neutral-textSecondary mt-2">Expert Learner</p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-neutral-border shadow-elevation-1 flex flex-col items-center text-center group">
                    <div className="w-16 h-16 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center mb-4 group-hover:-rotate-6 transition-transform">
                        <Flame size={32} className="fill-orange-500" />
                    </div>
                    <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Learning Streak</p>
                    <h3 className="text-3xl font-black text-neutral-text">{stats?.streak?.current} Days</h3>
                    <p className="text-sm text-neutral-textSecondary mt-2">Keep it up!</p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-neutral-border shadow-elevation-1 flex flex-col items-center text-center group">
                    <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <Zap size={32} className="fill-primary" />
                    </div>
                    <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Total Points</p>
                    <h3 className="text-3xl font-black text-neutral-text">{stats?.points} Pts</h3>
                    <p className="text-sm text-neutral-textSecondary mt-2">{stats?.xp} Lifetime XP</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Leaderboard */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <h2 className="text-xl font-bold flex items-center">
                            <Medal size={24} className="mr-2 text-primary" />
                            Top Scholars
                        </h2>
                        <span className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Global</span>
                    </div>
                    <div className="bg-white rounded-3xl border border-neutral-border shadow-elevation-1 overflow-hidden">
                        {leaderboard.map((user, idx) => (
                            <div key={user.studentId._id} className={clsx(
                                "flex items-center justify-between p-5 border-b border-neutral-bg last:border-0 transition-colors",
                                user.studentId._id === stats?.studentId ? "bg-primary/5" : "hover:bg-neutral-bg/30"
                            )}>
                                <div className="flex items-center space-x-4">
                                    <div className={clsx(
                                        "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs",
                                        idx === 0 ? "bg-amber-400 text-white shadow-lg shadow-amber-200" :
                                            idx === 1 ? "bg-slate-300 text-white shadow-lg shadow-slate-100" :
                                                idx === 2 ? "bg-orange-300 text-white shadow-lg shadow-orange-100" :
                                                    "bg-neutral-bg text-neutral-textSecondary"
                                    )}>
                                        {idx + 1}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-neutral-text">{user.studentId.name}</h4>
                                        <p className="text-[10px] font-bold text-neutral-textSecondary uppercase">Level {user.level}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-neutral-text">{user.xp}</p>
                                    <p className="text-[10px] font-bold text-primary uppercase tracking-widest">XP</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Point History */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <h2 className="text-xl font-bold flex items-center">
                            <History size={24} className="mr-2 text-neutral-text" />
                            Recent Activity
                        </h2>
                        <span className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">History</span>
                    </div>
                    <div className="bg-white rounded-3xl border border-neutral-border shadow-elevation-1 overflow-hidden flex flex-col">
                        <div className="max-h-[500px] overflow-y-auto">
                            {history.map((item, idx) => (
                                <div key={idx} className="p-5 border-b border-neutral-bg last:border-0 flex items-center justify-between hover:bg-neutral-bg/30 transition-colors">
                                    <div className="flex items-center space-x-4">
                                        <div className="w-10 h-10 bg-neutral-bg rounded-xl flex items-center justify-center text-neutral-textSecondary">
                                            <Award size={20} />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-neutral-text">{item.reason}</h4>
                                            <p className="text-[10px] text-neutral-textSecondary">{new Date(item.createdAt).toLocaleDateString()} • {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="inline-flex items-center px-2 py-1 bg-green-50 text-green-600 text-xs font-black rounded-lg">
                                            +{item.xp} XP
                                        </span>
                                    </div>
                                </div>
                            ))}
                            {history.length === 0 && (
                                <div className="p-20 text-center">
                                    <Target className="mx-auto text-neutral-border mb-4 opacity-30" size={48} />
                                    <h4 className="font-bold text-neutral-text">No activity yet</h4>
                                    <p className="text-sm text-neutral-textSecondary">Complete tasks to earn points!</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Gamification;
