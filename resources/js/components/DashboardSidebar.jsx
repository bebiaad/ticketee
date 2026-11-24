import { settings } from '@/routes';
import { checkIn, create as createEvent } from '@/routes/events';
import { Link, router, usePage } from '@inertiajs/react';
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
import { index as eventsIndex, mine as eventsMine } from '@/routes/events';
import { index as ordersIndex } from '@/routes/orders';
import { index as ticketsIndex } from '@/routes/tickets';

function SidebarContent({ user, onNavigate, onClose }) {
    const { logout } = useAuth();
    const { url } = usePage();
    const dashboardPath = dashboardPage().url;
    const createEventHref = createEvent().url;
    const currentPath = url.split('?')[0].split('#')[0];

    function isRouteActive(href) {
        if (!href || href.includes('#')) {
            return false;
        }

        const path = href.split('?')[0];

        if (path === dashboardPath) {
            return currentPath === dashboardPath;
        }

        return currentPath === path || currentPath.startsWith(`${path}/`);
    }

    const groups = [
        {
            title: 'Umum',
            items: [
                {
                    label: 'Dashboard',
                    href: dashboardPath,
                    icon: GridIcon,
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
                    href: ticketsIndex().url,
                    icon: TicketIcon,
                },
                {
                    label: 'Riwayat Pesanan',
                    href: ordersIndex().url,
                    icon: ReceiptIcon,
                },
            ],
        },
        {
            title: 'Panitia',
            items: [
                {
                    label: 'Event Saya',
                    href: eventsMine().url,
                    icon: CalendarIcon,
                },
                {
                    label: 'Buat Event',
                    href: createEventHref,
                    icon: PlusIcon,
                },
                {
                    label: 'Check-in',
                    href: checkIn().url,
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
            <div className="px-4 py-5">
                <div className="flex items-center gap-3 rounded-xl bg-[#F5F7FA] p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B2545] text-sm font-semibold text-white">
                        {getInitials(user?.nama)}
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#101828]">
                            {user?.nama ?? 'Pengguna Ticketee'}
                        </p>
                        <p className="truncate text-xs text-[#5B6472]">
                            {user?.email ?? '-'}
                        </p>
                    </div>

                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-600"
                            aria-label="Tutup menu dashboard"
                        >
                            <CloseIcon className="h-5 w-5" />
                        </button>
                    )}
                </div>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 pb-5">
                {groups.map((group) => (
                    <div key={group.title} className="mb-5 last:mb-0">
                        <p className="px-3 pb-1.5 text-xs font-medium text-[#5B6472]">
                            {group.title}
                        </p>
                        <ul className="space-y-1">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const isActive = isRouteActive(item.href);
                                const className = `flex h-11 items-center gap-3 rounded-lg px-3 text-sm transition ${
                                    isActive
                                        ? 'bg-[#E8F2FD] font-semibold text-[#00539F]'
                                        : 'font-medium text-[#344054] hover:bg-[#F2F4F7]'
                                }`;

                                const itemContent = (
                                    <>
                                        <Icon className="h-5 w-5 shrink-0" />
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
                                                    isActive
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

            <div className="border-t border-[#E4E7EC] px-4 py-4">
                <Link
                    href={settings()}
                    onClick={onNavigate}
                    className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#344054] transition hover:bg-[#F2F4F7]"
                >
                    <SettingsIcon className="h-5 w-5 shrink-0" />
                    Pengaturan
                </Link>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-red-500 transition hover:bg-red-50 hover:text-red-600"
                >
                    <LogoutIcon className="h-5 w-5 shrink-0" />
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
                className="hidden w-[248px] shrink-0 flex-col self-stretch overflow-hidden border-r border-[#E4E7EC] bg-white lg:flex"
            >
                <SidebarContent user={user} />
            </aside>
        </>
    );
}
