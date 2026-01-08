import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Plus, FileText, Clock,
    Filter, ChevronRight, Users
} from 'lucide-react';
import { clsx } from 'clsx';

const Assignments = () => {
    const [assignments, setAssignments] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
    const [submissions, setSubmissions] = useState<any[]>([]);

    const [formData, setFormData] = useState({
        classId: '',
        title: '',
        description: '',
        type: 'homework',
        difficulty: 'medium',
        dueDate: '',
        maxMarks: 100,
        latePenalty: 0,
        requiresFileUpload: false
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [assignmentsRes, classesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/assignments'),
                axios.get('http://localhost:3001/api/classes')
            ]);
            setAssignments(assignmentsRes.data);
            setClasses(classesRes.data);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await axios.post('http://localhost:3001/api/assignments', formData);
            setAssignments([res.data, ...assignments]);
            setShowCreateModal(false);
            setFormData({
                classId: '', title: '', description: '', type: 'homework',
                difficulty: 'medium', dueDate: '', maxMarks: 100, latePenalty: 0,
                requiresFileUpload: false
            });
        } catch (error) {
            console.error('Error creating assignment:', error);
        }
    };

    const fetchSubmissions = async (id: string) => {
        try {
            const res = await axios.get(`http://localhost:3001/api/assignments/${id}/submissions`);
            setSubmissions(res.data);
        } catch (error) {
            console.error('Error fetching submissions:', error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Assignments</h1>
                    <p className="text-neutral-textSecondary text-sm">Manage homework, projects and track student submissions.</p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary flex items-center space-x-2 px-6 py-2.5"
                >
                    <Plus size={20} />
                    <span>Create Assignment</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {assignments.map(item => (
                    <div
                        key={item._id}
                        className="bg-white rounded-xl border border-neutral-border p-5 hover:border-primary transition-all cursor-pointer shadow-sm group relative"
                        onClick={() => {
                            setSelectedAssignment(item);
                            fetchSubmissions(item._id);
                        }}
                    >
                        <div className="flex justify-between items-start mb-4">
                            <span className={clsx(
                                "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                item.type === 'homework' ? "bg-blue-50 text-blue-600" :
                                    item.type === 'project' ? "bg-purple-50 text-purple-600" :
                                        "bg-amber-50 text-amber-600"
                            )}>
                                {item.type}
                            </span>
                            <div className="flex items-center space-x-1 text-neutral-textSecondary">
                                <Clock size={14} />
                                <span className="text-xs">{new Date(item.dueDate).toLocaleDateString()}</span>
                            </div>
                        </div>

                        <h3 className="font-bold text-neutral-text mb-2 group-hover:text-primary transition-colors">{item.title}</h3>
                        <p className="text-neutral-textSecondary text-sm line-clamp-2 mb-4">
                            {item.description}
                        </p>

                        <div className="flex items-center justify-between pt-4 border-t border-neutral-border">
                            <div className="flex items-center space-x-3">
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-neutral-textSecondary uppercase">Points</span>
                                    <span className="text-sm font-bold text-neutral-text">{item.maxMarks}</span>
                                </div>
                                <div className="h-6 w-[1px] bg-neutral-border" />
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-neutral-textSecondary uppercase">Class</span>
                                    <span className="text-sm font-bold text-neutral-text">
                                        {classes.find(c => c._id === item.classId)?.className || 'All'}
                                    </span>
                                </div>
                            </div>
                            <ChevronRight size={18} className="text-neutral-border group-hover:text-primary transition-all" />
                        </div>
                    </div>
                ))}

                {assignments.length === 0 && !loading && (
                    <div className="md:col-span-3 py-16 text-center bg-white rounded-xl border border-dashed border-neutral-border">
                        <FileText className="mx-auto text-neutral-border mb-4" size={48} />
                        <h3 className="text-lg font-bold text-neutral-text">No assignments yet</h3>
                        <p className="text-neutral-textSecondary mb-6">Create your first assignment to start engaging students.</p>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="btn-primary-outline mx-auto"
                        >
                            Get Started
                        </button>
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-neutral-text/40 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl relative z-10 overflow-hidden">
                        <div className="bg-primary p-6 text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold">New Assignment</h3>
                                <p className="text-white/80 text-xs">Configure task details and due date.</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="hover:rotate-90 transition-all p-1">
                                <Plus className="rotate-45" size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleCreate} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Select Class</label>
                                <select
                                    required
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    value={formData.classId}
                                    onChange={e => setFormData({ ...formData, classId: e.target.value })}
                                >
                                    <option value="">Choose Class</option>
                                    {classes.map(c => (
                                        <option key={c._id} value={c._id}>{c.className}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Assignment Title</label>
                                <input
                                    required
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder="e.g. Physics Homework - Chapter 1"
                                    value={formData.title}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Description</label>
                                <textarea
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all h-24"
                                    placeholder="Add instructions..."
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Type</label>
                                    <select
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.type}
                                        onChange={e => setFormData({ ...formData, type: e.target.value })}
                                    >
                                        <option value="homework">Homework</option>
                                        <option value="project">Project</option>
                                        <option value="worksheet">Worksheet</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Due Date</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.dueDate}
                                        onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Max Marks</label>
                                    <input
                                        type="number"
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.maxMarks}
                                        onChange={e => setFormData({ ...formData, maxMarks: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Difficulty</label>
                                    <select
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.difficulty}
                                        onChange={e => setFormData({ ...formData, difficulty: e.target.value })}
                                    >
                                        <option value="easy">Easy</option>
                                        <option value="medium">Medium</option>
                                        <option value="hard">Hard</option>
                                    </select>
                                </div>
                            </div>

                            {/* File Upload Requirement Toggle */}
                            <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl">
                                <label className="flex items-center justify-between cursor-pointer">
                                    <div>
                                        <span className="text-sm font-bold text-neutral-text block">Require File Upload</span>
                                        <span className="text-xs text-neutral-textSecondary">Students must upload a file to submit</span>
                                    </div>
                                    <div className="relative">
                                        <input
                                            type="checkbox"
                                            className="sr-only peer"
                                            checked={formData.requiresFileUpload}
                                            onChange={e => setFormData({ ...formData, requiresFileUpload: e.target.checked })}
                                        />
                                        <div className="w-11 h-6 bg-neutral-border rounded-full peer peer-checked:bg-primary transition-colors"></div>
                                        <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform"></div>
                                    </div>
                                </label>
                            </div>



                            <button type="submit" className="w-full btn-primary py-4 rounded-xl mt-4 shadow-lg shadow-primary/20">
                                Launch Assignment
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Details Modal */}
            {selectedAssignment && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-neutral-text/40 backdrop-blur-sm" onClick={() => setSelectedAssignment(null)} />
                    <div className="bg-white rounded-2xl w-full max-w-4xl h-[90vh] shadow-2xl relative z-10 overflow-hidden flex flex-col">
                        <div className="bg-neutral-bg p-6 border-b border-neutral-border flex justify-between items-center">
                            <div className="flex items-center space-x-4">
                                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                                    <FileText size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-neutral-text">{selectedAssignment.title}</h3>
                                    <p className="text-neutral-textSecondary text-xs">
                                        Due {new Date(selectedAssignment.dueDate).toLocaleDateString()} • {selectedAssignment.maxMarks} Points
                                    </p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedAssignment(null)} className="p-2 hover:bg-neutral-border rounded-full transition-colors">
                                <Plus className="rotate-45" size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                            {/* Left: Info */}
                            <div className="w-full md:w-1/3 bg-neutral-bg/50 p-6 border-r border-neutral-border space-y-6">
                                <div>
                                    <label className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest block mb-2">Instructions</label>
                                    <p className="text-sm text-neutral-text leading-relaxed whitespace-pre-wrap">
                                        {selectedAssignment.description}
                                    </p>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-neutral-border">
                                        <span className="text-xs font-medium text-neutral-textSecondary">Total Submissions</span>
                                        <span className="font-bold text-primary">{submissions.length}</span>
                                    </div>
                                    <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-neutral-border">
                                        <span className="text-xs font-medium text-neutral-textSecondary">Graded</span>
                                        <span className="font-bold text-success">{submissions.filter(s => s.status === 'graded').length}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Submissions */}
                            <div className="flex-1 p-6 overflow-y-auto">
                                <div className="flex justify-between items-center mb-6">
                                    <h4 className="font-bold text-neutral-text">Student Submissions</h4>
                                    <div className="flex items-center space-x-2">
                                        <Filter size={14} className="text-neutral-textSecondary" />
                                        <span className="text-xs font-medium text-neutral-textSecondary">Sort by Status</span>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {submissions.map(sub => (
                                        <div key={sub._id} className="p-4 bg-white rounded-xl border border-neutral-border flex items-center justify-between group hover:border-primary transition-all">
                                            <div className="flex items-center space-x-3">
                                                <div className="w-10 h-10 bg-neutral-bg rounded-full flex items-center justify-center font-bold text-neutral-text">
                                                    {sub.studentId.name[0]}
                                                </div>
                                                <div>
                                                    <h5 className="text-sm font-bold text-neutral-text">{sub.studentId.name}</h5>
                                                    <span className="text-[10px] text-neutral-textSecondary">{new Date(sub.submittedAt).toLocaleString()}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center space-x-4">
                                                <span className={clsx(
                                                    "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                                    sub.status === 'submitted' ? "bg-blue-50 text-blue-600" :
                                                        sub.status === 'late' ? "bg-red-50 text-red-600" :
                                                            "bg-green-50 text-green-600"
                                                )}>
                                                    {sub.status}
                                                </span>
                                                <button className="p-2 text-neutral-textSecondary hover:text-primary transition-colors">
                                                    <ChevronRight size={20} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {submissions.length === 0 && (
                                        <div className="py-20 text-center">
                                            <Users size={32} className="mx-auto text-neutral-border mb-3" />
                                            <p className="text-sm text-neutral-textSecondary">No submissions received yet.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Assignments;
