import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, X, Users, Edit2, Trash2, ChevronRight, BookOpen, Search, UserPlus, BarChart2, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';

interface ClassData {
    _id: string;
    className: string;
    classColor: string;
    studentIds: any[];
    defaultMonthlyFee: number;
    feeDueDayOfMonth: number;
}

interface StudentData {
    _id: string;
    name: string;
    phoneNumber: string;
}

// Strict Vibrant Palette
const CLASS_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA502', '#6C5CE7', '#A29BFE', '#00B894'];

const Classes = () => {
    const navigate = useNavigate();
    const [classes, setClasses] = useState<ClassData[]>([]);
    const [allStudents, setAllStudents] = useState<StudentData[]>([]);

    const [showModal, setShowModal] = useState(false);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [showAddStudentModal, setShowAddStudentModal] = useState(false);
    const [showFeeModal, setShowFeeModal] = useState(false);

    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState('');
    const [selectedClass, setSelectedClass] = useState<ClassData | null>(null);
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [feeFormData, setFeeFormData] = useState({ customFee: 0, useClassFee: true });
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

    const [formData, setFormData] = useState({ className: '', classColor: CLASS_COLORS[0], defaultMonthlyFee: 0, feeDueDayOfMonth: 1 });
    const [loading, setLoading] = useState(true);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchClasses();
    }, []);

    const fetchClasses = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/classes');
            setClasses(res.data);
        } catch (error) {
            console.error('Error fetching classes:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAllStudents = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/students');
            setAllStudents(res.data);
        } catch (error) {
            console.error("Error fetching students:", error);
        }
    };

    const openCreateModal = () => {
        setIsEditing(false);
        setFormData({ className: '', classColor: CLASS_COLORS[0], defaultMonthlyFee: 0, feeDueDayOfMonth: 1 });
        setShowModal(true);
    };

    const openEditModal = (cls: ClassData) => {
        setIsEditing(true);
        setCurrentId(cls._id);
        setFormData({
            className: cls.className,
            classColor: cls.classColor,
            defaultMonthlyFee: cls.defaultMonthlyFee || 0,
            feeDueDayOfMonth: cls.feeDueDayOfMonth || 1
        });
        setShowModal(true);
    };

    const openDetailsModal = async (classId: string) => {
        setLoadingDetails(true);
        setShowDetailsModal(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/classes/${classId}`);
            setSelectedClass(res.data);
        } catch (error) {
            console.error("Error fetching class details:", error);
        } finally {
            setLoadingDetails(false);
        }
    };

    const openAddStudentModal = async () => {
        if (!selectedClass) return;
        await fetchAllStudents();
        // Pre-select currently enrolled students
        const enrolledIds = selectedClass.studentIds.map((s: any) => s._id || s);
        setSelectedStudentIds(enrolledIds);
        setShowAddStudentModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await axios.put(`http://localhost:3001/api/classes/${currentId}`, formData);
            } else {
                await axios.post('http://localhost:3001/api/classes', formData);
            }
            setShowModal(false);
            fetchClasses();
        } catch (error) {
            console.error('Error saving class:', error);
        }
    };

    const handleUpdateFee = async () => {
        if (!selectedStudent || !selectedClass) return;
        try {
            await axios.put(`http://localhost:3001/api/students/${selectedStudent._id}`, {
                customMonthlyFee: feeFormData.useClassFee ? null : feeFormData.customFee
            });
            setShowFeeModal(false);
            openDetailsModal(selectedClass._id); // Refresh details
        } catch (error) {
            console.error('Error updating student fee:', error);
        }
    };

    const handleAddStudents = async () => {
        if (!selectedClass) return;
        try {
            await axios.put(`http://localhost:3001/api/classes/${selectedClass._id}`, {
                ...selectedClass, // Keep existing fields
                studentIds: selectedStudentIds // Update student list
            });
            setShowAddStudentModal(false);
            openDetailsModal(selectedClass._id); // Refresh details
            fetchClasses(); // Refresh main list count
        } catch (error) {
            console.error('Error updating class students:', error);
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this class? This action cannot be undone.')) {
            try {
                await axios.delete(`http://localhost:3001/api/classes/${id}`);
                fetchClasses();
            } catch (error) {
                console.error('Error deleting class:', error);
            }
        }
    };

    const toggleStudentSelection = (studentId: string) => {
        setSelectedStudentIds(prev =>
            prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
        );
    };

    const filteredStudents = allStudents.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.phoneNumber.includes(searchTerm)
    );

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-5 rounded-lg border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Classes</h1>
                    <p className="text-neutral-textSecondary text-sm">Manage your tuition batches.</p>
                </div>
                <button
                    onClick={openCreateModal}
                    className="btn-primary"
                >
                    <Plus size={18} className="mr-2" />
                    <span>New Class</span>
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center p-12 text-primary font-medium">Loading classes...</div>
            ) : classes.length === 0 ? (
                <div className="card text-center py-16 flex flex-col items-center">
                    <div className="w-16 h-16 bg-neutral-hover rounded-full flex items-center justify-center mb-4">
                        <BookOpen size={28} className="text-neutral-textSecondary" />
                    </div>
                    <h3 className="text-lg font-bold text-neutral-text mb-2">No Classes Yet</h3>
                    <p className="text-neutral-textSecondary mb-6 max-w-sm ml-auto mr-auto">Create your first class to get started with scheduling and attendance.</p>
                    <button onClick={openCreateModal} className="btn-primary">Create First Class</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {classes.map((cls) => (
                        <div key={cls._id} className="bg-white border border-neutral-border rounded-[8px] overflow-hidden shadow-elevation-1 hover:shadow-elevation-2 transition-all duration-200 group relative">
                            <div
                                className="absolute left-0 top-0 bottom-0 w-[6px]"
                                style={{ backgroundColor: cls.classColor }}
                            />
                            <div className="p-5 pl-7">
                                <div className="flex justify-between items-start mb-3">
                                    <h3 className="text-lg font-bold text-neutral-text">{cls.className}</h3>
                                    <div className="flex space-x-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => openEditModal(cls)}
                                            className="p-1.5 text-neutral-textSecondary hover:text-primary hover:bg-neutral-hover rounded transition"
                                            title="Edit Class"
                                        >
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(cls._id)}
                                            className="p-1.5 text-neutral-textSecondary hover:text-danger hover:bg-red-50 rounded transition"
                                            title="Delete Class"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center text-neutral-textSecondary text-sm mb-5">
                                    <Users size={16} className="mr-2" />
                                    <span>{cls.studentIds.length} Students</span>
                                </div>

                                <div className="pt-4 border-t border-neutral-border flex justify-between items-center">
                                    <span className="text-xs font-mono text-neutral-textSecondary uppercase">ID: {cls._id.substring(cls._id.length - 4)}</span>
                                    <button
                                        onClick={() => openDetailsModal(cls._id)}
                                        className="text-sm font-medium text-primary hover:text-primary-dark flex items-center transition"
                                    >
                                        View Details <ChevronRight size={16} className="ml-1" />
                                    </button>
                                </div>
                                <div className="mt-4">
                                    <div className="flex space-x-2">
                                        <button
                                            onClick={() => navigate(`analysis/${cls._id}`)}
                                            className="flex-1 btn-secondary text-xs py-2 flex items-center justify-center bg-neutral-bg hover:bg-primary/5 hover:text-primary transition-all"
                                        >
                                            <BarChart2 size={14} className="mr-2" />
                                            Attendance
                                        </button>
                                        <button
                                            onClick={() => navigate(`fees/${cls._id}`)}
                                            className="flex-1 btn-secondary text-xs py-2 flex items-center justify-center bg-neutral-bg hover:bg-green-50 hover:text-green-600 transition-all font-medium"
                                        >
                                            <div className="w-3.5 h-3.5 mr-2 rounded-full border-2 border-current flex items-center justify-center text-[8px] font-bold">₹</div>
                                            Fees
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100]">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-md overflow-hidden animate-scale-up">
                        <div className="p-6 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                            <h3 className="text-lg font-bold text-neutral-text">{isEditing ? 'Edit Class' : 'Create New Class'}</h3>
                            <button
                                onClick={() => setShowModal(false)}
                                className="text-neutral-textSecondary hover:text-neutral-text"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6">
                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase tracking-wide">Class Name</label>
                                    <input
                                        type="text"
                                        required
                                        className="input-field"
                                        value={formData.className}
                                        onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                                        placeholder="e.g. Physics - Grade 12"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase tracking-wide">Monthly Fee (₹)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            required
                                            className="input-field"
                                            value={formData.defaultMonthlyFee}
                                            onChange={(e) => setFormData({ ...formData, defaultMonthlyFee: parseInt(e.target.value) || 0 })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-neutral-textSecondary mb-1 uppercase tracking-wide">Fee Due Day</label>
                                        <select
                                            className="input-field"
                                            value={formData.feeDueDayOfMonth}
                                            onChange={(e) => setFormData({ ...formData, feeDueDayOfMonth: parseInt(e.target.value) })}
                                        >
                                            {[...Array(28)].map((_, i) => (
                                                <option key={i + 1} value={i + 1}>Due on {i + 1}{[1, 21].includes(i + 1) ? 'st' : [2, 22].includes(i + 1) ? 'nd' : [3, 23].includes(i + 1) ? 'rd' : 'th'}</option>
                                            ))}
                                        </select>
                                        <p className="text-[10px] text-neutral-textSecondary mt-1">Monthly fees due date for this class.</p>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-neutral-textSecondary mb-2 uppercase tracking-wide">Class Color</label>
                                    <div className="flex flex-wrap gap-3">
                                        {CLASS_COLORS.map(color => (
                                            <button
                                                key={color}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, classColor: color })}
                                                className={`w-8 h-8 rounded-full transition-transform hover:scale-110 flex items-center justify-center ${formData.classColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''}`}
                                                style={{ backgroundColor: color }}
                                            >
                                                {formData.classColor === color && <div className="w-2 h-2 bg-white rounded-full" />}
                                            </button>
                                        ))}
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
                                        {isEditing ? 'Save Changes' : 'Create Class'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* View Details Modal */}
            {showDetailsModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100]">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-2xl h-[600px] flex flex-col overflow-hidden animate-scale-up m-4">
                        <div className="p-6 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                            <div>
                                <h3 className="text-xl font-bold text-neutral-text">{selectedClass?.className}</h3>
                                <div className="flex items-center space-x-3 mt-1">
                                    <span className="text-xs text-neutral-textSecondary flex items-center">
                                        <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: selectedClass?.classColor }}></span>
                                        {selectedClass?.studentIds?.length || 0} Students
                                    </span>
                                    <span className="text-xs font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-full border border-primary/10">
                                        ₹{selectedClass?.defaultMonthlyFee} / Month (Base Fee)
                                    </span>
                                    <span className="text-xs font-bold text-neutral-textSecondary bg-white px-2 py-0.5 rounded-full border border-neutral-border">
                                        Due on {selectedClass?.feeDueDayOfMonth}{[1, 21].includes(selectedClass?.feeDueDayOfMonth || 0) ? 'st' : [2, 22].includes(selectedClass?.feeDueDayOfMonth || 0) ? 'nd' : [3, 23].includes(selectedClass?.feeDueDayOfMonth || 0) ? 'rd' : 'th'}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center space-x-3">
                                <button
                                    onClick={() => navigate(`analysis/${selectedClass?._id}`)}
                                    className="btn-secondary text-sm px-4 py-2 flex items-center"
                                >
                                    <BarChart2 size={16} className="mr-2" />
                                    Attendance
                                </button>
                                <button
                                    onClick={() => navigate(`fees/${selectedClass?._id}`)}
                                    className="btn-secondary text-sm px-4 py-2 flex items-center hover:bg-green-50 hover:text-green-600 hover:border-green-200"
                                >
                                    <div className="w-4 h-4 mr-2 rounded-full border-2 border-current flex items-center justify-center text-[10px] font-bold">₹</div>
                                    Fees Analysis
                                </button>
                                <button
                                    onClick={openAddStudentModal}
                                    className="btn-primary text-sm px-4 py-2"
                                >
                                    <UserPlus size={16} className="mr-2" />
                                    Add Students
                                </button>
                                <button
                                    onClick={() => setShowDetailsModal(false)}
                                    className="text-neutral-textSecondary hover:text-neutral-text p-2 hover:bg-neutral-border rounded-full transition"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-0">
                            {loadingDetails ? (
                                <div className="flex items-center justify-center h-full text-primary">Loading details...</div>
                            ) : !selectedClass?.studentIds || selectedClass.studentIds.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-neutral-textSecondary p-6 text-center">
                                    <Users size={32} className="mb-3 opacity-30" />
                                    <p>No students enrolled in this class yet.</p>
                                    <p className="text-xs mt-2">Click "Add Students" to enroll them.</p>
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-neutral-bg sticky top-0 z-10">
                                        <tr>
                                            <th className="px-6 py-3 text-xs font-semibold text-neutral-textSecondary uppercase border-b border-neutral-border">Name</th>
                                            <th className="px-6 py-3 text-xs font-semibold text-neutral-textSecondary uppercase border-b border-neutral-border">Phone</th>
                                            <th className="px-6 py-3 text-xs font-semibold text-neutral-textSecondary uppercase border-b border-neutral-border">Monthly Fee</th>
                                            <th className="px-6 py-3 text-xs font-semibold text-neutral-textSecondary uppercase border-b border-neutral-border text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-border">
                                        {selectedClass.studentIds.map((student: any) => (
                                            <tr key={student._id} className="hover:bg-neutral-hover group">
                                                <td className="px-6 py-4 font-medium text-neutral-text">{student.name}</td>
                                                <td className="px-6 py-4 text-neutral-textSecondary font-mono text-sm">{student.phoneNumber}</td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-bold text-neutral-text">₹{student.customMonthlyFee ?? selectedClass.defaultMonthlyFee}</span>
                                                        <span className="text-[10px] text-neutral-textSecondary uppercase font-medium">
                                                            {student.customMonthlyFee !== null && student.customMonthlyFee !== undefined ? 'Custom Override' : 'Class Base Fee'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => {
                                                            setSelectedStudent(student);
                                                            setFeeFormData({
                                                                customFee: student.customMonthlyFee ?? selectedClass.defaultMonthlyFee,
                                                                useClassFee: student.customMonthlyFee === null || student.customMonthlyFee === undefined
                                                            });
                                                            setShowFeeModal(true);
                                                        }}
                                                        className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-colors"
                                                        title="Edit Student Fee"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="p-4 border-t border-neutral-border bg-neutral-bg flex justify-end">
                            <button onClick={() => setShowDetailsModal(false)} className="btn-secondary">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Students Modal */}
            {showAddStudentModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[110]">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-lg h-[500px] flex flex-col overflow-hidden animate-scale-up m-4">
                        <div className="p-6 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                            <h3 className="text-lg font-bold text-neutral-text">Add Students to Class</h3>
                            <button
                                onClick={() => setShowAddStudentModal(false)}
                                className="text-neutral-textSecondary hover:text-neutral-text"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-4 border-b border-neutral-border bg-neutral-bg/50">
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-3 text-neutral-textSecondary" />
                                <input
                                    type="text"
                                    placeholder="Search students..."
                                    className="input-field pl-9"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-2">
                            {filteredStudents.length === 0 ? (
                                <p className="text-center text-neutral-textSecondary py-8">No students found.</p>
                            ) : (
                                filteredStudents.map(student => (
                                    <div
                                        key={student._id}
                                        onClick={() => toggleStudentSelection(student._id)}
                                        className={clsx(
                                            "flex items-center justify-between p-3 rounded-[8px] border cursor-pointer transition-all select-none",
                                            selectedStudentIds.includes(student._id)
                                                ? "bg-primary/5 border-primary"
                                                : "bg-white border-neutral-border hover:bg-neutral-hover"
                                        )}
                                    >
                                        <div className="flex items-center space-x-3">
                                            <div className={clsx(
                                                "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border",
                                                selectedStudentIds.includes(student._id) ? "bg-primary text-white border-primary" : "bg-neutral-bg text-neutral-textSecondary border-neutral-border"
                                            )}>
                                                {student.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="font-medium text-sm text-neutral-text">{student.name}</p>
                                                <p className="text-xs text-neutral-textSecondary font-mono">{student.phoneNumber}</p>
                                            </div>
                                        </div>
                                        <div className={clsx(
                                            "w-5 h-5 rounded border flex items-center justify-center",
                                            selectedStudentIds.includes(student._id) ? "bg-primary border-primary" : "border-neutral-border"
                                        )}>
                                            {selectedStudentIds.includes(student._id) && <CheckCircle size={14} className="text-white" />}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="p-4 border-t border-neutral-border bg-neutral-bg flex justify-between items-center">
                            <span className="text-sm text-neutral-textSecondary">{selectedStudentIds.length} students selected</span>
                            <div className="flex space-x-3">
                                <button onClick={() => setShowAddStudentModal(false)} className="btn-secondary">Cancel</button>
                                <button onClick={handleAddStudents} className="btn-primary">Save Changes</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Student Fee Override Modal */}
            {showFeeModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[120]">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-sm overflow-hidden animate-scale-up">
                        <div className="p-6 border-b border-neutral-border bg-neutral-bg">
                            <h3 className="text-lg font-bold text-neutral-text">Override Student Fee</h3>
                            <p className="text-xs text-neutral-textSecondary mt-1">Setting a custom fee for {selectedStudent?.name}</p>
                        </div>
                        <div className="p-6 space-y-6">
                            <div className="flex items-center justify-between p-4 bg-primary/5 rounded-xl border border-primary/10">
                                <label className="flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-5 h-5 rounded border-neutral-border text-primary focus:ring-primary transition-all mr-3"
                                        checked={feeFormData.useClassFee}
                                        onChange={(e) => setFeeFormData({ ...feeFormData, useClassFee: e.target.checked })}
                                    />
                                    <span className="text-sm font-semibold text-neutral-text">Use Class Default Fee</span>
                                </label>
                                <span className="text-sm font-bold text-primary">₹{selectedClass?.defaultMonthlyFee}</span>
                            </div>

                            {!feeFormData.useClassFee && (
                                <div className="space-y-2 animate-fade-in">
                                    <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Custom Monthly Fee (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        className="input-field text-lg font-bold"
                                        value={feeFormData.customFee}
                                        onChange={(e) => setFeeFormData({ ...feeFormData, customFee: parseInt(e.target.value) || 0 })}
                                        placeholder="Enter amount"
                                        autoFocus
                                    />
                                    <p className="text-[10px] text-neutral-textSecondary">This amount will override the {selectedClass?.className} base fee for this student.</p>
                                </div>
                            )}

                            <div className="flex space-x-3 pt-2">
                                <button
                                    onClick={() => setShowFeeModal(false)}
                                    className="flex-1 btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleUpdateFee}
                                    className="flex-1 btn-primary"
                                >
                                    Save Fee
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Classes;
