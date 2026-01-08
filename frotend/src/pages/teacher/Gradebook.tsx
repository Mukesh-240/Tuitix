import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    Plus, BookOpen, Calendar, Users, TrendingUp,
    ChevronRight, Search, X, Mic, MicOff, Check,
    AlertCircle, BarChart3, Edit
} from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import VoiceEntry from '../../components/VoiceEntry';

const SUBJECTS = ['Math', 'Physics', 'Chemistry', 'Biology', 'English', 'Social Science', 'Computer Science', 'Other'];

const Gradebook = () => {
    const navigate = useNavigate();
    const [tests, setTests] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Modal states
    const [showAddModal, setShowAddModal] = useState(false);
    const [showMarksModal, setShowMarksModal] = useState(false);
    const [selectedTest, setSelectedTest] = useState<any>(null);

    // Form states
    const [formData, setFormData] = useState({
        testName: '',
        subject: 'Math',
        classId: '',
        maxMarks: 100,
        passMarks: 33,
        testDate: format(new Date(), 'yyyy-MM-dd'),
        entryMode: 'manual' as 'manual' | 'voice'
    });

    // Marks entry states
    const [students, setStudents] = useState<any[]>([]);
    const [marksData, setMarksData] = useState<Record<string, { marks: number; status: string }>>({});
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [testsRes, classesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/tests/all'),
                axios.get('http://localhost:3001/api/classes')
            ]);
            setTests(testsRes.data);
            setClasses(classesRes.data);
            if (classesRes.data.length > 0) {
                setFormData(prev => ({ ...prev, classId: classesRes.data[0]._id }));
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateTest = async () => {
        if (!formData.testName || !formData.classId) return;

        try {
            const res = await axios.post('http://localhost:3001/api/tests', formData);
            setSelectedTest(res.data.test);
            setShowAddModal(false);

            // Fetch students for marks entry
            const studentsRes = await axios.get(`http://localhost:3001/api/classes/${formData.classId}`);
            const studentList = studentsRes.data.studentIds || [];
            setStudents(studentList);

            // Initialize marks data
            const initial: Record<string, { marks: number; status: string }> = {};
            studentList.forEach((s: any) => {
                initial[s._id] = { marks: 0, status: 'present' };
            });
            setMarksData(initial);
            setShowMarksModal(true);
        } catch (error) {
            console.error('Error creating test:', error);
        }
    };

    const handleEditMarks = async (e: React.MouseEvent, test: any) => {
        e.stopPropagation(); // Prevent navigation to analysis
        setSelectedTest(test);

        try {
            // Fetch existing analysis to populate marks
            const res = await axios.get(`http://localhost:3001/api/tests/${test._id}/analysis`);
            const { allStudents } = res.data;

            // Set students list
            setStudents(allStudents.map((s: any) => ({
                _id: s.id,
                name: s.name
            })));

            // Populate marks data
            const currentMarks: Record<string, { marks: number; status: string }> = {};
            allStudents.forEach((s: any) => {
                currentMarks[s.id] = {
                    marks: s.marks || 0,
                    status: s.status || 'present'
                };
            });
            setMarksData(currentMarks);

            // Set form data for context if needed
            setFormData(prev => ({
                ...prev,
                maxMarks: test.maxMarks,
                passMarks: test.passMarks,
                entryMode: 'manual' // Default to manual on edit
            }));

            setShowMarksModal(true);
        } catch (error) {
            console.error('Error fetching existing marks:', error);
        }
    };

    const handleUpdateMark = (studentId: string, value: number) => {
        setMarksData(prev => ({
            ...prev,
            [studentId]: { ...prev[studentId], marks: value }
        }));
    };

    const handleToggleStatus = (studentId: string) => {
        setMarksData(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                status: prev[studentId].status === 'present' ? 'absent' : 'present'
            }
        }));
    };

    const handleMarkAllPresent = () => {
        setMarksData(prev => {
            const updated = { ...prev };
            Object.keys(updated).forEach(id => {
                updated[id] = { ...updated[id], status: 'present' };
            });
            return updated;
        });
    };

    const handleVoiceData = (data: { studentId: string; marks: number }[]) => {
        setMarksData(prev => {
            const updated = { ...prev };
            data.forEach(d => {
                if (updated[d.studentId]) {
                    updated[d.studentId] = { marks: d.marks, status: 'present' };
                }
            });
            return updated;
        });
    };

    const handleSubmitMarks = async () => {
        if (!selectedTest) return;
        setSubmitting(true);

        try {
            const marks = Object.entries(marksData).map(([studentId, data]) => ({
                studentId,
                marks: data.marks,
                status: data.status
            }));

            await axios.post(`http://localhost:3001/api/tests/${selectedTest._id}/marks`, { marks });
            setShowMarksModal(false);
            fetchData();
        } catch (error) {
            console.error('Error submitting marks:', error);
        } finally {
            setSubmitting(false);
        }
    };

    const getValidationStatus = (marks: number) => {
        if (!selectedTest) return null;
        if (marks > selectedTest.maxMarks) return 'exceeds';
        if (marks < selectedTest.passMarks) return 'below-pass';
        if (marks < 0) return 'invalid';
        return 'valid';
    };

    const filteredTests = tests.filter(t =>
        t.testName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* Header */}
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-2xl font-black text-neutral-text tracking-tight flex items-center gap-3">
                            <BookOpen className="text-primary" size={28} />
                            Gradebook
                        </h1>
                        <p className="text-neutral-textSecondary text-sm mt-1">
                            Track tests, enter marks, and analyze performance.
                        </p>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-textSecondary" />
                            <input
                                type="text"
                                placeholder="Search tests..."
                                className="input-field pl-10 py-2.5 w-64"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <button
                            onClick={() => navigate('/teacher/ai-insights')}
                            className="btn-secondary px-4 py-2.5 flex items-center gap-2"
                        >
                            <BarChart3 size={18} />
                            <span className="hidden md:inline">AI Insights</span>
                        </button>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="btn-primary px-4 py-2.5 flex items-center gap-2"
                        >
                            <Plus size={18} />
                            <span>Add Test</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard
                    title="Total Tests"
                    value={tests.length}
                    icon={<BookOpen size={20} />}
                    color="primary"
                />
                <StatCard
                    title="This Month"
                    value={tests.filter(t => new Date(t.testDate).getMonth() === new Date().getMonth()).length}
                    icon={<Calendar size={20} />}
                    color="teal"
                />
                <StatCard
                    title="Avg Pass Rate"
                    value={`${Math.round(tests.reduce((sum, t) => sum + (t.stats?.passRate || 0), 0) / (tests.length || 1))}%`}
                    icon={<TrendingUp size={20} />}
                    color="green"
                />
                <StatCard
                    title="Classes"
                    value={classes.length}
                    icon={<Users size={20} />}
                    color="amber"
                />
            </div>

            {/* Tests List */}
            <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden">
                <div className="p-6 border-b border-neutral-border bg-neutral-bg/30">
                    <h2 className="font-black text-neutral-text uppercase tracking-tight">All Tests</h2>
                </div>

                {filteredTests.length === 0 ? (
                    <div className="p-12 text-center">
                        <BookOpen size={48} className="mx-auto text-neutral-border mb-4" />
                        <h3 className="text-lg font-bold text-neutral-text mb-2">No tests yet</h3>
                        <p className="text-neutral-textSecondary mb-6">Create your first test to start tracking performance.</p>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="btn-primary px-6 py-3"
                        >
                            <Plus size={18} className="inline mr-2" />
                            Add Your First Test
                        </button>
                    </div>
                ) : (
                    <div className="divide-y divide-neutral-border">
                        {filteredTests.map((test) => (
                            <div
                                key={test._id}
                                className="p-6 hover:bg-neutral-hover transition-colors cursor-pointer group"
                                onClick={() => navigate(`/teacher/gradebook/analysis/${test._id}`)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black">
                                            {test.subject.charAt(0)}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-neutral-text group-hover:text-primary transition-colors">
                                                {test.testName}
                                            </h3>
                                            <div className="flex items-center gap-4 text-sm text-neutral-textSecondary mt-1">
                                                <span>{test.subject}</span>
                                                <span>•</span>
                                                <span>{test.classId?.className}</span>
                                                <span>•</span>
                                                <span>{format(new Date(test.testDate), 'dd MMM yyyy')}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-6">
                                        <button
                                            onClick={(e) => handleEditMarks(e, test)}
                                            className="p-2 hover:bg-primary/10 rounded-full text-primary transition-colors"
                                            title="Edit Marks"
                                        >
                                            <Edit size={20} />
                                        </button>
                                        <div className="text-right hidden md:block">
                                            <p className="text-2xl font-black text-neutral-text">{test.stats?.classAverage || 0}%</p>
                                            <p className="text-xs text-neutral-textSecondary">Class Average</p>
                                        </div>
                                        <div className="text-right hidden md:block">
                                            <p className="text-2xl font-black text-success">{test.stats?.passRate || 0}%</p>
                                            <p className="text-xs text-neutral-textSecondary">Pass Rate</p>
                                        </div>
                                        <ChevronRight className="text-neutral-border group-hover:text-primary transition-colors" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add Test Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-scale-up">
                        <div className="p-6 border-b border-neutral-border flex justify-between items-center">
                            <h2 className="text-xl font-black text-neutral-text">Add New Test</h2>
                            <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-neutral-bg rounded-full">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                    Test/Exam Name
                                </label>
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder="e.g., Unit Test 1"
                                    value={formData.testName}
                                    onChange={(e) => setFormData({ ...formData, testName: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                        Subject
                                    </label>
                                    <select
                                        className="input-field"
                                        value={formData.subject}
                                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                    >
                                        {SUBJECTS.map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                        Class
                                    </label>
                                    <select
                                        className="input-field"
                                        value={formData.classId}
                                        onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                                    >
                                        {classes.map(c => (
                                            <option key={c._id} value={c._id}>{c.className}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                        Max Marks
                                    </label>
                                    <input
                                        type="number"
                                        className="input-field"
                                        value={formData.maxMarks}
                                        onChange={(e) => setFormData({ ...formData, maxMarks: parseInt(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                        Pass Marks
                                    </label>
                                    <input
                                        type="number"
                                        className="input-field"
                                        value={formData.passMarks}
                                        onChange={(e) => setFormData({ ...formData, passMarks: parseInt(e.target.value) || 0 })}
                                    />
                                    {formData.passMarks > formData.maxMarks && (
                                        <p className="text-danger text-xs mt-1">Must be ≤ max marks</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-2">
                                        Test Date
                                    </label>
                                    <input
                                        type="date"
                                        className="input-field"
                                        value={formData.testDate}
                                        onChange={(e) => setFormData({ ...formData, testDate: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mb-3">
                                    Entry Mode
                                </label>
                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setFormData({ ...formData, entryMode: 'manual' })}
                                        className={clsx(
                                            "flex-1 p-4 rounded-xl border-2 flex items-center justify-center gap-3 transition-all",
                                            formData.entryMode === 'manual'
                                                ? "border-primary bg-primary/5"
                                                : "border-neutral-border hover:border-primary/50"
                                        )}
                                    >
                                        <Check size={20} className={formData.entryMode === 'manual' ? 'text-primary' : 'text-neutral-textSecondary'} />
                                        <span className="font-bold">Manual Entry</span>
                                    </button>
                                    <button
                                        onClick={() => setFormData({ ...formData, entryMode: 'voice' })}
                                        className={clsx(
                                            "flex-1 p-4 rounded-xl border-2 flex items-center justify-center gap-3 transition-all",
                                            formData.entryMode === 'voice'
                                                ? "border-primary bg-primary/5"
                                                : "border-neutral-border hover:border-primary/50"
                                        )}
                                    >
                                        <Mic size={20} className={formData.entryMode === 'voice' ? 'text-primary' : 'text-neutral-textSecondary'} />
                                        <span className="font-bold">Voice Entry</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 bg-neutral-bg/30 border-t border-neutral-border flex justify-end gap-3">
                            <button
                                onClick={() => setShowAddModal(false)}
                                className="btn-secondary px-6 py-3"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateTest}
                                disabled={!formData.testName || !formData.classId || formData.passMarks > formData.maxMarks}
                                className="btn-primary px-6 py-3 disabled:opacity-50"
                            >
                                Create & Enter Marks
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Marks Entry Modal */}
            {showMarksModal && selectedTest && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden animate-scale-up flex flex-col">
                        <div className="p-6 border-b border-neutral-border flex justify-between items-center shrink-0">
                            <div>
                                <h2 className="text-xl font-black text-neutral-text">{selectedTest.testName}</h2>
                                <p className="text-sm text-neutral-textSecondary">
                                    {selectedTest.subject} • Max: {selectedTest.maxMarks} • Pass: {selectedTest.passMarks}
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleMarkAllPresent}
                                    className="btn-secondary px-4 py-2 text-sm"
                                >
                                    Mark All Present
                                </button>
                                <button onClick={() => setShowMarksModal(false)} className="p-2 hover:bg-neutral-bg rounded-full">
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {formData.entryMode === 'voice' ? (
                                <VoiceEntry
                                    students={students}
                                    maxMarks={selectedTest.maxMarks}
                                    passMarks={selectedTest.passMarks}
                                    onDataUpdate={handleVoiceData}
                                />
                            ) : (
                                <div className="space-y-3">
                                    {students.map((student: any) => {
                                        const data = marksData[student._id] || { marks: 0, status: 'present' };
                                        const validation = data.status === 'present' ? getValidationStatus(data.marks) : null;

                                        return (
                                            <div
                                                key={student._id}
                                                className={clsx(
                                                    "p-4 rounded-xl border flex items-center justify-between gap-4 transition-all",
                                                    data.status === 'absent' ? 'bg-neutral-bg/50 border-neutral-border' :
                                                        validation === 'exceeds' ? 'bg-danger/5 border-danger' :
                                                            validation === 'below-pass' ? 'bg-warning/5 border-warning' :
                                                                'border-neutral-border hover:border-primary/50'
                                                )}
                                            >
                                                <div className="flex items-center gap-3 flex-1">
                                                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                                                        {student.name.charAt(0)}
                                                    </div>
                                                    <span className={clsx(
                                                        "font-bold",
                                                        data.status === 'absent' ? 'text-neutral-textSecondary line-through' : 'text-neutral-text'
                                                    )}>
                                                        {student.name}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-4">
                                                    {data.status === 'present' && (
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="number"
                                                                className={clsx(
                                                                    "w-20 text-center py-2 rounded-lg border font-bold",
                                                                    validation === 'exceeds' ? 'border-danger text-danger' :
                                                                        validation === 'below-pass' ? 'border-warning text-warning' :
                                                                            'border-neutral-border'
                                                                )}
                                                                value={data.marks}
                                                                onChange={(e) => handleUpdateMark(student._id, parseInt(e.target.value) || 0)}
                                                                min={0}
                                                                max={selectedTest.maxMarks}
                                                            />
                                                            <span className="text-neutral-textSecondary">/ {selectedTest.maxMarks}</span>
                                                        </div>
                                                    )}

                                                    {validation === 'exceeds' && (
                                                        <span className="text-danger text-xs flex items-center gap-1">
                                                            <AlertCircle size={14} />
                                                            Exceeds max
                                                        </span>
                                                    )}
                                                    {validation === 'below-pass' && (
                                                        <span className="text-warning text-xs">Below pass</span>
                                                    )}

                                                    <button
                                                        onClick={() => handleToggleStatus(student._id)}
                                                        className={clsx(
                                                            "px-4 py-2 rounded-lg font-bold text-sm transition-all",
                                                            data.status === 'present'
                                                                ? 'bg-success/10 text-success'
                                                                : 'bg-danger/10 text-danger'
                                                        )}
                                                    >
                                                        {data.status === 'present' ? 'Present' : 'Absent'}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="p-6 bg-neutral-bg/30 border-t border-neutral-border flex justify-between items-center shrink-0">
                            <div className="text-sm text-neutral-textSecondary">
                                {Object.values(marksData).filter(m => m.status === 'present').length} present •{' '}
                                {Object.values(marksData).filter(m => m.status === 'absent').length} absent
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowMarksModal(false)}
                                    className="btn-secondary px-6 py-3"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSubmitMarks}
                                    disabled={submitting}
                                    className="btn-primary px-6 py-3 disabled:opacity-50"
                                >
                                    {submitting ? 'Saving...' : 'Submit Grades'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const StatCard = ({ title, value, icon, color }: { title: string; value: string | number; icon: React.ReactNode; color: string }) => (
    <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
        <div className="flex items-center justify-between">
            <div className={clsx(
                "p-3 rounded-xl",
                color === 'primary' ? 'bg-primary/10 text-primary' :
                    color === 'teal' ? 'bg-teal-50 text-teal-600' :
                        color === 'green' ? 'bg-success/10 text-success' :
                            'bg-amber-50 text-amber-600'
            )}>
                {icon}
            </div>
        </div>
        <div className="mt-4">
            <p className="text-3xl font-black text-neutral-text">{value}</p>
            <p className="text-xs font-bold text-neutral-textSecondary uppercase tracking-wider mt-1">{title}</p>
        </div>
    </div>
);

export default Gradebook;
