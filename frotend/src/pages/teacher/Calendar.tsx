import React, { useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { Plus, X, Clock } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

// We need to inject some custom CSS for FullCalendar to match our theme
const CustomCalendarStyles = () => (
    <style>{`
        .fc {
            font-family: 'Inter', sans-serif;
            --fc-border-color: #E2E8F0;
            --fc-button-text-color: #FFFFFF;
            --fc-button-bg-color: #0891B2;
            --fc-button-border-color: #0891B2;
            --fc-button-hover-bg-color: #0E7490;
            --fc-button-hover-border-color: #0E7490;
            --fc-button-active-bg-color: #155E75;
            --fc-button-active-border-color: #155E75;
            --fc-today-bg-color: #F0F9FF;
            --fc-page-bg-color: #FFFFFF;
        }
        .fc-theme-standard .fc-scrollgrid {
            border: 1px solid var(--fc-border-color);
            border-radius: 8px;
            overflow: hidden;
        }
        .fc-toolbar-title {
            font-size: 1.25rem !important;
            font-weight: 700 !important;
            color: #1E293B;
        }
        .fc-button {
            border-radius: 6px !important;
            font-weight: 500 !important;
            font-size: 0.875rem !important;
            padding: 0.5rem 1rem !important;
            text-transform: capitalize;
            box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
            transition: all 0.2s;
        }
        .fc-button:focus {
            box-shadow: 0 0 0 3px rgba(8, 145, 178, 0.3) !important;
        }
        .fc-daygrid-event {
            border-radius: 4px;
            padding: 2px 4px;
            font-size: 0.85em;
            font-weight: 500;
        }
        .fc-col-header-cell {
            background-color: #F8FAFC;
            padding: 12px 0 !important;
            font-size: 0.75rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748B;
        }
        
        /* Mobile Adjustments */
        @media (max-width: 640px) {
            .fc-header-toolbar {
                flex-direction: column;
                gap: 1rem;
            }
            .fc-toolbar-chunk {
                display: flex;
                justify-content: center;
                width: 100%;
            }
            .fc-button-group {
                width: 100%;
                display: flex;
            }
            .fc-button {
                flex: 1;
            }
        }
    `}</style>
);

interface Event {
    _id?: string;
    title: string;
    start?: Date | string;
    end?: Date | string;
    startTime?: string;
    endTime?: string;
    date?: string;
    allDay?: boolean;
    description?: string;
    backgroundColor?: string;
    classId?: any;
    eventType?: string;
    venue?: string;
}

const Calendar = () => {
    const { user } = useAuth();
    const [events, setEvents] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState<any>(null);
    const [filters, setFilters] = useState({
        class: true,
        test: true,
        session: true,
        lesson: true,
        quiz: true
    });

    const [formData, setFormData] = useState({
        classId: '',
        title: '',
        eventType: 'class',
        date: '',
        startTime: '10:00',
        endTime: '11:00',
        venue: '',
        description: ''
    });

    useEffect(() => {
        fetchClasses();
        fetchEvents();
    }, []);

    const fetchClasses = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/classes');
            setClasses(res.data);
            if (res.data.length > 0 && !formData.classId) {
                setFormData(prev => ({ ...prev, classId: res.data[0]._id }));
            }
        } catch (error) {
            console.error('Error fetching classes:', error);
        }
    };

    const fetchEvents = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:3001/api/events');

            const calendarEvents = res.data.map((event: any) => {
                const baseColor = event.classId?.classColor || '#0891B2';
                const color = getTypeColor(event.eventType, baseColor);

                return {
                    id: event._id,
                    title: event.title,
                    start: `${event.date.split('T')[0]}T${event.startTime}`,
                    end: `${event.date.split('T')[0]}T${event.endTime}`,
                    backgroundColor: color,
                    borderColor: color,
                    extendedProps: {
                        ...event,
                        classColor: baseColor
                    }
                };
            });

            setEvents(calendarEvents);
        } catch (error) {
            console.error('Error fetching events:', error);
        } finally {
            setLoading(false);
        }
    };

    const availableTypes = [
        { id: 'class', label: 'Classes', color: '#0891B2' },
        { id: 'test', label: 'Tests', color: '#DC2626' },
        { id: 'session', label: 'Sessions', color: '#16A34A' },
        { id: 'lesson', label: 'Lesson Plans', color: '#8B5CF6' },
        { id: 'quiz', label: 'Quizzes', color: '#F59E0B' }
    ];

    const getTypeColor = (type: string, baseColor?: string) => {
        switch (type) {
            case 'test': return '#DC2626'; // Red
            case 'quiz': return '#F59E0B'; // Amber
            case 'session': return '#16A34A'; // Green
            case 'lesson': return '#8B5CF6'; // Violet
            default: return baseColor || '#0891B2'; // Class color or Blue
        }
    };

    const getFilteredEvents = () => {
        return events.filter(e => filters[e.extendedProps.eventType as keyof typeof filters]);
    };

    const handleDateSelect = (selectInfo: any) => {
        setFormData({
            ...formData,
            date: selectInfo.startStr,
            classId: classes[0]?._id || ''
        });
        setShowModal(true);
    };

    const handleEventClick = (clickInfo: any) => {
        setSelectedEvent(clickInfo.event);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setLoading(true);
            await axios.post('http://localhost:3001/api/events', formData);
            setShowModal(false);
            fetchEvents();
            // Reset form
            setFormData({
                classId: classes[0]?._id || '',
                title: '',
                eventType: 'class',
                date: '',
                startTime: '10:00',
                endTime: '11:00',
                venue: '',
                description: ''
            });
        } catch (error) {
            console.error('Error creating event:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteEvent = async () => {
        if (!selectedEvent) return;
        if (!window.confirm('Are you sure you want to delete this event?')) return;

        try {
            await axios.delete(`http://localhost:3001/api/events/${selectedEvent.id}`);
            setSelectedEvent(null);
            fetchEvents();
        } catch (error) {
            console.error('Error deleting event:', error);
        }
    };

    return (
        <div className="space-y-6">
            <CustomCalendarStyles />

            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-white p-5 rounded-lg border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Calendar</h1>
                    <p className="text-neutral-textSecondary text-sm">Schedule classes and manage important dates.</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                    <div className="flex gap-2 bg-neutral-bg p-1 rounded-lg border border-neutral-border overflow-x-auto">
                        {availableTypes.map(type => (
                            <label key={type.id} className="flex items-center space-x-2 px-3 py-1.5 rounded-md cursor-pointer hover:bg-white transition-colors whitespace-nowrap">
                                <input
                                    type="checkbox"
                                    className="rounded border-gray-300 text-primary focus:ring-primary"
                                    checked={filters[type.id as keyof typeof filters]}
                                    onChange={e => setFilters({ ...filters, [type.id]: e.target.checked })}
                                />
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: type.color }}></div>
                                <span className="text-xs font-medium text-neutral-text">{type.label}</span>
                            </label>
                        ))}
                    </div>

                    <button
                        onClick={() => {
                            setFormData({
                                ...formData,
                                date: new Date().toISOString().split('T')[0],
                                classId: classes[0]?._id || ''
                            });
                            setShowModal(true);
                        }}
                        className="btn-primary w-full sm:w-auto flex-shrink-0"
                    >
                        <Plus size={18} className="mr-2" />
                        <span>Add Event</span>
                    </button>
                </div>
            </div>

            <div className="bg-white p-4 md:p-6 rounded-[8px] border border-neutral-border shadow-elevation-1">
                <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                    initialView="dayGridMonth"
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek,timeGridDay'
                    }}
                    editable={true}
                    selectable={true}
                    selectMirror={true}
                    dayMaxEvents={true}
                    weekends={true}
                    events={getFilteredEvents()}
                    select={handleDateSelect}
                    eventClick={handleEventClick}
                    height="auto"
                />
            </div>

            {/* Create Event Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 font-inter">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-md overflow-hidden animate-scale-up">
                        <div className="p-5 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                            <h3 className="text-lg font-extrabold text-neutral-text">Add New Event</h3>
                            <button
                                onClick={() => setShowModal(false)}
                                className="text-neutral-textSecondary hover:text-neutral-text transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6">
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Linked Class</label>
                                    <select
                                        required
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm"
                                        value={formData.classId}
                                        onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                                    >
                                        <option value="" disabled>Select a class</option>
                                        {classes.map(c => (
                                            <option key={c._id} value={c._id}>{c.className}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Event Title</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm"
                                        value={formData.title}
                                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        placeholder="e.g. Physics Extra Class"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Event Type</label>
                                        <select
                                            className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm"
                                            value={formData.eventType}
                                            onChange={(e) => setFormData({ ...formData, eventType: e.target.value })}
                                        >
                                            <option value="class">Regular Class</option>
                                            <option value="test">Test / Exam</option>
                                            <option value="session">Extra Session</option>
                                            <option value="lesson">Lesson Plan / Topic</option>
                                            <option value="quiz">Quiz</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Date</label>
                                        <input
                                            type="date"
                                            required
                                            className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm"
                                            value={formData.date}
                                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Start Time</label>
                                        <div className="relative">
                                            <Clock size={16} className="absolute left-3 top-3.5 text-neutral-textSecondary" />
                                            <input
                                                type="time"
                                                required
                                                className="w-full bg-neutral-bg border border-neutral-border p-3 pl-10 rounded-lg outline-none text-sm"
                                                value={formData.startTime}
                                                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">End Time</label>
                                        <div className="relative">
                                            <Clock size={16} className="absolute left-3 top-3.5 text-neutral-textSecondary" />
                                            <input
                                                type="time"
                                                required
                                                className="w-full bg-neutral-bg border border-neutral-border p-3 pl-10 rounded-lg outline-none text-sm"
                                                value={formData.endTime}
                                                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Venue / Room (Optional)</label>
                                    <input
                                        type="text"
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm"
                                        value={formData.venue}
                                        onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                                        placeholder="e.g. Room 101 or Online"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-textSecondary mb-1 uppercase tracking-widest">Description</label>
                                    <textarea
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-lg outline-none text-sm min-h-[80px]"
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Add details..."
                                    />
                                </div>

                                <div className="pt-4 flex flex-col-reverse md:flex-row gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="btn-secondary w-full"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="btn-primary w-full"
                                    >
                                        {loading ? 'Saving...' : 'Save Event'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Event Detail Modal */}
            {selectedEvent && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4 font-inter">
                    <div className="bg-white rounded-[12px] shadow-elevation-3 w-full max-w-sm overflow-hidden animate-scale-up">
                        <div className="p-5 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                            <h3 className="text-lg font-extrabold text-neutral-text">Event Details</h3>
                            <button
                                onClick={() => setSelectedEvent(null)}
                                className="text-neutral-textSecondary hover:text-neutral-text transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="flex items-start gap-4 mb-6">
                                <div
                                    className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                                    style={{ backgroundColor: selectedEvent.backgroundColor }}
                                ></div>
                                <div>
                                    <h4 className="font-bold text-lg text-neutral-text mb-1">{selectedEvent.title}</h4>
                                    <p className="text-sm text-neutral-textSecondary font-medium">
                                        {selectedEvent.start ? new Date(selectedEvent.start).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
                                    </p>
                                    <p className="text-sm text-neutral-textSecondary">
                                        {selectedEvent.extendedProps?.startTime} - {selectedEvent.extendedProps?.endTime}
                                    </p>
                                </div>
                            </div>

                            {selectedEvent.extendedProps?.description && (
                                <div className="mb-6 bg-neutral-bg p-4 rounded-lg">
                                    <p className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Description</p>
                                    <p className="text-sm text-neutral-text text-wrap break-words">{selectedEvent.extendedProps.description}</p>
                                </div>
                            )}

                            {selectedEvent.extendedProps?.venue && (
                                <div className="mb-6">
                                    <p className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Venue</p>
                                    <p className="text-sm text-neutral-text">{selectedEvent.extendedProps.venue}</p>
                                </div>
                            )}

                            <div className="flex gap-3">
                                <button
                                    onClick={handleDeleteEvent}
                                    className="btn-danger w-full flex items-center justify-center gap-2"
                                >
                                    Delete Event
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Calendar;
