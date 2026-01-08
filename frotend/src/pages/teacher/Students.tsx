import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Search, Edit2, Trash2, X, Check, Users, BarChart3, Mic, MicOff } from 'lucide-react';
import { clsx } from 'clsx';
import StudentAnalysis from '../../components/StudentAnalysis';
import StudentVoiceEntry from '../../components/StudentVoiceEntry';

interface StudentData {
    _id: string;
    name: string;
    phoneNumber: string;
    dateOfJoin: string;
    feesStatus: boolean;
    classIds: any[];
    plainPassword?: string;
}

interface ClassData {
    _id: string;
    className: string;
}

const Students = () => {
    const [students, setStudents] = useState<StudentData[]>([]);
    const [classes, setClasses] = useState<ClassData[]>([]);
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [analysisStudentId, setAnalysisStudentId] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        phoneNumber: '',
        dateOfJoin: new Date().toISOString().split('T')[0],
        feesStatus: false,
        classIds: [] as string[]
    });

    const [entryMode, setEntryMode] = useState<'manual' | 'voice'>('manual');
    const [voiceStudents, setVoiceStudents] = useState<{ name: string; phoneNumber: string; classId?: string }[]>([]);
    const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [studentsRes, classesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/students'),
                axios.get('http://localhost:3001/api/classes')
            ]);
            setStudents(studentsRes.data);
            setClasses(classesRes.data);
        } catch (error) {
            console.error("Error fetching data", error);
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setIsEditing(false);
        setEntryMode('manual');
        setVoiceStudents([]);
        setFormData({
            name: '',
            phoneNumber: '',
            dateOfJoin: new Date().toISOString().split('T')[0],
            feesStatus: false,
            classIds: []
        });
        setShowModal(true);
    };

    const openEditModal = (student: StudentData) => {
        setIsEditing(true);
        setCurrentId(student._id);
        const sClassIds = student.classIds.map((c: any) => c._id || c);
        setFormData({
            name: student.name,
            phoneNumber: student.phoneNumber,
            dateOfJoin: student.dateOfJoin ? student.dateOfJoin.split('T')[0] : '',
            feesStatus: student.feesStatus,
            classIds: sClassIds
        });
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await axios.put(`http://localhost:3001/api/students/${currentId}`, formData);
                setShowModal(false); // Close normal modal
            } else {
                const res = await axios.post('http://localhost:3001/api/students', formData);
                // On success, show the generated password to the teacher
                alert(`Student Added Successfully!\n\nName: ${res.data.name}\nPassword: ${res.data.generatedPassword}\n\nPlease share this password with the student.`);
                // Ideally, we would use a nice modal here, but alert ensures it is seen immediately for this request.
                setShowModal(false);
            }
            fetchData();
        } catch (error) {
            console.error("Error saving student", error);
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Are you sure you want to delete this student?")) {
            try {
                await axios.delete(`http://localhost:3001/api/students/${id}`);
                fetchData();
            } catch (error) {
                console.error(error);
            }
        }
    };

    const handleBulkSubmit = async () => {
        if (voiceStudents.length === 0) return;
        setIsSubmittingBulk(true);

        try {
            const newCredentials = [];
            // Process sequentially to ensure order and avoid rate limits
            for (const student of voiceStudents) {
                const res = await axios.post('http://localhost:3001/api/students', {
                    name: student.name,
                    phoneNumber: student.phoneNumber,
                    dateOfJoin: new Date().toISOString().split('T')[0],
                    feesStatus: false,
                    classIds: student.classId ? [student.classId] : []
                });
                newCredentials.push({ name: student.name, password: res.data.generatedPassword });
            }

            // Format credentials for display
            const credsString = newCredentials.map(c => `${c.name}: ${c.password}`).join('\n');
            alert(`Students Added Successfully!\n\nPlease save these credentials:\n\n${credsString}`);

            setShowModal(false);
            fetchData();
            setIsSubmittingBulk(false);
        } catch (error) {
            console.error("Error adding bulk students", error);
            setIsSubmittingBulk(false);
        }
    };

    const toggleClassSelection = (classId: string) => {
        setFormData(prev => {
            const exists = prev.classIds.includes(classId);
            if (exists) {
                return { ...prev, classIds: prev.classIds.filter(id => id !== classId) };
            } else {
                return { ...prev, classIds: [...prev.classIds, classId] };
            }
        });
    };

    const filteredStudents = students.filter(student =>
        student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        student.phoneNumber.includes(searchTerm)
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-lg border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Students</h1>
                    <p className="text-neutral-textSecondary text-sm">Manage enrollments.</p>
                </div>
                <div className="flex space-x-3">
                    <div className="relative group">
                        <input
                            type="text"
                            placeholder="Search..."
                            className="pl-9 pr-4 py-2 border border-neutral-border rounded-lg text-sm text-neutral-text outline-none focus:ring-2 focus:ring-primary focus:border-primary w-64 transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <Search className="absolute left-3 top-2.5 text-neutral-textSecondary w-4 h-4" />
                    </div>
                    <button
                        onClick={openAddModal}
                        className="btn-primary"
                    >
                        <Plus size={18} className="mr-2" />
                        <span>Add Student</span>
                    </button>
                </div>
            </div>

            <div className="bg-white border border-neutral-border rounded-[8px] overflow-hidden shadow-elevation-1">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-neutral-bg border-b border-neutral-border text-xs uppercase tracking-wide text-neutral-textSecondary font-semibold">
                                <th className="px-6 py-4">Name</th>
                                <th className="px-6 py-4">Phone</th>
                                <th className="px-6 py-4">Assigned Classes</th>
                                <th className="px-6 py-4">Fees Status</th>
                                <th className="px-6 py-4">Password</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-border">
                            {loading ? (
                                <tr><td colSpan={5} className="px-6 py-8 text-center text-primary">Loading...</td></tr>
                            ) : filteredStudents.length === 0 ? (
                                <tr><td colSpan={5} className="px-6 py-12 text-center text-neutral-textSecondary flex flex-col items-center">
                                    <Users size={24} className="mb-2 opacity-50" />
                                    No students found
                                </td></tr>
                            ) : (
                                filteredStudents.map((student, idx) => (
                                    <tr key={student._id} className={clsx("hover:bg-neutral-hover transition duration-150", idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]')}>
                                        <td className="px-6 py-4 font-medium text-neutral-text">
                                            <div className="flex items-center space-x-3">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold border border-blue-200">
                                                    {student.name.charAt(0)}
                                                </div>
                                                <span>{student.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-neutral-textSecondary font-mono text-sm">{student.phoneNumber}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                {student.classIds.length > 0 ? student.classIds.map((c: any, i) => (
                                                    <span key={i} className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600 border border-slate-200">
                                                        {c.className || 'Unknown'}
                                                    </span>
                                                )) : <span className="text-neutral-textSecondary text-xs italic">Unassigned</span>}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {student.feesStatus ? (
                                                <span className="badge-success">Paid</span>
                                            ) : (
                                                <span className="badge-danger">Pending</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-xs font-mono text-neutral-textSecondary select-all">
                                            {student.plainPassword || <span className="italic text-neutral-textSecondary/50">N/A</span>}
                                        </td>
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button
                                                onClick={() => setAnalysisStudentId(student._id)}
                                                className="text-neutral-textSecondary hover:text-success transition p-1"
                                                title="View Analysis"
                                            >
                                                <BarChart3 size={16} />
                                            </button>
                                            <button onClick={() => openEditModal(student)} className="text-neutral-textSecondary hover:text-primary transition p-1"><Edit2 size={16} /></button>
                                            <button onClick={() => handleDelete(student._id)} className="text-neutral-textSecondary hover:text-danger transition p-1"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100]">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-lg overflow-hidden animate-scale-up">
                        <div className="p-6 border-b border-neutral-border bg-neutral-bg flex justify-between items-center">
                            <h3 className="text-lg font-bold text-neutral-text">{isEditing ? 'Edit Student' : 'Add New Student'}</h3>
                            <button onClick={() => setShowModal(false)} className="text-neutral-textSecondary hover:text-neutral-text"><X size={20} /></button>
                        </div>

                        <div className="p-6">
                            {!isEditing && (
                                <div className="flex gap-4 mb-6">
                                    <button
                                        onClick={() => setEntryMode('manual')}
                                        className={clsx(
                                            "flex-1 p-3 rounded-xl border flex items-center justify-center gap-2 transition-all font-bold text-sm",
                                            entryMode === 'manual'
                                                ? "border-primary bg-primary/5 text-primary"
                                                : "border-neutral-border text-neutral-textSecondary hover:border-primary/50"
                                        )}
                                    >
                                        <Edit2 size={16} />
                                        Manual Entry
                                    </button>
                                    <button
                                        onClick={() => setEntryMode('voice')}
                                        className={clsx(
                                            "flex-1 p-3 rounded-xl border flex items-center justify-center gap-2 transition-all font-bold text-sm",
                                            entryMode === 'voice'
                                                ? "border-primary bg-primary/5 text-primary"
                                                : "border-neutral-border text-neutral-textSecondary hover:border-primary/50"
                                        )}
                                    >
                                        <Mic size={16} />
                                        Voice Bulk Add
                                    </button>
                                </div>
                            )}

                            {entryMode === 'voice' && !isEditing ? (
                                <div className="space-y-4">
                                    <StudentVoiceEntry
                                        onDataUpdate={setVoiceStudents}
                                        classes={classes}
                                    />

                                    <div className="pt-4 flex space-x-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowModal(false)}
                                            className="flex-1 btn-secondary"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleBulkSubmit}
                                            disabled={voiceStudents.length === 0 || isSubmittingBulk}
                                            className="flex-1 btn-primary disabled:opacity-50 flex items-center justify-center gap-2"
                                        >
                                            {isSubmittingBulk ? 'Adding...' : `Add ${voiceStudents.length} Students`}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase">Name</label>
                                            <input
                                                type="text" required
                                                className="input-field"
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase">Phone</label>
                                            <input
                                                type="text" required
                                                className="input-field font-mono"
                                                value={formData.phoneNumber}
                                                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-neutral-textSecondary mb-2 uppercase">Assign Classes</label>
                                        <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1 customize-scrollbar border border-neutral-border rounded-lg p-2 bg-neutral-bg">
                                            {classes.map(cls => (
                                                <div
                                                    key={cls._id}
                                                    onClick={() => toggleClassSelection(cls._id)}
                                                    className={clsx(
                                                        "cursor-pointer px-3 py-2 rounded-[6px] border transition-all flex items-center justify-between text-sm select-none",
                                                        formData.classIds.includes(cls._id)
                                                            ? "bg-primary/10 border-primary text-primary font-medium"
                                                            : "bg-white border-neutral-border text-neutral-text hover:bg-neutral-hover"
                                                    )}
                                                >
                                                    <span>{cls.className}</span>
                                                    {formData.classIds.includes(cls._id) && <Check size={14} className="text-primary" />}
                                                </div>
                                            ))}
                                            {classes.length === 0 && <p className="col-span-2 text-xs text-neutral-textSecondary text-center py-2">No classes found.</p>}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase">Date of Join</label>
                                            <input
                                                type="date" required
                                                className="input-field"
                                                value={formData.dateOfJoin}
                                                onChange={(e) => setFormData({ ...formData, dateOfJoin: e.target.value })}
                                            />
                                        </div>
                                        <div className="flex items-center h-full pt-5">
                                            <label className="flex items-center space-x-3 cursor-pointer group select-none">
                                                <div className={clsx(
                                                    "w-5 h-5 rounded border flex items-center justify-center transition-all",
                                                    formData.feesStatus ? "bg-success border-success" : "bg-white border-neutral-textSecondary group-hover:border-primary"
                                                )}>
                                                    {formData.feesStatus && <Check size={12} className="text-white" />}
                                                </div>
                                                <input
                                                    type="checkbox" className="hidden"
                                                    checked={formData.feesStatus}
                                                    onChange={(e) => setFormData({ ...formData, feesStatus: e.target.checked })}
                                                />
                                                <span className="text-sm text-neutral-text group-hover:text-primary transition-colors">Fees Paid</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="pt-4 flex space-x-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowModal(false)}
                                            className="flex-1 btn-secondary"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="flex-1 btn-primary"
                                        >
                                            {isEditing ? 'Save' : 'Register'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Student Analysis Modal */}
            {
                analysisStudentId && (
                    <StudentAnalysis
                        studentId={analysisStudentId}
                        onClose={() => setAnalysisStudentId(null)}
                    />
                )
            }
        </div >
    );
};

export default Students;
