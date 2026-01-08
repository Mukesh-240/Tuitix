import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ChevronLeft, Calendar, TrendingUp,
    CreditCard, AlertCircle, CheckCircle, Search, X, DollarSign
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { clsx } from 'clsx';
import { format, subDays, startOfMonth } from 'date-fns';

const GREEN_COLOR = '#10B981';
const RED_COLOR = '#EF4444';

const FeesAnalysis = () => {
    const { classId } = useParams();
    const navigate = useNavigate();

    const [currentMonth, setCurrentMonth] = useState(format(new Date(), 'yyyy-MM'));

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'status', direction: 'asc' });

    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [showPayModal, setShowPayModal] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState(0);

    useEffect(() => {
        fetchAnalysis();
    }, [currentMonth, classId]);

    const fetchAnalysis = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/fees/analysis/${classId}`, {
                params: {
                    month: currentMonth
                }
            });
            setData(res.data);
        } catch (error) {
            console.error("Error fetching fee analysis:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleRecordPayment = async () => {
        if (!selectedStudent) return;
        try {
            await axios.post('http://localhost:3001/api/fees/pay', {
                classId,
                studentId: selectedStudent._id,
                amount: paymentAmount,
                month: currentMonth,
                paymentMethod: 'cash' // Default for now
            });
            setShowPayModal(false);
            fetchAnalysis(); // Refresh
        } catch (error) {
            console.error('Payment error:', error);
            alert('Failed to record payment');
        }
    };

    const sortedTableData = useMemo(() => {
        if (!data?.studentTable) return [];
        let filtered = data.studentTable.filter((s: any) =>
            s.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        return filtered.sort((a: any, b: any) => {
            if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
            if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [data, searchTerm, sortConfig]);

    const requestSort = (key: string) => {
        let direction: 'asc' | 'desc' = 'desc';
        if (sortConfig.key === key && sortConfig.direction === 'desc') {
            direction = 'asc';
        }
        setSortConfig({ key, direction });
    };

    if (loading) return <div className="flex items-center justify-center min-h-[60vh] text-primary font-medium animate-pulse">Loading financial data...</div>;

    if (!data || !data.kpis) {
        return <div className="flex items-center justify-center min-h-[60vh] text-neutral-textSecondary">
            <div className="text-center">
                <AlertCircle size={48} className="mx-auto mb-2 opacity-50" />
                <p>Unable to load fees data.</p>
                <button onClick={fetchAnalysis} className="text-primary text-sm font-bold mt-2 hover:underline">Retry</button>
            </div>
        </div>;
    }

    // Check for empty students
    if (data.kpis.totalStudents === 0) {
        return (
            <div className="flex items-center justify-center min-h-[60vh] text-9xl font-thin text-neutral-300 select-none">
                -
            </div>
        );
    }

    const pieData = [
        { name: 'Collected', value: data?.kpis?.totalCollected },
        { name: 'Pending', value: data?.kpis?.totalExpected - data?.kpis?.totalCollected }
    ].filter(i => i.value > 0);

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* Header & Filters */}
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 hover:bg-neutral-bg rounded-full transition-colors text-neutral-textSecondary"
                        >
                            <ChevronLeft size={24} />
                        </button>
                        <div>
                            <h1 className="text-2xl font-black text-neutral-text tracking-tight">Fees Analysis</h1>
                            <p className="text-neutral-textSecondary text-sm">Financial overview for {data?.classDetails?.className}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center bg-neutral-bg p-2 rounded-xl border border-neutral-border">
                            <Calendar size={18} className="text-neutral-textSecondary ml-2 mr-3" />
                            <input
                                type="month"
                                value={currentMonth}
                                onChange={(e) => setCurrentMonth(e.target.value)}
                                className="bg-transparent font-bold text-neutral-text outline-none text-sm"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard
                    title="Collection Rate"
                    value={`${data?.kpis?.collectionRate}%`}
                    icon={<TrendingUp size={20} />}
                    trend={data?.kpis?.collectionRate > 80 ? 'positive' : 'negative'}
                    color="teal"
                />
                <KPICard
                    title="Total Collected"
                    value={`₹${data?.kpis?.totalCollected?.toLocaleString()}`}
                    icon={<CheckCircle size={20} />}
                    color="green"
                />
                <KPICard
                    title="Pending Due"
                    value={`₹${(data?.kpis?.totalExpected - data?.kpis?.totalCollected)?.toLocaleString()}`}
                    icon={<AlertCircle size={20} />}
                    trend="negative"
                    color="red"
                />
                <KPICard
                    title="Expected Revenue"
                    value={`₹${data?.kpis?.totalExpected?.toLocaleString()}`}
                    icon={<CreditCard size={20} />}
                    color="neutral"
                />
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Collection Trend */}
                <ChartWrapper title="6-Month Collection Trend">
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={data?.trends}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="month"
                                fontSize={10}
                                axisLine={false}
                                tickLine={false}
                                dy={10}
                            />
                            <YAxis
                                fontSize={10}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(val) => `₹${val / 1000}k`}
                            />
                            <Tooltip
                                cursor={{ fill: '#f8fafc' }}
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                formatter={(val: any) => [`₹${val}`, 'Collected']}
                            />
                            <Bar
                                dataKey="collected"
                                fill={GREEN_COLOR}
                                radius={[6, 6, 0, 0]}
                                barSize={40}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </ChartWrapper>

                {/* Status Breakdown */}
                <ChartWrapper title="Payment Status Breakdown">
                    <div className="flex flex-col md:flex-row items-center justify-center">
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    innerRadius={80}
                                    outerRadius={100}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    <Cell fill={GREEN_COLOR} />
                                    <Cell fill={RED_COLOR} />
                                </Pie>
                                <Tooltip formatter={(val: any) => `₹${val}`} />
                                <Legend verticalAlign="bottom" height={36} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="text-center md:absolute">
                            <p className="text-3xl font-black text-neutral-text">{data?.kpis?.paidCount}/{data?.kpis?.totalStudents || data?.studentTable?.length}</p>
                            <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest">Students Paid</p>
                        </div>
                    </div>
                </ChartWrapper>
            </div>

            {/* Student Table */}
            <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden flex flex-col">
                <div className="p-6 border-b border-neutral-border flex flex-col md:flex-row justify-between items-center gap-4 bg-neutral-bg/30">
                    <h3 className="font-black text-neutral-text uppercase tracking-tight">Student Fee Records</h3>
                    <div className="relative w-full md:w-64">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-textSecondary" />
                        <input
                            type="text"
                            placeholder="Search student..."
                            className="input-field pl-10 py-2 text-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-neutral-bg/50">
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border">Student</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Amount Due</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-border">
                            {sortedTableData.map((student: any) => (
                                <tr
                                    key={student._id}
                                    className="hover:bg-neutral-hover transition-colors group"
                                >
                                    <td className="px-6 py-4">
                                        <div className="flex items-center space-x-3">
                                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black">
                                                {student.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="font-bold text-neutral-text">{student.name}</p>
                                                <p className="text-xs text-neutral-textSecondary">{student.phoneNumber}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center font-mono text-sm font-bold opacity-80">
                                        ₹{student.expectedAmount}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={clsx(
                                            "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider",
                                            student.status === 'paid' ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
                                        )}>
                                            {student.status}
                                        </span>
                                        {student.paidDate && <p className="text-[10px] text-neutral-textSecondary mt-1">on {format(new Date(student.paidDate), 'dd MMM')}</p>}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {student.status !== 'paid' && (
                                            <button
                                                onClick={() => {
                                                    setSelectedStudent(student);
                                                    setPaymentAmount(student.expectedAmount);
                                                    setShowPayModal(true);
                                                }}
                                                className="btn-primary text-xs px-3 py-1.5"
                                            >
                                                Mark Paid
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Payment Modal */}
            {showPayModal && selectedStudent && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-scale-up">
                        <div className="p-6 bg-neutral-bg border-b border-neutral-border flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-black text-neutral-text">Record Payment</h3>
                                <p className="text-sm text-neutral-textSecondary">for {selectedStudent.name}</p>
                            </div>
                            <button onClick={() => setShowPayModal(false)} className="text-neutral-textSecondary hover:text-neutral-text"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Amount (₹)</label>
                                <input
                                    type="number"
                                    value={paymentAmount}
                                    onChange={(e) => setPaymentAmount(parseInt(e.target.value))}
                                    className="input-field text-2xl font-black"
                                    min="0"
                                />
                            </div>
                            <div className="p-4 bg-yellow-50 text-yellow-800 text-xs rounded-lg border border-yellow-100">
                                <strong>Note:</strong> Marking this as paid will record a transaction for {format(new Date(currentMonth), 'MMMM yyyy')}.
                            </div>
                            <button onClick={handleRecordPayment} className="btn-primary w-full py-3 text-sm font-bold">
                                Confirm Payment
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Reused components from Attendance Analysis style
const KPICard = ({ title, value, icon, trend, color }: any) => (
    <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm flex flex-col justify-between group hover:border-primary transition-all duration-300">
        <div className="flex justify-between items-start mb-4">
            <div className={clsx(
                "p-3 rounded-xl",
                color === 'teal' ? "bg-cyan-50 text-cyan-600" :
                    color === 'green' ? "bg-emerald-50 text-emerald-600" :
                        color === 'red' ? "bg-rose-50 text-rose-600" : "bg-neutral-bg text-neutral-textSecondary"
            )}>
                {icon}
            </div>
            {trend && (
                <div className={clsx(
                    "flex items-center text-[10px] font-black uppercase tracking-tighter px-2 py-1 rounded-full",
                    trend === 'positive' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                )}>
                    {trend === 'positive' ? 'Good' : 'Needs Action'}
                </div>
            )}
        </div>
        <div>
            <h3 className="text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest mb-1">{title}</h3>
            <p className="text-3xl font-black text-neutral-text tracking-tighter">{value}</p>
        </div>
    </div>
);

const ChartWrapper = ({ title, children, className }: any) => (
    <div className={clsx("bg-white p-6 rounded-2xl border border-neutral-border shadow-sm", className)}>
        <h3 className="font-black text-neutral-textSecondary text-[10px] uppercase tracking-widest mb-6 flex items-center">
            <TrendingUp size={14} className="mr-2 text-primary" />
            {title}
        </h3>
        <div className="h-[300px]">
            {children}
        </div>
    </div>
);

export default FeesAnalysis;
