import { Link, router } from '@inertiajs/react';
import { useAuth } from '@/components/AuthProvider';
import {
    CalendarIcon,
    CheckInIcon,
    CloseIcon,
    CompassIcon,
    GridIcon,
    LogoutIcon,
    PlusIcon,
    ReceiptIcon,
    SettingsIcon,
    TicketIcon,
} from '@/components/DashboardIcons';
import { getInitials } from '@/lib/user';
import { dashboard as dashboardPage, home } from '@/routes';
import { index as eventsIndex } from '@/routes/events';

function SidebarContent({ user, onNavigate, onClose }) {
    const { logout } = useAuth();
    const dashboardPath = dashboardPage().url;
    const createEventHref = `${home().url}#buat-event`;
    const groups = [
        {
            title: 'Umum',
            items: [
                {
                    label: 'Dashboard',
                    href: dashboardPath,
                    icon: GridIcon,
                    active: true,
                },
                {
                    label: 'Jelajahi Event',
                    href: eventsIndex().url,
                    icon: CompassIcon,
                },
            ],
        },
        {
            title: 'Peserta',
            items: [
                {
                    label: 'Tiket Saya',
                    href: '#tiket-saya',
                    icon: TicketIcon,
                },
                {
                    label: 'Riwayat Pesanan',
                    href: '#aktivitas',
                    icon: ReceiptIcon,
                },
            ],
        },
        {
            title: 'Panitia',
            items: [
                {
                    label: 'Event Saya',
                    href: '#event-saya',
                    icon: CalendarIcon,
                },
                {
                    label: 'Buat Event',
                    href: createEventHref,
                    icon: PlusIcon,
                },
                {
                    label: 'Check-in',
                    href: '#event-saya',
                    icon: CheckInIcon,
                },
            ],
        },
    ];

    function handleLogout() {
        logout();
        router.visit(home());
    }

    return (
        <>
            <div className="border-b border-slate-200 p-4">
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0F2747] text-sm font-semibold text-white">
                        {getInitials(user?.nama)}
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                            {user?.nama ?? 'Pengguna Ticketee'}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                            {user?.email ?? '-'}
                        </p>
                    </div>

                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                            aria-label="Tutup menu dashboard"
                        >
                            <CloseIcon className="h-5 w-5" />
                        </button>
                    )}
                </div>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-5">
                {groups.map((group) => (
                    <div key={group.title} className="mb-6 last:mb-0">
                        <p className="px-3 text-xs font-medium text-slate-400">
                            {group.title}
                        </p>
                        <ul className="mt-2 space-y-1">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const className = `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                                    item.active
                                        ? 'bg-[#E9F2FE] font-semibold text-[#0070D6]'
                                        : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`;

                                const itemContent = (
                                    <>
                                        <Icon className="h-[18px] w-[18px] shrink-0" />
                                        {item.label}
                                    </>
                                );

                                return (
                                    <li key={item.label}>
                                        {item.href.startsWith('#') ? (
                                            <a
                                                href={item.href}
                                                onClick={onNavigate}
                                                className={className}
                                            >
                                                {itemContent}
                                            </a>
                                        ) : (
                                            <Link
                                                href={item.href}
                                                onClick={onNavigate}
                                                aria-current={
                                                    item.active
                                                        ? 'page'
                                                        : undefined
                                                }
                                                className={className}
                                            >
                                                {itemContent}
                                            </Link>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="border-t border-slate-200 px-3 py-4">
                <a
                    href="#pengaturan"
                    onClick={onNavigate}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <SettingsIcon className="h-[18px] w-[18px] shrink-0" />
                    Pengaturan
                </a>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-500 transition hover:bg-red-50 hover:text-red-600"
                >
                    <LogoutIcon className="h-[18px] w-[18px] shrink-0" />
                    Keluar
                </button>
            </div>
        </>
    );
}

export default function DashboardSidebar({ user, isOpen, onClose }) {
    return (
        <>
            {isOpen && (
                <div className="fixed inset-0 z-[60] lg:hidden">
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup menu dashboard"
                        className="absolute inset-0 bg-slate-900/35"
                    />
                    <aside
                        id="dashboard-sidebar"
                        className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-2xl"
                    >
                        <SidebarContent
                            user={user}
                            onNavigate={onClose}
                            onClose={onClose}
                        />
                    </aside>
                </div>
            )}

            <aside
                id="dashboard-sidebar-desktop"
                className="hidden w-[250px] shrink-0 flex-col self-stretch overflow-hidden border-r border-slate-200 bg-white lg:flex"
            >
                <SidebarContent user={user} />
            </aside>
        </>
    );
}
