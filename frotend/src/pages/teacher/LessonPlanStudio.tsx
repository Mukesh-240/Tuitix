import { useState, useCallback } from 'react';
import axios from 'axios';
import {
    ReactFlow,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    addEdge,
    Handle,
    Position,
    MarkerType
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
    BookMarked, Sparkles, ChevronRight, ChevronDown,
    ClipboardList, Check, Edit3, Save,
    X, Plus, Loader2, BookOpen, Target, AlertCircle, Calendar
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../../context/AuthContext';

// ============================================================================
// TYPES
// ============================================================================
interface Activity {
    type: string;
    description: string;
    duration: string;
}

interface Resource {
    type: string;
    title: string;
    description: string;
    searchQuery: string;
}

interface ClassSession {
    classNumber: number;
    title: string;
    duration: string;
    objectives: string[];
    topics: string[];
    activities: Activity[];
    resources: Resource[];
    homework: string;
    teacherNotes: string;
}

interface Assessment {
    title: string;
    type: string;
    afterClass: number;
    topics: string[];
    description: string;
    suggestedQuestions: string[];
}

interface LessonPlan {
    _id: string;
    topic: string;
    subject: string;
    ageRange: string;
    overview: string;
    learningOutcomes: string[];
    classes: ClassSession[];
    assessments: Assessment[];
    parameters: {
        numberOfClasses: number;
        depth: number;
        pace: number;
        assessmentFrequency: number;
    };
    status: string;
}

interface FormData {
    topic: string;
    subject: string;
    ageRange: string;
    customInstructions: string;
    numberOfClasses: number;
    depth: number;
    pace: number;
    assessmentFrequency: number;
    resourceTypes: string[];
    subtopics: string[];
    constraints: string;
}

// ============================================================================
// EDITABLE NODE COMPONENTS
// ============================================================================
const EditableTopicNode = ({ data }: { data: any }) => {
    const [editing, setEditing] = useState(false);
    const [label, setLabel] = useState(data.label);

    const handleSave = () => {
        data.onUpdate?.({ label });
        setEditing(false);
    };

    return (
        <div className="bg-gradient-to-br from-primary to-primary-dark text-white px-6 py-4 rounded-2xl shadow-lg min-w-[200px] text-center">
            <Handle type="source" position={Position.Bottom} className="!bg-white" />
            <BookMarked size={24} className="mx-auto mb-2" />
            {editing ? (
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        className="bg-white/20 text-white placeholder-white/50 px-2 py-1 rounded text-sm w-full"
                        autoFocus
                    />
                    <button onClick={handleSave} className="p-1 hover:bg-white/20 rounded">
                        <Save size={14} />
                    </button>
                </div>
            ) : (
                <div className="flex items-center justify-center gap-2">
                    <h3 className="font-bold text-lg">{label}</h3>
                    <button onClick={() => setEditing(true)} className="p-1 hover:bg-white/20 rounded opacity-70 hover:opacity-100">
                        <Edit3 size={14} />
                    </button>
                </div>
            )}
            <p className="text-sm opacity-80">{data.classes} Sessions</p>
        </div>
    );
};

const EditableClassNode = ({ data }: { data: any }) => {
    const [expanded, setExpanded] = useState(false);
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(data.title);
    const [objectives, setObjectives] = useState<string[]>(data.objectives || []);

    const handleSave = () => {
        data.onUpdate?.({ title, objectives });
        setEditing(false);
    };

    const updateObjective = (index: number, value: string) => {
        const newObjectives = [...objectives];
        newObjectives[index] = value;
        setObjectives(newObjectives);
    };

    return (
        <div
            className={clsx(
                "bg-white border-2 rounded-xl shadow-md transition-all",
                data.isAssessmentAfter ? "border-warning" : "border-neutral-border",
                expanded ? "min-w-[350px]" : "min-w-[200px]"
            )}
        >
            <Handle type="target" position={Position.Top} className="!bg-primary" />
            <Handle type="source" position={Position.Bottom} className="!bg-primary" />

            <div className="p-4">
                <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                        {data.classNumber}
                    </div>
                    <div className="flex-1">
                        {editing ? (
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full px-2 py-1 border border-primary rounded text-sm"
                                onClick={(e) => e.stopPropagation()}
                            />
                        ) : (
                            <h4 className="font-semibold text-neutral-text text-sm">{title}</h4>
                        )}
                        <p className="text-xs text-neutral-textSecondary">{data.duration}</p>
                    </div>
                    <div className="flex items-center gap-1">
                        {editing ? (
                            <button onClick={handleSave} className="p-1 text-success hover:bg-success/10 rounded">
                                <Save size={14} />
                            </button>
                        ) : (
                            <button
                                onClick={(e) => { e.stopPropagation(); setEditing(true); setExpanded(true); }}
                                className="p-1 text-primary hover:bg-primary/10 rounded"
                            >
                                <Edit3 size={14} />
                            </button>
                        )}
                        <button onClick={() => setExpanded(!expanded)} className="p-1 hover:bg-neutral-hover rounded">
                            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                    </div>
                </div>

                {expanded && (
                    <div className="mt-3 pt-3 border-t border-neutral-border text-xs space-y-3" onClick={(e) => e.stopPropagation()}>
                        <div>
                            <p className="font-medium text-neutral-text mb-2">Objectives:</p>
                            {editing ? (
                                <div className="space-y-2">
                                    {objectives.map((obj: string, i: number) => (
                                        <input
                                            key={i}
                                            type="text"
                                            value={obj}
                                            onChange={(e) => updateObjective(i, e.target.value)}
                                            className="w-full px-2 py-1 border border-neutral-border rounded text-xs"
                                        />
                                    ))}
                                </div>
                            ) : (
                                <ul className="text-neutral-textSecondary space-y-1">
                                    {objectives.slice(0, 3).map((obj: string, i: number) => (
                                        <li key={i} className="flex items-start gap-1">
                                            <Target size={10} className="mt-0.5 text-success flex-shrink-0" />
                                            <span>{obj}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div>
                            <p className="font-medium text-neutral-text mb-1">Activities:</p>
                            <div className="flex flex-wrap gap-1">
                                {data.activities?.map((act: Activity, i: number) => (
                                    <span key={i} className="px-2 py-0.5 bg-primary/10 text-primary rounded text-[10px]">
                                        {act.type} ({act.duration})
                                    </span>
                                ))}
                            </div>
                        </div>
                        {data.homework && (
                            <div>
                                <p className="font-medium text-neutral-text mb-1">Homework:</p>
                                <p className="text-neutral-textSecondary">{data.homework}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const EditableAssessmentNode = ({ data }: { data: any }) => {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(data.title);

    const handleSave = () => {
        data.onUpdate?.({ title });
        setEditing(false);
    };

    return (
        <div className="bg-gradient-to-br from-warning to-orange-500 text-white px-4 py-3 rounded-xl shadow-md min-w-[180px]">
            <Handle type="target" position={Position.Top} className="!bg-white" />
            <Handle type="source" position={Position.Bottom} className="!bg-white" />
            <div className="flex items-center gap-2">
                <ClipboardList size={18} />
                <div className="flex-1">
                    {editing ? (
                        <div className="flex items-center gap-1">
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="bg-white/20 text-white px-2 py-0.5 rounded text-sm w-full"
                            />
                            <button onClick={handleSave} className="p-1 hover:bg-white/20 rounded">
                                <Save size={12} />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1">
                            <h4 className="font-semibold text-sm">{title}</h4>
                            <button onClick={() => setEditing(true)} className="p-0.5 hover:bg-white/20 rounded opacity-70 hover:opacity-100">
                                <Edit3 size={12} />
                            </button>
                        </div>
                    )}
                    <p className="text-xs opacity-80">{data.type}</p>
                </div>
            </div>
        </div>
    );
};

const nodeTypes = {
    topic: EditableTopicNode,
    class: EditableClassNode,
    assessment: EditableAssessmentNode
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================
const LessonPlanStudio = () => {
    const { user } = useAuth();
    const [step, setStep] = useState<'form' | 'loading' | 'mindmap' | 'confirm'>('form');
    const [lessonPlan, setLessonPlan] = useState<LessonPlan | null>(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    // Form state
    const [formData, setFormData] = useState<FormData>({
        topic: '',
        subject: 'Mathematics',
        ageRange: '13-15 years',
        customInstructions: '',
        numberOfClasses: 5,
        depth: 3,
        pace: 3,
        assessmentFrequency: 3,
        resourceTypes: ['Videos', 'Worksheets'],
        subtopics: [],
        constraints: ''
    });

    // Subtopic input
    const [subtopicInput, setSubtopicInput] = useState('');

    // Confirm modal state
    const [confirmData, setConfirmData] = useState({
        saveToPlans: true,
        addToCalendar: true,
        startDate: new Date().toISOString().split('T')[0],
        daysOfWeek: [1, 3, 5] as number[], // Mon, Wed, Fri
        defaultTime: '09:00'
    });

    // ReactFlow state
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);

    const onConnect = useCallback((params: any) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

    // ========================================================================
    // FORM HANDLERS
    // ========================================================================
    const updateForm = (field: keyof FormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const toggleResourceType = (type: string) => {
        setFormData(prev => ({
            ...prev,
            resourceTypes: prev.resourceTypes.includes(type)
                ? prev.resourceTypes.filter(t => t !== type)
                : [...prev.resourceTypes, type]
        }));
    };

    const addSubtopic = () => {
        if (subtopicInput.trim()) {
            setFormData(prev => ({
                ...prev,
                subtopics: [...prev.subtopics, subtopicInput.trim()]
            }));
            setSubtopicInput('');
        }
    };

    const removeSubtopic = (index: number) => {
        setFormData(prev => ({
            ...prev,
            subtopics: prev.subtopics.filter((_, i) => i !== index)
        }));
    };

    // ========================================================================
    // NODE UPDATE HANDLER
    // ========================================================================
    const handleNodeUpdate = (nodeId: string, updates: any) => {
        setNodes(nds => nds.map(node => {
            if (node.id === nodeId) {
                return { ...node, data: { ...node.data, ...updates } };
            }
            return node;
        }));

        // Also update lesson plan state
        if (lessonPlan) {
            if (nodeId === 'topic') {
                setLessonPlan({ ...lessonPlan, topic: updates.label });
            } else if (nodeId.startsWith('class-')) {
                const classNum = parseInt(nodeId.split('-')[1]);
                const updatedClasses = lessonPlan.classes.map(cls => {
                    if (cls.classNumber === classNum) {
                        return { ...cls, ...updates };
                    }
                    return cls;
                });
                setLessonPlan({ ...lessonPlan, classes: updatedClasses });
            } else if (nodeId.startsWith('assessment-')) {
                const assessmentIdx = parseInt(nodeId.split('-')[1]);
                const updatedAssessments = lessonPlan.assessments.map((a, i) => {
                    if (i === assessmentIdx) {
                        return { ...a, ...updates };
                    }
                    return a;
                });
                setLessonPlan({ ...lessonPlan, assessments: updatedAssessments });
            }
        }
    };

    // ========================================================================
    // API CALLS
    // ========================================================================
    const generatePlan = async () => {
        if (!formData.topic.trim()) {
            setError('Please enter a topic');
            return;
        }

        setError('');
        setStep('loading');

        try {
            const res = await axios.post(
                'http://localhost:3001/api/lesson-plans/generate',
                { ...formData, grade: formData.ageRange }, // Map ageRange to grade for backend
                { headers: { Authorization: `Bearer ${user?.token}` } }
            );

            const plan = { ...res.data.lessonPlan, ageRange: formData.ageRange };
            setLessonPlan(plan);
            generateMindmapNodes(plan);
            setStep('mindmap');
        } catch (err: any) {
            console.error('Generation error:', err);
            setError(err.response?.data?.message || 'Failed to generate lesson plan');
            setStep('form');
        }
    };

    const confirmPlan = async () => {
        if (!lessonPlan) return;

        setSaving(true);
        try {
            const response = await axios.post(
                `http://localhost:3001/api/lesson-plans/${lessonPlan._id}/confirm`,
                {
                    classes: lessonPlan.classes,
                    assessments: lessonPlan.assessments,
                    scheduleConfig: confirmData.addToCalendar ? {
                        startDate: confirmData.startDate,
                        daysOfWeek: confirmData.daysOfWeek,
                        defaultTime: confirmData.defaultTime
                    } : null
                },
                { headers: { Authorization: `Bearer ${user?.token}` } }
            );

            const scheduledCount = response.data.scheduledClasses || 0;
            const assessmentCount = lessonPlan.assessments.length;

            alert(
                `✅ Lesson Plan Saved!\n\n` +
                `${scheduledCount} class sessions scheduled\n` +
                `${assessmentCount} assessments planned\n\n` +
                (confirmData.addToCalendar ? `Starting from ${confirmData.startDate}` : 'Calendar sync skipped')
            );

            // Reset
            setStep('form');
            setLessonPlan(null);
            setFormData({
                topic: '',
                subject: 'Mathematics',
                ageRange: '13-15 years',
                customInstructions: '',
                numberOfClasses: 5,
                depth: 3,
                pace: 3,
                assessmentFrequency: 3,
                resourceTypes: ['Videos', 'Worksheets'],
                subtopics: [],
                constraints: ''
            });
        } catch (err) {
            console.error('Confirm error:', err);
            alert('Failed to save plan. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    // ========================================================================
    // MINDMAP GENERATION
    // ========================================================================
    const generateMindmapNodes = (plan: LessonPlan) => {
        const newNodes: any[] = [];
        const newEdges: any[] = [];

        // Central topic node
        newNodes.push({
            id: 'topic',
            type: 'topic',
            position: { x: 350, y: 0 },
            data: {
                label: plan.topic,
                classes: plan.classes.length,
                onUpdate: (updates: any) => handleNodeUpdate('topic', updates)
            }
        });

        // Class nodes - arrange in a tree
        const classesPerRow = 3;
        plan.classes.forEach((cls, index) => {
            const row = Math.floor(index / classesPerRow);
            const col = index % classesPerRow;
            const totalInRow = Math.min(classesPerRow, plan.classes.length - row * classesPerRow);
            const xOffset = (col - (totalInRow - 1) / 2) * 250;
            const yOffset = 150 + row * 280;

            newNodes.push({
                id: `class-${cls.classNumber}`,
                type: 'class',
                position: { x: 350 + xOffset, y: yOffset },
                data: {
                    classNumber: cls.classNumber,
                    title: cls.title,
                    duration: cls.duration,
                    objectives: cls.objectives,
                    activities: cls.activities,
                    homework: cls.homework,
                    isAssessmentAfter: plan.assessments.some(a => a.afterClass === cls.classNumber),
                    onUpdate: (updates: any) => handleNodeUpdate(`class-${cls.classNumber}`, updates)
                }
            });

            // Edge from topic to class
            newEdges.push({
                id: `e-topic-class-${cls.classNumber}`,
                source: row === 0 ? 'topic' : `class-${(row - 1) * classesPerRow + col + 1}`,
                target: `class-${cls.classNumber}`,
                type: 'smoothstep',
                markerEnd: { type: MarkerType.ArrowClosed },
                style: { strokeWidth: 2 }
            });
        });

        // Assessment nodes
        plan.assessments.forEach((assessment, index) => {
            const afterClass = assessment.afterClass;
            const row = Math.floor((afterClass - 1) / classesPerRow);
            const col = (afterClass - 1) % classesPerRow;
            const totalInRow = Math.min(classesPerRow, plan.classes.length - row * classesPerRow);
            const xOffset = (col - (totalInRow - 1) / 2) * 250;

            newNodes.push({
                id: `assessment-${index}`,
                type: 'assessment',
                position: { x: 350 + xOffset + 220, y: 150 + row * 280 + 30 },
                data: {
                    title: assessment.title,
                    type: assessment.type,
                    onUpdate: (updates: any) => handleNodeUpdate(`assessment-${index}`, updates)
                }
            });

            newEdges.push({
                id: `e-class-assessment-${index}`,
                source: `class-${afterClass}`,
                target: `assessment-${index}`,
                type: 'smoothstep',
                style: { stroke: '#F59E0B', strokeWidth: 2, strokeDasharray: '5,5' }
            });
        });

        setNodes(newNodes);
        setEdges(newEdges);
    };

    // ========================================================================
    // RENDER: FORM STEP
    // ========================================================================
    const renderForm = () => (
        <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-4">
                    <BookMarked size={20} />
                    <span className="font-medium">Lesson Plan Studio</span>
                </div>
                <h1 className="text-3xl font-bold text-neutral-text mb-2">Create Your Lesson Plan</h1>
                <p className="text-neutral-textSecondary">Let AI design a comprehensive, customized lesson plan</p>
            </div>

            {error && (
                <div className="mb-6 p-4 bg-danger/10 border border-danger/30 rounded-xl flex items-center gap-3 text-danger">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-lg border border-neutral-border overflow-hidden">
                {/* Section A: Basic Info */}
                <div className="p-6 border-b border-neutral-border">
                    <h2 className="text-lg font-semibold text-neutral-text mb-4 flex items-center gap-2">
                        <BookOpen size={20} className="text-primary" />
                        Basic Information
                    </h2>
                    <div className="grid md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Topic Name *</label>
                            <input
                                type="text"
                                value={formData.topic}
                                onChange={(e) => updateForm('topic', e.target.value)}
                                placeholder="e.g., Quadratic Equations, Photosynthesis, World War II"
                                className="w-full px-4 py-3 rounded-xl border border-neutral-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Subject</label>
                            <select
                                value={formData.subject}
                                onChange={(e) => updateForm('subject', e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-neutral-border focus:border-primary outline-none"
                            >
                                {['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'History', 'Geography', 'Computer Science', 'Economics', 'Other'].map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Age Range</label>
                            <select
                                value={formData.ageRange}
                                onChange={(e) => updateForm('ageRange', e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-neutral-border focus:border-primary outline-none"
                            >
                                <option value="6-8 years">6-8 years (Primary)</option>
                                <option value="9-11 years">9-11 years (Upper Primary)</option>
                                <option value="12-14 years">12-14 years (Middle School)</option>
                                <option value="15-17 years">15-17 years (High School)</option>
                                <option value="18+ years">18+ years (College/Adult)</option>
                            </select>
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Custom Instructions (Optional)</label>
                            <textarea
                                value={formData.customInstructions}
                                onChange={(e) => updateForm('customInstructions', e.target.value)}
                                placeholder="Any specific requirements, focus areas, or teaching style preferences..."
                                rows={3}
                                className="w-full px-4 py-3 rounded-xl border border-neutral-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Section B: Planning Parameters */}
                <div className="p-6 border-b border-neutral-border bg-neutral-bg/50">
                    <h2 className="text-lg font-semibold text-neutral-text mb-4 flex items-center gap-2">
                        <Target size={20} className="text-primary" />
                        Planning Parameters
                    </h2>
                    <div className="grid md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">
                                Number of Sessions: <span className="text-primary font-bold">{formData.numberOfClasses}</span>
                            </label>
                            <input
                                type="range"
                                min={1}
                                max={20}
                                value={formData.numberOfClasses}
                                onChange={(e) => updateForm('numberOfClasses', parseInt(e.target.value))}
                                className="w-full accent-primary"
                            />
                            <div className="flex justify-between text-xs text-neutral-textSecondary mt-1">
                                <span>1</span><span>20</span>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">
                                Depth/Complexity: <span className="text-primary font-bold">{['', 'Basic', 'Elementary', 'Intermediate', 'Advanced', 'Expert'][formData.depth]}</span>
                            </label>
                            <input
                                type="range"
                                min={1}
                                max={5}
                                value={formData.depth}
                                onChange={(e) => updateForm('depth', parseInt(e.target.value))}
                                className="w-full accent-primary"
                            />
                            <div className="flex justify-between text-xs text-neutral-textSecondary mt-1">
                                <span>Basic</span><span>Expert</span>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">
                                Pace: <span className="text-primary font-bold">{['', 'Very Slow', 'Slow', 'Moderate', 'Fast', 'Very Fast'][formData.pace]}</span>
                            </label>
                            <input
                                type="range"
                                min={1}
                                max={5}
                                value={formData.pace}
                                onChange={(e) => updateForm('pace', parseInt(e.target.value))}
                                className="w-full accent-primary"
                            />
                            <div className="flex justify-between text-xs text-neutral-textSecondary mt-1">
                                <span>Slow + Scaffolding</span><span>Fast</span>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-textSecondary mb-2">
                                Assessment Frequency: <span className="text-primary font-bold">{['', 'Minimal', 'Low', 'Moderate', 'High', 'Every Session'][formData.assessmentFrequency]}</span>
                            </label>
                            <input
                                type="range"
                                min={1}
                                max={5}
                                value={formData.assessmentFrequency}
                                onChange={(e) => updateForm('assessmentFrequency', parseInt(e.target.value))}
                                className="w-full accent-primary"
                            />
                            <div className="flex justify-between text-xs text-neutral-textSecondary mt-1">
                                <span>Minimal</span><span>Every Session</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Section C: Additional Inputs */}
                <div className="p-6">
                    <h2 className="text-lg font-semibold text-neutral-text mb-4 flex items-center gap-2">
                        <Plus size={20} className="text-primary" />
                        Additional Options
                    </h2>

                    {/* Resource Types */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-neutral-textSecondary mb-3">Resource Types</label>
                        <div className="flex flex-wrap gap-2">
                            {['Videos', 'Simulations', 'Worksheets', 'Readings', 'Interactive', 'Labs', 'Projects'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => toggleResourceType(type)}
                                    className={clsx(
                                        "px-4 py-2 rounded-lg border font-medium text-sm transition-all",
                                        formData.resourceTypes.includes(type)
                                            ? "bg-primary text-white border-primary"
                                            : "bg-white text-neutral-text border-neutral-border hover:border-primary"
                                    )}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Subtopics */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Subtopics to Cover (Optional)</label>
                        <div className="flex gap-2 mb-2">
                            <input
                                type="text"
                                value={subtopicInput}
                                onChange={(e) => setSubtopicInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addSubtopic()}
                                placeholder="Add a subtopic and press Enter"
                                className="flex-1 px-4 py-2 rounded-lg border border-neutral-border focus:border-primary outline-none"
                            />
                            <button onClick={addSubtopic} className="px-4 py-2 bg-primary text-white rounded-lg">
                                <Plus size={20} />
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {formData.subtopics.map((st, i) => (
                                <span key={i} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm flex items-center gap-2">
                                    {st}
                                    <button onClick={() => removeSubtopic(i)} className="hover:text-danger">
                                        <X size={14} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    </div>

                    {/* Constraints */}
                    <div>
                        <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Constraints (Optional)</label>
                        <textarea
                            value={formData.constraints}
                            onChange={(e) => updateForm('constraints', e.target.value)}
                            placeholder="Any limitations, e.g., 'No labs available', 'Students have weak math background'..."
                            rows={2}
                            className="w-full px-4 py-3 rounded-xl border border-neutral-border focus:border-primary outline-none resize-none"
                        />
                    </div>
                </div>

                {/* Submit Button */}
                <div className="p-6 bg-neutral-bg border-t border-neutral-border">
                    <button
                        onClick={generatePlan}
                        disabled={!formData.topic.trim()}
                        className={clsx(
                            "w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-3 transition-all",
                            formData.topic.trim()
                                ? "bg-gradient-to-r from-primary to-primary-dark text-white hover:shadow-lg hover:scale-[1.01]"
                                : "bg-neutral-300 text-neutral-textSecondary cursor-not-allowed"
                        )}
                    >
                        <Sparkles size={24} />
                        Generate Lesson Plan with AI
                    </button>
                </div>
            </div>
        </div>
    );

    // ========================================================================
    // RENDER: LOADING STEP
    // ========================================================================
    const renderLoading = () => (
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="relative mb-8">
                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary/20 to-purple-500/20 flex items-center justify-center">
                    <Loader2 size={48} className="text-primary animate-spin" />
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                    <Sparkles size={24} className="text-warning animate-pulse" />
                </div>
            </div>
            <h2 className="text-2xl font-bold text-neutral-text mb-2">Dr. AI is creating your lesson plan...</h2>
            <p className="text-neutral-textSecondary max-w-md text-center">
                Analyzing curriculum standards, designing engaging activities, and preparing resources for {formData.numberOfClasses} sessions on "{formData.topic}"
            </p>
            <div className="mt-8 flex gap-2">
                {[0, 1, 2].map(i => (
                    <div
                        key={i}
                        className="w-3 h-3 rounded-full bg-primary animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                    />
                ))}
            </div>
        </div>
    );

    // ========================================================================
    // RENDER: MINDMAP STEP
    // ========================================================================
    const renderMindmap = () => (
        <div className="h-[calc(100vh-180px)]">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">{lessonPlan?.topic}</h1>
                    <p className="text-neutral-textSecondary">{lessonPlan?.subject} • {lessonPlan?.ageRange} • {lessonPlan?.classes.length} Sessions</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setStep('form')}
                        className="px-4 py-2 border border-neutral-border rounded-lg text-neutral-text hover:bg-neutral-hover"
                    >
                        ← Back to Form
                    </button>
                    <button
                        onClick={() => setStep('confirm')}
                        className="px-6 py-2 bg-success text-white rounded-lg font-medium flex items-center gap-2 hover:bg-green-600"
                    >
                        <Check size={20} />
                        Confirm & Schedule
                    </button>
                </div>
            </div>

            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3 text-blue-700 text-sm">
                <Edit3 size={18} />
                <span><strong>Tip:</strong> Click the edit icon on any node to modify titles and objectives. Your changes will be saved when you confirm.</span>
            </div>

            {lessonPlan?.overview && (
                <div className="mb-4 p-4 bg-primary/5 border border-primary/20 rounded-xl">
                    <p className="text-neutral-text">{lessonPlan.overview}</p>
                </div>
            )}

            <div className="bg-white rounded-xl border border-neutral-border h-[calc(100%-180px)]">
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    nodeTypes={nodeTypes}
                    fitView
                    attributionPosition="bottom-left"
                >
                    <Controls />
                    <Background color="#E2E8F0" gap={20} />
                </ReactFlow>
            </div>
        </div>
    );

    // ========================================================================
    // RENDER: CONFIRM STEP
    // ========================================================================
    const renderConfirm = () => (
        <div className="max-w-lg mx-auto">
            <div className="bg-white rounded-2xl shadow-lg border border-neutral-border overflow-hidden">
                <div className="p-6 bg-gradient-to-r from-success to-emerald-600 text-white">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <Calendar size={24} />
                        Confirm & Schedule
                    </h2>
                    <p className="opacity-90 mt-1">{lessonPlan?.topic} • {lessonPlan?.classes.length} Sessions • {lessonPlan?.assessments.length} Assessments</p>
                </div>

                <div className="p-6 space-y-4">
                    <label className="flex items-center gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={confirmData.saveToPlans}
                            onChange={(e) => setConfirmData(prev => ({ ...prev, saveToPlans: e.target.checked }))}
                            className="w-5 h-5 accent-primary"
                        />
                        <span className="text-neutral-text">Save to My Lesson Plans</span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={confirmData.addToCalendar}
                            onChange={(e) => setConfirmData(prev => ({ ...prev, addToCalendar: e.target.checked }))}
                            className="w-5 h-5 accent-primary"
                        />
                        <span className="text-neutral-text">Add Sessions & Quizzes to Calendar</span>
                    </label>

                    {confirmData.addToCalendar && (
                        <div className="pl-8 space-y-4 pt-2 border-l-2 border-primary/30">
                            <div>
                                <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Start Date</label>
                                <input
                                    type="date"
                                    value={confirmData.startDate}
                                    onChange={(e) => setConfirmData(prev => ({ ...prev, startDate: e.target.value }))}
                                    className="w-full px-4 py-2 rounded-lg border border-neutral-border"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Days of Week</label>
                                <div className="flex flex-wrap gap-2">
                                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => (
                                        <button
                                            key={day}
                                            onClick={() => {
                                                setConfirmData(prev => ({
                                                    ...prev,
                                                    daysOfWeek: prev.daysOfWeek.includes(i)
                                                        ? prev.daysOfWeek.filter(d => d !== i)
                                                        : [...prev.daysOfWeek, i]
                                                }));
                                            }}
                                            className={clsx(
                                                "px-3 py-1 rounded-lg text-sm font-medium transition-all",
                                                confirmData.daysOfWeek.includes(i)
                                                    ? "bg-primary text-white"
                                                    : "bg-neutral-hover text-neutral-text"
                                            )}
                                        >
                                            {day}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-neutral-textSecondary mb-2">Default Time</label>
                                <input
                                    type="time"
                                    value={confirmData.defaultTime}
                                    onChange={(e) => setConfirmData(prev => ({ ...prev, defaultTime: e.target.value }))}
                                    className="w-full px-4 py-2 rounded-lg border border-neutral-border"
                                />
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-6 bg-neutral-bg border-t border-neutral-border flex gap-3">
                    <button
                        onClick={() => setStep('mindmap')}
                        className="flex-1 py-3 border border-neutral-border rounded-xl text-neutral-text hover:bg-neutral-hover"
                    >
                        Back
                    </button>
                    <button
                        onClick={confirmPlan}
                        disabled={saving}
                        className="flex-1 py-3 bg-success text-white rounded-xl font-bold hover:bg-green-600 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {saving ? (
                            <><Loader2 size={20} className="animate-spin" /> Saving...</>
                        ) : (
                            <><Check size={20} /> Confirm & Save</>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );

    // ========================================================================
    // MAIN RENDER
    // ========================================================================
    return (
        <div className="min-h-screen bg-neutral-bg p-6">
            {step === 'form' && renderForm()}
            {step === 'loading' && renderLoading()}
            {step === 'mindmap' && renderMindmap()}
            {step === 'confirm' && renderConfirm()}
        </div>
    );
};

export default LessonPlanStudio;
