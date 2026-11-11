import { useState } from 'react';
import DashboardFooter from '@/components/DashboardFooter';
import DashboardNavbar from '@/components/DashboardNavbar';
import DashboardSidebar from '@/components/DashboardSidebar';

export default function DashboardLayout({
    user,
    search,
    onSearchChange,
    children,
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return (
        <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
            <DashboardNavbar
                search={search}
                onSearchChange={onSearchChange}
                isSidebarOpen={isSidebarOpen}
                onSidebarToggle={() => setIsSidebarOpen((isOpen) => !isOpen)}
            />

            <div className="flex flex-1 items-stretch">
                <DashboardSidebar
                    user={user}
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />

                <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:pt-8 lg:pb-14">
                    <div className="mx-auto w-full max-w-[1120px]">
                        {children}
                    </div>
                </main>
            </div>

            <DashboardFooter />
        </div>
    );
}
