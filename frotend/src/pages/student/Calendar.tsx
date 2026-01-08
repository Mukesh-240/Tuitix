import { useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { Info } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

// Mirroring the professional styles from the Teacher portal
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
        
        @media (max-width: 640px) {
            .fc-header-toolbar {
                flex-direction: column;
                gap: 1rem;
            }
            .fc-toolbar-chunk { display: flex; justify-content: center; width: 100%; }
            .fc-button-group { width: 100%; display: flex; }
            .fc-button { flex: 1; }
        }
    `}</style>
);

const StudentCalendar = () => {
    useAuth();
    const [events, setEvents] = useState<any[]>([]);

    useEffect(() => {
        fetchSchedule();
        const interval = setInterval(fetchSchedule, 10000);
        return () => clearInterval(interval);
    }, []);

    const fetchSchedule = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/events');
            const calendarEvents = res.data.map((event: any) => ({
                id: event._id,
                title: event.title,
                start: `${event.date.split('T')[0]}T${event.startTime}`,
                end: `${event.date.split('T')[0]}T${event.endTime}`,
                backgroundColor: event.classId?.classColor || '#0891B2',
                borderColor: event.classId?.classColor || '#0891B2',
                extendedProps: {
                    venue: event.venue,
                    description: event.description,
                    type: event.eventType
                }
            }));
            setEvents(calendarEvents);
        } catch (error) {
            console.error('Error fetching student schedule:', error);
        }
    };

    return (
        <div className="space-y-6">
            <CustomCalendarStyles />

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-lg border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text italic">My Schedule</h1>
                    <p className="text-neutral-textSecondary text-sm">View your upcoming classes and tuition agenda.</p>
                </div>
                <div className="flex items-center space-x-2 text-primary bg-primary/5 px-4 py-2 rounded-lg border border-primary/20">
                    <Info size={18} />
                    <span className="text-sm font-medium">Automatic sync enabled</span>
                </div>
            </div>

            <div className="bg-white p-4 md:p-6 rounded-[8px] border border-neutral-border shadow-elevation-1">
                <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                    initialView="dayGridMonth"
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek'
                    }}
                    events={events}
                    height="auto"
                    aspectRatio={1.35}
                />
            </div>

            <div className="bg-neutral-bg p-4 rounded-lg border border-neutral-border">
                <h4 className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest mb-3">Schedule Key</h4>
                <div className="flex flex-wrap gap-4">
                    <div className="flex items-center text-sm text-neutral-text">
                        <span className="w-3 h-3 rounded-full bg-primary mr-2"></span> Regular Class
                    </div>
                    <div className="flex items-center text-sm text-neutral-text">
                        <span className="w-3 h-3 rounded-full bg-red-500 mr-2"></span> Test/Exam
                    </div>
                    <div className="flex items-center text-sm text-neutral-text">
                        <span className="w-3 h-3 rounded-full bg-green-500 mr-2"></span> Extra Session
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentCalendar;
