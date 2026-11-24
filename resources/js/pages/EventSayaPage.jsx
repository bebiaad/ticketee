import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/components/AuthProvider';
import {
    PencilIcon,
    PlusIcon,
    SearchIcon,
    TrashIcon,
} from '@/components/DashboardIcons';
import { formatEventDateRange, getOwnedEvents } from '@/lib/dashboard';
import { formatPrice, getCategoryAccent } from '@/lib/event';
import { login as loginPage } from '@/routes';
import {
    create as createEvent,
    edit as editEvent,
    mine as eventsMine,
    show as eventShow,
} from '@/routes/events';

const eventTabs = [
    { key: 'all', label: 'Semua' },
    { key: 'published', label: 'Published' },
    { key: 'draft', label: 'Draft' },
    { key: 'closed', label: 'Closed' },
];

const statusOrder = {
    published: 0,
    draft: 1,
    closed: 2,
};

const statusStyles = {
    published: {
        label: 'Published',
        className: 'bg-[#E7F6EC] text-[#146C2E]',
    },
    draft: {
        label: 'Draft',
        className: 'bg-[#F2F4F7] text-[#475467]',
    },
    closed: {
        label: 'Closed',
        className: 'bg-[#0B2545] text-white',
    },
};

const secondaryButtonClass =
    'inline-flex h-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#101828] transition hover:bg-[#F9FAFB]';

const iconButtonClass =
    'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#344054] transition hover:bg-[#F9FAFB]';

function StatusBadge({ status }) {
    const style = statusStyles[status] ?? statusStyles.draft;
    const isClosed = status === 'closed';

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${style.className}`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${isClosed ? 'bg-white' : 'bg-current'}`}
            />
            {style.label}
        </span>
    );
}

function SummaryItem({ label, value, suffix }) {
    return (
        <div className="flex flex-1 flex-col gap-1 px-[22px] py-[18px]">
            <p className="text-[13px] text-[#5B6472]">{label}</p>
            <p className="flex items-end gap-1.5">
                <span className="text-[22px] leading-none font-bold text-[#101828]">
                    {value}
                </span>
                {suffix && (
                    <span className="text-[13px] leading-none font-medium text-[#5B6472]">
                        {suffix}
                    </span>
                )}
            </p>
        </div>
    );
}

function matchesSearch(query, ...values) {
    if (!query) {
        return true;
    }

    return values.filter(Boolean).join(' ').toLowerCase().includes(query);
}

export default function EventSayaPage() {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const [tableSearch, setTableSearch] = useState('');
    const [activeTab, setActiveTab] = useState('all');

    const loginPath = loginPage({
        query: { redirect: eventsMine().url },
    }).url;
    const createEventPath = createEvent();

    useEffect(() => {
        if (!user) {
            router.visit(loginPath);
        }
    }, [user, loginPath]);

    if (!user) {
        return (
            <>
                <Head title="Event Saya" />
                <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4">
                    <p className="text-sm text-slate-500">
                        Mengalihkan ke halaman masuk...
                    </p>
                </div>
            </>
        );
    }

    const events = [...getOwnedEvents(user.id)].sort(
        (first, second) =>
            (statusOrder[first.status] ?? 3) -
                (statusOrder[second.status] ?? 3) ||
            new Date(first.start_at) - new Date(second.start_at),
    );

    const counts = events.reduce(
        (totals, event) => {
            totals[event.status] = (totals[event.status] ?? 0) + 1;
            totals.all += 1;

            return totals;
        },
        { all: 0 },
    );

    const totalSold = events.reduce(
        (total, event) => total + event.tiket_terjual,
        0,
    );
    const totalRevenue = events.reduce(
        (total, event) => total + event.harga_tiket * event.tiket_terjual,
        0,
    );
    const query = search.trim().toLowerCase();
    const tableQuery = tableSearch.trim().toLowerCase();

    const filteredEvents = events.filter((event) => {
        if (activeTab !== 'all' && event.status !== activeTab) {
            return false;
        }

        return (
            matchesSearch(
                tableQuery,
                event.nama_event,
                event.organisasi,
                event.kategori_event,
            ) &&
            matchesSearch(
                query,
                event.nama_event,
                event.organisasi,
                event.kategori_event,
            )
        );
    });

    return (
        <>
            <Head title="Event Saya" />

            <DashboardLayout
                user={user}
                search={search}
                onSearchChange={setSearch}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-[26px] leading-[34px] font-bold text-[#101828]">
                            Event Saya
                        </h1>
                        <p className="mt-1 text-sm text-[#5B6472]">
                            Event yang kamu buat sebagai panitia. Draft hanya
                            terlihat olehmu sampai dipublikasikan.
                        </p>
                    </div>

                    <Link
                        href={createEventPath}
                        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#006FD6] px-[18px] text-sm font-semibold whitespace-nowrap text-white transition hover:bg-[#00539F]"
                    >
                        <PlusIcon className="h-4 w-4" />
                        Buat Event
                    </Link>
                </div>

                <div className="mt-6 flex flex-col divide-y divide-[#EEF0F3] overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white lg:flex-row lg:divide-x lg:divide-y-0">
                    <SummaryItem
                        label="Event aktif"
                        value={counts.published ?? 0}
                        suffix={`dari ${events.length} event`}
                    />
                    <SummaryItem label="Tiket terjual" value={totalSold} />
                    <SummaryItem
                        label="Pendapatan kotor"
                        value={formatPrice(totalRevenue)}
                    />
                    <SummaryItem
                        label="Menunggu dipublikasikan"
                        value={`${counts.draft ?? 0} draft`}
                    />
                </div>

                <section className="mt-6 overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] px-4 py-2">
                        <div className="flex items-center gap-1 overflow-x-auto">
                            {eventTabs.map((tab) => {
                                const isActive = activeTab === tab.key;

                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        aria-pressed={isActive}
                                        className={`flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3.5 text-sm transition ${
                                            isActive
                                                ? 'border-[#006FD6] font-semibold text-[#00539F]'
                                                : 'border-transparent font-medium text-[#5B6472] hover:text-[#101828]'
                                        }`}
                                    >
                                        {tab.label}
                                        <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-xs font-normal text-[#344054]">
                                            {counts[tab.key] ?? 0}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3 transition focus-within:border-[#006FD6] focus-within:ring-2 focus-within:ring-[#006FD6]/10 sm:w-[240px]">
                            <SearchIcon className="h-4 w-4 shrink-0 text-[#5B6472]" />
                            <span className="sr-only">Cari nama event</span>
                            <input
                                type="search"
                                value={tableSearch}
                                onChange={(event) =>
                                    setTableSearch(event.target.value)
                                }
                                placeholder="Cari nama event"
                                className="w-full min-w-0 bg-transparent text-sm text-[#101828] placeholder:text-[#5B6472] focus:outline-none"
                            />
                        </label>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[980px] table-fixed text-left">
                            <colgroup>
                                <col />
                                <col className="w-[104px]" />
                                <col className="w-[140px]" />
                                <col className="w-[100px]" />
                                <col className="w-[150px]" />
                                <col className="w-[116px]" />
                                <col className="w-[176px]" />
                            </colgroup>
                            <thead className="border-b border-[#E4E7EC] bg-[#F9FAFB]">
                                <tr className="text-[13px] font-medium text-[#5B6472]">
                                    <th className="px-4 py-3 font-medium">
                                        Event
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Kategori
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Jadwal
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Harga
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Terjual / kuota
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Status
                                    </th>
                                    <th className="px-4 py-3 text-right font-medium">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredEvents.length > 0 ? (
                                    filteredEvents.map((event) => {
                                        const soldPercentage = Math.min(
                                            100,
                                            Math.round(
                                                (event.tiket_terjual /
                                                    event.quota_tiket) *
                                                    100,
                                            ),
                                        );
                                        const isSoldOut =
                                            event.tiket_terjual >=
                                            event.quota_tiket;

                                        return (
                                            <tr
                                                key={event.id}
                                                className="border-b border-[#EEF0F3]"
                                            >
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className="h-11 w-11 shrink-0 rounded-lg"
                                                            style={{
                                                                backgroundColor:
                                                                    getCategoryAccent(
                                                                        event.kategori_event,
                                                                    ),
                                                            }}
                                                            aria-hidden="true"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="line-clamp-2 text-sm leading-[1.3] font-semibold text-[#101828]">
                                                                {
                                                                    event.nama_event
                                                                }
                                                            </p>
                                                            <p className="truncate text-[13px] text-[#5B6472]">
                                                                {
                                                                    event.organisasi
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-sm whitespace-nowrap text-[#344054]">
                                                    {event.kategori_event}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="text-sm whitespace-nowrap text-[#344054]">
                                                        {formatEventDateRange(
                                                            event.start_at,
                                                            event.end_at,
                                                        )}
                                                    </p>
                                                    <p className="text-[12px] whitespace-nowrap text-[#5B6472]">
                                                        Tutup reg.{' '}
                                                        {formatEventDateRange(
                                                            event.registration_close_at,
                                                            event.registration_close_at,
                                                        )}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 text-sm whitespace-nowrap text-[#101828]">
                                                    {formatPrice(
                                                        event.harga_tiket,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex flex-col gap-1.5">
                                                        <p className="text-[13px] whitespace-nowrap text-[#101828]">
                                                            <span className="font-semibold">
                                                                {
                                                                    event.tiket_terjual
                                                                }
                                                            </span>
                                                            {` / ${event.quota_tiket}`}
                                                        </p>
                                                        <div className="h-1.5 w-[118px] overflow-hidden rounded-full bg-[#EEF0F3]">
                                                            <div
                                                                className={`h-full rounded-full ${
                                                                    isSoldOut
                                                                        ? 'bg-[#0B2545]'
                                                                        : 'bg-[#006FD6]'
                                                                }`}
                                                                style={{
                                                                    width: `${soldPercentage}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <StatusBadge
                                                        status={event.status}
                                                    />
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Link
                                                            href={eventShow(
                                                                event.id,
                                                            )}
                                                            className={
                                                                secondaryButtonClass
                                                            }
                                                        >
                                                            Kelola
                                                        </Link>
                                                        <Link
                                                            href={editEvent(
                                                                event.id,
                                                            )}
                                                            aria-label={`Edit ${event.nama_event}`}
                                                            title="Edit event"
                                                            className={
                                                                iconButtonClass
                                                            }
                                                        >
                                                            <PencilIcon className="h-4 w-4" />
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            disabled
                                                            aria-label={`Hapus ${event.nama_event}`}
                                                            title="Fitur hapus event belum tersedia"
                                                            className="inline-flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] text-[#98A2B3]"
                                                        >
                                                            <TrashIcon className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-6 py-14 text-center"
                                        >
                                            <p className="text-sm font-semibold text-[#101828]">
                                                {tableQuery || query
                                                    ? 'Tidak ada event yang cocok'
                                                    : 'Belum ada event di tab ini'}
                                            </p>
                                            <p className="mt-1 text-sm text-[#5B6472]">
                                                {tableQuery || query
                                                    ? 'Coba kata kunci lain.'
                                                    : 'Event yang kamu buat sebagai panitia akan tampil di sini.'}
                                            </p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="border-t border-[#EEF0F3] px-4 py-3.5">
                        <p className="text-[13px] text-[#5B6472]">
                            Menampilkan {filteredEvents.length} event
                        </p>
                    </div>
                </section>
            </DashboardLayout>
        </>
    );
}
