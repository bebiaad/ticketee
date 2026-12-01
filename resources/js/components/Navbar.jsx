import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { getInitials } from '@/lib/user';
import { dashboard, home, login, register } from '@/routes';
import { index as eventsIndex } from '@/routes/events';

const navigationLinks = [
    { label: 'Jelajahi Event', href: eventsIndex().url },
    { label: 'Cara Kerja', href: '/#cara-kerja' },
    { label: 'Buat Event', href: '/#buat-event' },
];

function DashboardIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M3.75 3.75h6v6h-6v-6Zm10.5 0h6v6h-6v-6Zm-10.5 10.5h6v6h-6v-6Zm10.5 0h6v6h-6v-6Z"
            />
        </svg>
    );
}

function LogoutIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
            />
        </svg>
    );
}

export default function Navbar() {
    const { user, logout } = useAuth();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const userMenuRef = useRef(null);
    const userInitials = getInitials(user?.nama);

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
        setIsMobileMenuOpen(false);
    }

    return (
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur">
            <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
                <Link
                    href={home()}
                    className="flex shrink-0 items-center gap-2.5"
                >
                    <img
                        src="/favicon.svg"
                        alt="Ticketee logo"
                        className="h-8 w-8"
                        loading="eager"
                    />
                    <span className="text-lg font-bold tracking-tight text-blue-600">
                        Ticketee
                    </span>
                </Link>

                <nav
                    className="hidden items-center gap-8 lg:flex"
                    aria-label="Navigasi utama"
                >
                    {navigationLinks.map((link) => (
                        <a
                            key={link.label}
                            href={link.href}
                            className="text-sm font-medium text-slate-600 transition hover:text-blue-600"
                        >
                            {link.label}
                        </a>
                    ))}
                </nav>

                {user ? (
                    <div
                        ref={userMenuRef}
                        className="relative hidden items-center lg:flex"
                    >
                        <button
                            type="button"
                            onClick={() =>
                                setIsUserMenuOpen((isOpen) => !isOpen)
                            }
                            aria-expanded={isUserMenuOpen}
                            aria-haspopup="menu"
                            className="flex items-center gap-3 rounded-full py-1 pr-1 pl-2 transition hover:bg-slate-50"
                        >
                            <span className="text-sm font-semibold text-slate-900">
                                {user.nama}
                            </span>
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0F2747] text-xs font-semibold text-white">
                                {userInitials}
                            </span>
                        </button>

                        {isUserMenuOpen && (
                            <div
                                role="menu"
                                className="absolute top-full right-0 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
                            >
                                <Link
                                    href={dashboard()}
                                    role="menuitem"
                                    className="flex items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                    <DashboardIcon />
                                    Dashboard
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    role="menuitem"
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                    <LogoutIcon />
                                    Keluar
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="hidden items-center gap-3 lg:flex">
                        <Link
                            href={login()}
                            className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                        >
                            Masuk
                        </Link>
                        <Link
                            href={register()}
                            className="rounded-lg bg-[#0070D6] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0063BE]"
                        >
                            Daftar
                        </Link>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
                    aria-expanded={isMobileMenuOpen}
                    aria-controls="mobile-nav"
                    className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 lg:hidden"
                >
                    <span className="sr-only">Buka menu navigasi</span>
                    {isMobileMenuOpen ? (
                        <svg
                            className="h-6 w-6"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="h-6 w-6"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 6h16M4 12h16M4 18h16"
                            />
                        </svg>
                    )}
                </button>
            </div>

            {isMobileMenuOpen && (
                <nav
                    id="mobile-nav"
                    className="flex flex-col gap-1 border-t border-slate-200 bg-white px-4 py-4 lg:hidden"
                    aria-label="Navigasi mobile"
                >
                    {navigationLinks.map((link) => (
                        <a
                            key={link.label}
                            href={link.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                        >
                            {link.label}
                        </a>
                    ))}

                    {user ? (
                        <div className="mt-2 border-t border-slate-200 pt-3">
                            <div className="flex items-center gap-3 px-3 py-2">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F2747] text-xs font-semibold text-white">
                                    {userInitials}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-900">
                                        {user.nama}
                                    </p>
                                    <p className="truncate text-xs text-slate-500">
                                        {user.email}
                                    </p>
                                </div>
                            </div>
                            <Link
                                href={dashboard()}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                                <DashboardIcon />
                                Dashboard
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                                <LogoutIcon />
                                Keluar
                            </button>
                        </div>
                    ) : (
                        <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-3">
                            <Link
                                href={login()}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Masuk
                            </Link>
                            <Link
                                href={register()}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="rounded-lg bg-[#0070D6] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#0063BE]"
                            >
                                Daftar
                            </Link>
                        </div>
                    )}
                </nav>
            )}
        </header>
    );
}
