import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import StudentSidebar from './StudentSidebar';
import Header from './Header'; // Reusing standard header as it's role-aware
import { clsx } from 'clsx';

const StudentLayout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    return (
        <div className="min-h-screen bg-neutral-bg font-sans text-neutral-text">
            <StudentSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

            <Header onMenuClick={() => setSidebarOpen(true)} />

            <main className={clsx(
                "transition-all duration-300 ease-in-out p-4 md:p-8 fade-in",
                "md:ml-[260px] ml-0"
            )}>
                <Outlet />
            </main>
        </div>
    );
};

export default StudentLayout;
