import { create as createEvent } from '@/routes/events';
import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import {
    BellIcon,
    CloseIcon,
    GridIcon,
    LogoutIcon,
    MenuIcon,
    PlusIcon,
    SearchIcon,
} from '@/components/DashboardIcons';
import { getInitials } from '@/lib/user';
import { dashboard as dashboardPage, home } from '@/routes';
import { index as eventsIndex } from '@/routes/events';

export default function DashboardNavbar({
    search,
    onSearchChange,
    isSidebarOpen,
    onSidebarToggle,
}) {
    const { user, logout } = useAuth();
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const userMenuRef = useRef(null);
    const createEventHref = createEvent().url;

    useEffect(() => {
        function handleClickOutside(event) {
            if (
                userMenuRef.current &&
                !userMenuRef.current.contains(event.target)
            ) {
                setIsUserMenuOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);

        return () =>
            document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    function handleLogout() {
        logout();
        setIsUserMenuOpen(false);
        router.visit(home());
    }

    return (
        <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
            <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
                <button
                    type="button"
                    onClick={onSidebarToggle}
                    aria-expanded={isSidebarOpen}
                    aria-controls="dashboard-sidebar"
                    className="inline-flex shrink-0 items-center justify-center rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
                >
                    <span className="sr-only">Buka menu dashboard</span>
                    {isSidebarOpen ? (
                        <CloseIcon className="h-6 w-6" />
                    ) : (
                        <MenuIcon className="h-6 w-6" />
                    )}
                </button>

                <Link
                    href={dashboardPage()}
                    className="flex shrink-0 items-center gap-2.5"
                >
                    <img
                        src="/favicon.svg"
                        alt="Ticketee logo"
                        className="h-10 w-10 rounded-lg"
                        loading="eager"
                    />
                    <span className="hidden text-xl font-bold tracking-tight text-[#0070D6] sm:inline">
                        Ticketee
                    </span>
                </Link>

                <div className="ml-auto flex shrink-0 items-center gap-3">
                    <form
                        onSubmit={(event) => event.preventDefault()}
                        role="search"
                        className="hidden w-[280px] lg:block xl:w-[300px]"
                    >
                        <label className="flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 transition focus-within:border-[#0070D6] focus-within:ring-2 focus-within:ring-[#0070D6]/10">
                            <span className="sr-only">
                                Cari event atau tiket
                            </span>
                            <SearchIcon className="h-[18px] w-[18px] shrink-0 text-slate-500" />
                            <input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    onSearchChange(event.target.value)
                                }
                                placeholder="Cari event atau tiket"
                                className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                            />
                        </label>
                    </form>

                    <a
                        href={createEventHref}
                        className="hidden items-center gap-2 rounded-lg bg-[#0070D6] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0063BE] sm:inline-flex"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Buat Event
                    </a>

                    <button
                        type="button"
                        aria-label="Notifikasi"
                        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100"
                    >
                        <BellIcon className="h-5 w-5" />
                        <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-[#F04438]" />
                    </button>

                    <div ref={userMenuRef} className="relative">
                        <button
                            type="button"
                            onClick={() =>
                                setIsUserMenuOpen((isOpen) => !isOpen)
                            }
                            aria-expanded={isUserMenuOpen}
                            aria-haspopup="menu"
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F2747] text-sm font-semibold text-white transition hover:bg-[#17365f]"
                        >
                            <span className="sr-only">Menu akun</span>
                            {getInitials(user?.nama)}
                        </button>

                        {isUserMenuOpen && (
                            <div
                                role="menu"
                                className="absolute top-full right-0 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
                            >
                                <Link
                                    href={dashboardPage()}
                                    role="menuitem"
                                    className="flex items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                    <GridIcon className="h-4 w-4" />
                                    Dashboard
                                </Link>
                                <Link
                                    href={eventsIndex()}
                                    role="menuitem"
                                    className="flex items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                    <SearchIcon className="h-4 w-4" />
                                    Jelajahi Event
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    role="menuitem"
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 transition hover:bg-red-50"
                                >
                                    <LogoutIcon className="h-4 w-4" />
                                    Keluar
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-100 px-4 py-2.5 sm:px-6 lg:hidden">
                <label className="flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 transition focus-within:border-[#0070D6] focus-within:ring-2 focus-within:ring-[#0070D6]/10">
                    <span className="sr-only">Cari event atau tiket</span>
                    <SearchIcon className="h-[18px] w-[18px] shrink-0 text-slate-500" />
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => onSearchChange(event.target.value)}
                        placeholder="Cari event atau tiket"
                        className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                    />
                </label>
            </div>
        </header>
    );
}
