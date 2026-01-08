import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    Brain, AlertTriangle, AlertCircle, TrendingUp, TrendingDown,
    Users, DollarSign, Calendar, ChevronRight, Check, X, Eye,
    Lightbulb, Target, RefreshCw
} from 'lucide-react';
import { clsx } from 'clsx';

const AIInsights = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('all');
    const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);

    useEffect(() => {
        fetchInsights();
    }, []);

    const fetchInsights = async () => {
        setLoading(true);
        try {
            const res = await axios.get('http://localhost:3001/api/tests/insights/generate');
            setData(res.data);
        } catch (error) {
            console.error('Error fetching insights:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDismiss = (alertId: string) => {
        setDismissedAlerts(prev => [...prev, alertId]);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-screen gap-4">
                <div className="relative">
                    <Brain className="text-primary animate-pulse" size={48} />
                    <div className="absolute inset-0 animate-ping">
                        <Brain className="text-primary opacity-30" size={48} />
                    </div>
                </div>
                <p className="text-neutral-textSecondary font-bold">AI is analyzing your data...</p>
                <p className="text-xs text-neutral-textSecondary">This may take 30-60 seconds</p>
            </div>
        );
    }

    const { insights, summary } = data || { insights: {}, summary: {} };
    const urgentAlerts = (insights.urgentAlerts || []).filter((a: any) => !dismissedAlerts.includes(a.title));
    const moderateAlerts = insights.moderateAlerts || [];
    const positiveNews = insights.positiveNews || [];
    const patterns = insights.patterns || [];

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-purple-600 p-6 rounded-2xl shadow-lg text-white">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                            <Brain size={28} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black tracking-tight">AI Insights Command Center</h1>
                            <p className="text-white/80 text-sm mt-1">
                                Powered by Mistral AI • Last updated: {new Date().toLocaleTimeString()}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={fetchInsights}
                        className="bg-white/20 hover:bg-white/30 backdrop-blur-sm px-4 py-2.5 rounded-xl flex items-center gap-2 font-bold transition-all"
                    >
                        <RefreshCw size={18} />
                        Refresh Analysis
                    </button>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <QuickStat
                    label="Urgent Alerts"
                    value={urgentAlerts.length}
                    color="danger"
                    icon={<AlertTriangle size={18} />}
                />
                <QuickStat
                    label="Moderate"
                    value={moderateAlerts.length}
                    color="warning"
                    icon={<AlertCircle size={18} />}
                />
                <QuickStat
                    label="Positive Trends"
                    value={positiveNews.length}
                    color="success"
                    icon={<TrendingUp size={18} />}
                />
                <QuickStat
                    label="Patterns Found"
                    value={patterns.length}
                    color="primary"
                    icon={<Lightbulb size={18} />}
                />
            </div>

            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {[
                    { id: 'all', label: 'All Insights' },
                    { id: 'performance', label: 'Performance' },
                    { id: 'attendance', label: 'Attendance' },
                    { id: 'fees', label: 'Fees' },
                    { id: 'patterns', label: 'Patterns' }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={clsx(
                            "px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all",
                            activeTab === tab.id
                                ? "bg-primary text-white"
                                : "bg-white text-neutral-textSecondary hover:bg-neutral-bg border border-neutral-border"
                        )}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* 🚨 Urgent Section */}
            {urgentAlerts.length > 0 && (activeTab === 'all' || activeTab === 'performance') && (
                <section>
                    <SectionHeader
                        icon={<AlertTriangle size={18} />}
                        title="Urgent Alerts"
                        color="danger"
                        count={urgentAlerts.length}
                    />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {urgentAlerts.map((alert: any, idx: number) => (
                            <UrgentCard
                                key={idx}
                                alert={alert}
                                onDismiss={() => handleDismiss(alert.title)}
                                onViewDetails={() => navigate(`/teacher/students`)}
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* ⚠️ Moderate Priority */}
            {moderateAlerts.length > 0 && (activeTab === 'all' || activeTab === 'performance') && (
                <section>
                    <SectionHeader
                        icon={<AlertCircle size={18} />}
                        title="Moderate Priority"
                        color="warning"
                        count={moderateAlerts.length}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {moderateAlerts.map((alert: any, idx: number) => (
                            <ModerateCard key={idx} alert={alert} />
                        ))}
                    </div>
                </section>
            )}

            {/* ✅ Positive Trends */}
            {positiveNews.length > 0 && (activeTab === 'all' || activeTab === 'performance') && (
                <section>
                    <SectionHeader
                        icon={<TrendingUp size={18} />}
                        title="Positive Trends"
                        color="success"
                        count={positiveNews.length}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {positiveNews.map((news: any, idx: number) => (
                            <PositiveCard key={idx} news={news} />
                        ))}
                    </div>
                </section>
            )}

            {/* 🔗 Patterns Detected */}
            {patterns.length > 0 && (activeTab === 'all' || activeTab === 'patterns') && (
                <section>
                    <SectionHeader
                        icon={<Lightbulb size={18} />}
                        title="Patterns Detected"
                        color="primary"
                        count={patterns.length}
                    />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {patterns.map((pattern: any, idx: number) => (
                            <PatternCard key={idx} pattern={pattern} />
                        ))}
                    </div>
                </section>
            )}

            {/* Empty State */}
            {urgentAlerts.length === 0 && moderateAlerts.length === 0 && positiveNews.length === 0 && patterns.length === 0 && (
                <div className="bg-white rounded-2xl border border-neutral-border p-12 text-center">
                    <Brain size={64} className="mx-auto text-neutral-border mb-4" />
                    <h3 className="text-xl font-bold text-neutral-text mb-2">No Insights Yet</h3>
                    <p className="text-neutral-textSecondary mb-6">
                        Add more test data, attendance records, and fee information to generate AI insights.
                    </p>
                    <button
                        onClick={() => navigate('/teacher/gradebook')}
                        className="btn-primary px-6 py-3"
                    >
                        Add Test Data
                    </button>
                </div>
            )}

            {/* Data Summary */}
            <div className="bg-neutral-bg/50 rounded-2xl border border-neutral-border p-6">
                <h3 className="font-black text-neutral-text uppercase tracking-tight text-sm mb-4">Data Summary</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                        <p className="text-neutral-textSecondary">Tests Analyzed</p>
                        <p className="font-black text-neutral-text text-xl">{summary.testsCount || 0}</p>
                    </div>
                    <div>
                        <p className="text-neutral-textSecondary">Students Tracked</p>
                        <p className="font-black text-neutral-text text-xl">{summary.studentsWithMarks || 0}</p>
                    </div>
                    <div>
                        <p className="text-neutral-textSecondary">Average Score</p>
                        <p className="font-black text-neutral-text text-xl">{Math.round(summary.averageClassScore || 0)}%</p>
                    </div>
                    <div>
                        <p className="text-neutral-textSecondary">Grade Drops Detected</p>
                        <p className="font-black text-danger text-xl">{summary.gradeDrops?.length || 0}</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Components
const QuickStat = ({ label, value, color, icon }: { label: string; value: number; color: string; icon: React.ReactNode }) => (
    <div className={clsx(
        "p-4 rounded-xl border flex items-center gap-3",
        color === 'danger' ? 'bg-danger/5 border-danger/20' :
            color === 'warning' ? 'bg-warning/5 border-warning/20' :
                color === 'success' ? 'bg-success/5 border-success/20' :
                    'bg-primary/5 border-primary/20'
    )}>
        <div className={clsx(
            "p-2 rounded-lg",
            color === 'danger' ? 'bg-danger/10 text-danger' :
                color === 'warning' ? 'bg-warning/10 text-warning' :
                    color === 'success' ? 'bg-success/10 text-success' :
                        'bg-primary/10 text-primary'
        )}>
            {icon}
        </div>
        <div>
            <p className="text-2xl font-black text-neutral-text">{value}</p>
            <p className="text-xs text-neutral-textSecondary">{label}</p>
        </div>
    </div>
);

const SectionHeader = ({ icon, title, color, count }: { icon: React.ReactNode; title: string; color: string; count: number }) => (
    <div className="flex items-center gap-3 mb-4">
        <div className={clsx(
            "p-2 rounded-lg",
            color === 'danger' ? 'bg-danger/10 text-danger' :
                color === 'warning' ? 'bg-warning/10 text-warning' :
                    color === 'success' ? 'bg-success/10 text-success' :
                        'bg-primary/10 text-primary'
        )}>
            {icon}
        </div>
        <h2 className="font-black text-neutral-text uppercase tracking-tight">{title}</h2>
        <span className={clsx(
            "px-2 py-0.5 rounded-full text-xs font-black",
            color === 'danger' ? 'bg-danger/10 text-danger' :
                color === 'warning' ? 'bg-warning/10 text-warning' :
                    color === 'success' ? 'bg-success/10 text-success' :
                        'bg-primary/10 text-primary'
        )}>
            {count}
        </span>
    </div>
);

const UrgentCard = ({ alert, onDismiss, onViewDetails }: { alert: any; onDismiss: () => void; onViewDetails: () => void }) => (
    <div className="bg-danger/5 border border-danger/20 rounded-2xl p-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-20 h-20 bg-danger/10 rounded-bl-full" />

        <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
                <AlertTriangle className="text-danger" size={18} />
                <h3 className="font-black text-neutral-text">{alert.title}</h3>
            </div>
            <span className={clsx(
                "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                alert.riskLevel === 'high' ? 'bg-danger text-white' : 'bg-warning text-white'
            )}>
                {alert.riskLevel} Risk
            </span>
        </div>

        <p className="text-sm text-neutral-textSecondary mb-4">{alert.description}</p>

        {alert.studentName && (
            <p className="text-sm font-bold text-neutral-text mb-3">
                Student: {alert.studentName}
            </p>
        )}

        {alert.recommendations && (
            <div className="mb-4">
                <p className="text-xs font-bold text-neutral-textSecondary uppercase mb-2">Recommended Actions:</p>
                <ul className="space-y-1">
                    {alert.recommendations.slice(0, 3).map((rec: string, idx: number) => (
                        <li key={idx} className="text-sm text-neutral-text flex items-center gap-2">
                            <Target size={12} className="text-danger" />
                            {rec}
                        </li>
                    ))}
                </ul>
            </div>
        )}

        <div className="flex gap-2">
            <button
                onClick={onViewDetails}
                className="flex-1 btn-primary py-2 text-sm flex items-center justify-center gap-2"
            >
                <Eye size={14} />
                View Details
            </button>
            <button
                onClick={onDismiss}
                className="px-4 py-2 border border-neutral-border rounded-lg text-sm font-bold text-neutral-textSecondary hover:bg-neutral-bg transition-all"
            >
                <X size={14} />
            </button>
        </div>
    </div>
);

const ModerateCard = ({ alert }: { alert: any }) => (
    <div className="bg-warning/5 border border-warning/20 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="text-warning" size={18} />
            <h3 className="font-bold text-neutral-text">{alert.title}</h3>
        </div>
        <p className="text-sm text-neutral-textSecondary">{alert.description}</p>
    </div>
);

const PositiveCard = ({ news }: { news: any }) => (
    <div className="bg-success/5 border border-success/20 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="text-success" size={18} />
            <h3 className="font-bold text-neutral-text">{news.title}</h3>
        </div>
        <p className="text-sm text-neutral-textSecondary">{news.description}</p>
        {news.studentName && (
            <p className="text-sm font-bold text-success mt-2">🎉 {news.studentName}</p>
        )}
    </div>
);

const PatternCard = ({ pattern }: { pattern: any }) => (
    <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5">
        <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
                <Lightbulb className="text-primary" size={18} />
                <h3 className="font-bold text-neutral-text">Pattern Detected</h3>
            </div>
            {pattern.affectedCount && (
                <span className="text-xs font-bold bg-primary/10 text-primary px-2 py-1 rounded-full">
                    {pattern.affectedCount} students
                </span>
            )}
        </div>
        <p className="text-sm text-neutral-text font-medium mb-2">"{pattern.pattern}"</p>
        {pattern.insight && (
            <p className="text-sm text-neutral-textSecondary">{pattern.insight}</p>
        )}
        <button className="mt-3 text-sm text-primary font-bold flex items-center gap-1 hover:underline">
            Create Action Plan <ChevronRight size={14} />
        </button>
    </div>
);

export default AIInsights;
