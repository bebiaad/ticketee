import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/components/AuthProvider';
import { CalendarIcon, LocationIcon } from '@/components/DashboardIcons';
import {
    formatDashboardSchedule,
    formatEventDateRange,
    getActiveTicketCount,
    getCheckInLabel,
    getCountdownLabel,
    getEventStatus,
    getOwnedEvents,
    getTicketHoldings,
} from '@/lib/dashboard';
import { getCategoryAccent } from '@/lib/event';
import { dashboard as dashboardPage, home, login as loginPage } from '@/routes';
import {
    index as eventsIndex,
    mine as eventsMine,
    manage as manageEvent,
} from '@/routes/events';
import { index as ticketsIndex } from '@/routes/tickets';

const statusToneClasses = {
    green: 'bg-[#E7F6EC] text-[#146C2E]',
    blue: 'bg-[#E8F2FE] text-[#0070D6]',
    slate: 'bg-slate-100 text-slate-600',
};

function matchesSearch(query, ...values) {
    if (!query) {
        return true;
    }

    return values.filter(Boolean).join(' ').toLowerCase().includes(query);
}

function DashboardSectionHeader({ title, description, linkHref, linkLabel }) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {title}
                </h2>
                {description && (
                    <p className="mt-1 text-sm text-slate-500">{description}</p>
                )}
            </div>

            {linkHref && (
                <a
                    href={linkHref}
                    className="text-sm font-semibold text-[#0070D6] transition hover:text-[#0063BE]"
                >
                    {linkLabel}
                </a>
            )}
        </div>
    );
}

function formatActivityTime(value) {
    const date = new Date(value);
    const time = date
        .toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
        .replaceAll('.', ':');

    if (date.toDateString() === new Date().toDateString()) {
        return `Hari ini, ${time}`;
    }

    return `${date.getDate()} ${date.toLocaleDateString('id-ID', { month: 'short' })}, ${time}`;
}

function TicketCard({ holding }) {
    const { event, quantity } = holding;
    const backgroundColor = getCategoryAccent(event.kategori_event);

    return (
        <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div
                className="relative min-h-[112px] px-5 py-3 text-white"
                style={{ backgroundColor }}
            >
                <div className="flex items-start justify-between gap-3">
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                        {event.kategori_event}
                    </span>
                    <span className="text-sm font-semibold">
                        {getCountdownLabel(event.start_at, event.end_at)}
                    </span>
                </div>

                <p className="absolute inset-x-5 bottom-4 truncate text-xs font-medium text-white/90">
                    {event.organisasi}
                </p>
            </div>

            <div className="p-4">
                <h3
                    className="line-clamp-2 min-h-10 text-base leading-snug font-semibold text-slate-900"
                    title={event.nama_event}
                >
                    {event.nama_event}
                </h3>

                <div className="mt-2.5 space-y-1.5 text-xs text-slate-500">
                    <p className="flex items-start gap-2">
                        <CalendarIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{formatDashboardSchedule(event.start_at)}</span>
                    </p>
                    <p className="flex items-start gap-2">
                        <LocationIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{event.lokasi}</span>
                    </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
                    <span className="text-sm font-semibold text-slate-900">
                        {quantity} tiket
                    </span>
                    <Link
                        href={ticketsIndex()}
                        className="text-sm font-semibold text-[#0070D6] transition hover:text-[#0063BE]"
                    >
                        Lihat tiket
                    </Link>
                </div>
            </div>
        </article>
    );
}

export default function DashboardPage() {
    const { user } = useAuth();
    // ongoingEvents: the user's events that are not "Selesai", already
    // filtered and ordered by the server (UserTicketData::ongoingEvents()).
    const { activities = [], ongoingEvents = [] } = usePage().props;
    const [search, setSearch] = useState('');
    const dashboardPath = dashboardPage().url;
    const loginPath = loginPage({
        query: { redirect: dashboardPath },
    }).url;

    useEffect(() => {
        if (!user) {
            router.visit(loginPath);
        }
    }, [user, loginPath]);

    if (!user) {
        return (
            <>
                <Head title="Dashboard" />
                <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4">
                    <p className="text-sm text-slate-500">
                        Mengalihkan ke halaman masuk...
                    </p>
                </div>
            </>
        );
    }

    const query = search.trim().toLowerCase();
    const firstName = user.nama.trim().split(/\s+/)[0];
    const ownedEvents = getOwnedEvents(user.id);
    const ticketHoldings = getTicketHoldings(user.id);
    const activeTicketCount = getActiveTicketCount(user.id);
    const runningEventCount = ownedEvents.filter(
        (event) => getEventStatus(event).label === 'Berlangsung',
    ).length;

    const filteredTicketHoldings = ticketHoldings.filter((holding) =>
        matchesSearch(
            query,
            holding.event.nama_event,
            holding.event.organisasi,
            holding.event.lokasi,
            holding.event.kategori_event,
        ),
    );
    const visibleTicketHoldings = query
        ? filteredTicketHoldings
        : filteredTicketHoldings.slice(0, 3);
    const filteredOngoingEvents = ongoingEvents.filter((event) =>
        matchesSearch(
            query,
            event.nama_event,
            event.organisasi,
            event.lokasi,
            event.kategori_event,
        ),
    );
    const filteredActivities = activities.filter((activity) =>
        matchesSearch(
            query,
            activity.aktivitas,
            activity.detail,
            activity.sebagai,
            activity.keterangan,
            activity.nama_event,
        ),
    );

    const bannerDescription =
        runningEventCount > 0
            ? `Kamu punya ${activeTicketCount} tiket aktif dan ${runningEventCount} event yang sedang berjalan hari ini.`
            : `Kamu punya ${activeTicketCount} tiket aktif dan ${ownedEvents.length} event yang kamu kelola.`;

    return (
        <>
            <Head title="Dashboard" />

            <DashboardLayout
                user={user}
                search={search}
                onSearchChange={setSearch}
            >
                <section className="relative overflow-hidden rounded-xl bg-[#0070D6] px-6 py-5 text-white shadow-sm sm:px-8 sm:py-6">
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
                        <div>
                            <h1 className="text-[30px] leading-tight font-bold tracking-tight sm:text-[32px]">
                                Halo, {firstName}!
                            </h1>
                            <p className="mt-2 text-sm text-blue-50/90 sm:text-base">
                                {bannerDescription}
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-3 xl:shrink-0">
                            <Link
                                href={eventsIndex()}
                                className="inline-flex items-center justify-center rounded-lg border border-white/60 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                            >
                                Jelajahi Event
                            </Link>
                            <a
                                href={`${home().url}#buat-event`}
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-[#0B5FC4] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A55AF]"
                            >
                                <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M12 4.5v15m7.5-7.5h-15"
                                    />
                                </svg>
                                Buat Event
                            </a>
                        </div>
                    </div>
                </section>

                <section id="tiket-saya" className="mt-8 scroll-mt-28">
                    <DashboardSectionHeader
                        title="Tiket Saya Berikutnya"
                        linkHref={ticketsIndex().url}
                        linkLabel="Lihat semua"
                    />

                    {visibleTicketHoldings.length > 0 ? (
                        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                            {visibleTicketHoldings.map((holding) => (
                                <TicketCard
                                    key={holding.id_event}
                                    holding={holding}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                            <p className="text-sm font-semibold text-slate-900">
                                {query
                                    ? 'Tidak ada tiket yang cocok'
                                    : 'Belum ada tiket aktif'}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                {query
                                    ? 'Coba kata kunci lain atau hapus pencarian.'
                                    : 'Tiket yang kamu pesan akan tampil di sini.'}
                            </p>
                        </div>
                    )}
                </section>

                <section id="event-saya" className="mt-8 scroll-mt-28">
                    <DashboardSectionHeader
                        title="Event yang Sedang Berlangsung"
                        description="Event yang kamu kelola sebagai panitia sedang membuka registrasi atau berjalan."
                        linkHref={eventsMine().url}
                        linkLabel="Lihat semua"
                    />

                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-left">
                                <thead className="border-b border-slate-200 text-xs text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3 font-medium">
                                            Event
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Jadwal
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Tiket terjual
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Check-in
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Status
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredOngoingEvents.length > 0 ? (
                                        filteredOngoingEvents.map((event) => {
                                            const status =
                                                getEventStatus(event);
                                            const soldPercentage = Math.min(
                                                100,
                                                Math.round(
                                                    (event.tiket_terjual /
                                                        event.quota_tiket) *
                                                        100,
                                                ),
                                            );

                                            return (
                                                <tr key={event.id}>
                                                    <td className="px-5 py-3">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {event.nama_event}
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-slate-500">
                                                            {event.organisasi}
                                                        </p>
                                                    </td>
                                                    <td className="px-5 py-3 text-sm whitespace-nowrap text-slate-600">
                                                        {formatEventDateRange(
                                                            event.start_at,
                                                            event.end_at,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {
                                                                event.tiket_terjual
                                                            }{' '}
                                                            /{' '}
                                                            {event.quota_tiket}
                                                        </p>
                                                        <div className="mt-2 h-2 w-[126px] overflow-hidden rounded-full bg-slate-200">
                                                            <div
                                                                className="h-full rounded-full bg-[#0070D6]"
                                                                style={{
                                                                    width: `${soldPercentage}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3 text-sm whitespace-nowrap text-slate-500">
                                                        {getCheckInLabel(event)}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${statusToneClasses[status.tone]}`}
                                                        >
                                                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                            {status.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <Link
                                                            href={manageEvent(
                                                                event.id,
                                                            )}
                                                            className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                                        >
                                                            Kelola
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-5 py-10 text-center text-sm text-slate-500"
                                            >
                                                {query
                                                    ? 'Tidak ada event yang cocok dengan pencarian.'
                                                    : 'Tidak ada event yang sedang membuka registrasi atau berjalan.'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                <section id="aktivitas" className="mt-8 scroll-mt-28 pb-2">
                    <DashboardSectionHeader title="Aktivitas Terbaru" />

                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-left">
                                <thead className="border-b border-slate-200 text-xs text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3 font-medium">
                                            Waktu
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Aktivitas
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Event
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Sebagai
                                        </th>
                                        <th className="px-5 py-3 font-medium">
                                            Keterangan
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredActivities.length > 0 ? (
                                        filteredActivities.map(
                                            (activity, index) => (
                                                <tr
                                                    key={`${activity.time}-${activity.aktivitas}-${index}`}
                                                >
                                                    <td className="px-5 py-3 text-sm whitespace-nowrap text-slate-500">
                                                        {formatActivityTime(
                                                            activity.time,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-sm font-semibold text-slate-900">
                                                        {activity.aktivitas}
                                                        {activity.detail
                                                            ? ` · ${activity.detail}`
                                                            : ''}
                                                    </td>
                                                    <td className="px-5 py-3 text-sm text-slate-600">
                                                        {activity.nama_event}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span
                                                            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${
                                                                activity.sebagai ===
                                                                'Panitia'
                                                                    ? 'bg-[#0F2747] text-white'
                                                                    : 'bg-[#E9F2FE] text-[#0070D6]'
                                                            }`}
                                                        >
                                                            {activity.sebagai}
                                                        </span>
                                                    </td>
                                                    <td
                                                        className={`px-5 py-3 text-sm font-semibold whitespace-nowrap ${
                                                            activity.tone ===
                                                            'positive'
                                                                ? 'text-[#146C2E]'
                                                                : 'text-slate-900'
                                                        }`}
                                                    >
                                                        {activity.keterangan}
                                                    </td>
                                                </tr>
                                            ),
                                        )
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-5 py-10 text-center text-sm text-slate-500"
                                            >
                                                {query
                                                    ? 'Tidak ada aktivitas yang cocok dengan pencarian.'
                                                    : 'Belum ada aktivitas terbaru.'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </DashboardLayout>
        </>
    );
}
