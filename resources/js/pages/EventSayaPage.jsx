import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/components/AuthProvider';
import {
    PencilIcon,
    PlusIcon,
    SearchIcon,
    TrashIcon,
} from '@/components/DashboardIcons';
import {
    formatEventDateRange,
    getMonthlyTicketSales,
    getOwnedEvents,
} from '@/lib/dashboard';
import {
    EVENT_STATUS,
    canDeleteEvent,
    formatPrice,
    getCategoryAccent,
} from '@/lib/event';
import { login as loginPage } from '@/routes';
import {
    create as createEvent,
    destroy as destroyEvent,
    edit as editEvent,
    mine as eventsMine,
    manage as manageEvent,
} from '@/routes/events';

// Tabs, badges and order follow event.display_status (Event::displayStatus()).
const eventTabs = [
    { key: 'all', label: 'Semua' },
    { key: EVENT_STATUS.PUBLISHED, label: 'Published' },
    { key: EVENT_STATUS.REGISTRATION_CLOSED, label: 'Registrasi ditutup' },
    { key: EVENT_STATUS.ONGOING, label: 'Berlangsung' },
    { key: EVENT_STATUS.DRAFT, label: 'Draft' },
    { key: EVENT_STATUS.FINISHED, label: 'Selesai' },
];

const statusOrder = {
    [EVENT_STATUS.ONGOING]: 0,
    [EVENT_STATUS.PUBLISHED]: 1,
    [EVENT_STATUS.REGISTRATION_CLOSED]: 2,
    [EVENT_STATUS.DRAFT]: 3,
    [EVENT_STATUS.FINISHED]: 4,
};

const statusStyles = {
    [EVENT_STATUS.PUBLISHED]: 'bg-[#E7F6EC] text-[#146C2E]',
    [EVENT_STATUS.ONGOING]: 'bg-[#E0F0FF] text-[#00539F]',
    [EVENT_STATUS.REGISTRATION_CLOSED]: 'bg-[#FFF4E5] text-[#93370D]',
    [EVENT_STATUS.DRAFT]: 'bg-[#F2F4F7] text-[#475467]',
    [EVENT_STATUS.FINISHED]: 'bg-[#0B2545] text-white',
};

const secondaryButtonClass =
    'inline-flex h-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#101828] transition hover:bg-[#F9FAFB]';

const iconButtonClass =
    'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#344054] transition hover:bg-[#F9FAFB]';

function StatusBadge({ status }) {
    const className = statusStyles[status] ?? statusStyles[EVENT_STATUS.DRAFT];
    const isFinished = status === EVENT_STATUS.FINISHED;

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${isFinished ? 'bg-white' : 'bg-current'}`}
            />
            {status}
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

const chartTickSteps = 2;

function SalesBarChart({ data }) {
    const maxValue = Math.max(1, ...data.map((item) => item.value));
    const ticks = Array.from(
        { length: chartTickSteps },
        (_, index) => (maxValue * (chartTickSteps - index)) / chartTickSteps,
    );

    return (
        <div className="flex h-[240px] flex-col">
            <p className="text-sm font-semibold text-[#101828]">
                Penjualan tiket
            </p>
            <div className="mt-4 flex flex-1 flex-col justify-end">
                <div className="relative flex flex-1 items-end gap-4 border-b border-dashed border-[#DDDDDD]">
                    {ticks.map((tick, index) => (
                        <span
                            key={index}
                            className="absolute left-0 text-xs text-[#616161]"
                            style={{
                                bottom: `${(tick / maxValue) * 100}%`,
                            }}
                        >
                            {Math.round(tick)}
                        </span>
                    ))}
                    <div className="flex h-full w-full items-end justify-around pl-8">
                        {data.map((item) => (
                            <div
                                key={item.monthKey}
                                className="flex h-full w-1/12 items-end justify-center"
                                title={`${item.label}: ${item.value} tiket`}
                            >
                                <div
                                    className="w-2/5 rounded-sm bg-[#006FD6] opacity-80"
                                    style={{
                                        height: `${(item.value / maxValue) * 100}%`,
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex justify-around pt-2 pl-8">
                    {data.map((item) => (
                        <span
                            key={item.monthKey}
                            className="w-1/12 text-center text-xs text-[#616161]"
                        >
                            {item.label}
                        </span>
                    ))}
                </div>
            </div>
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
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [deleteError, setDeleteError] = useState('');
    const deleteDialog = useRef(null);

    function confirmDelete() {
        if (!canDeleteEvent(selectedEvent)) {
            setDeleteError(
                'Event hanya bisa dihapus jika masih draft atau sudah selesai.',
            );
            return;
        }
        router.delete(destroyEvent(selectedEvent.id).url, {
            preserveScroll: true,
            onSuccess: () => deleteDialog.current.close(),
            onError: (errors) =>
                setDeleteError(
                    Object.values(errors)[0] ?? 'Event gagal dihapus.',
                ),
        });
    }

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
            (statusOrder[first.display_status] ?? 5) -
                (statusOrder[second.display_status] ?? 5) ||
            new Date(first.start_at) - new Date(second.start_at),
    );

    const counts = events.reduce(
        (totals, event) => {
            totals[event.display_status] =
                (totals[event.display_status] ?? 0) + 1;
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
    const monthlyTicketSales = getMonthlyTicketSales(
        events.map((event) => event.id),
    );

    const filteredEvents = events.filter((event) => {
        if (activeTab !== 'all' && event.display_status !== activeTab) {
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

                <div className="mt-6 w-full overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white p-4">
                    <SalesBarChart data={monthlyTicketSales} />
                </div>

                <div className="mt-6 flex flex-col divide-y divide-[#EEF0F3] overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white lg:flex-row lg:divide-x lg:divide-y-0">
                    <SummaryItem
                        label="Event aktif"
                        value={
                            (counts[EVENT_STATUS.PUBLISHED] ?? 0) +
                            (counts[EVENT_STATUS.REGISTRATION_CLOSED] ?? 0) +
                            (counts[EVENT_STATUS.ONGOING] ?? 0)
                        }
                        suffix={`dari ${events.length} event`}
                    />
                    <SummaryItem label="Tiket terjual" value={totalSold} />
                    <SummaryItem
                        label="Pendapatan kotor"
                        value={formatPrice(totalRevenue)}
                    />
                    <SummaryItem
                        label="Menunggu dipublikasikan"
                        value={`${counts[EVENT_STATUS.DRAFT] ?? 0} draft`}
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
                                                        status={
                                                            event.display_status
                                                        }
                                                    />
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Link
                                                            href={manageEvent(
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
                                                        {canDeleteEvent(
                                                            event,
                                                        ) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedEvent(
                                                                        event,
                                                                    );
                                                                    setDeleteError(
                                                                        '',
                                                                    );
                                                                    deleteDialog.current.showModal();
                                                                }}
                                                                aria-label={`Hapus ${event.nama_event}`}
                                                                title="Hapus event"
                                                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-red-700"
                                                            >
                                                                <TrashIcon className="h-4 w-4" />
                                                            </button>
                                                        )}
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
                <dialog
                    ref={deleteDialog}
                    aria-labelledby="delete-event-title"
                    onClose={() => setSelectedEvent(null)}
                    className="m-auto w-[calc(100%-2rem)] max-w-[480px] rounded-2xl bg-white p-6 shadow-xl backdrop:bg-slate-900/45"
                >
                    <div className="mb-4 inline-flex rounded-full bg-red-100 p-3 text-red-700">
                        <TrashIcon className="size-5" />
                    </div>
                    <h2 id="delete-event-title" className="text-lg font-bold">
                        Hapus event ini?
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Event beserta poster dan pengaturannya akan dihapus
                        permanen.
                    </p>
                    <div className="my-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                        <p className="font-semibold">
                            {selectedEvent?.nama_event}
                        </p>
                        <p>{selectedEvent?.organisasi}</p>
                    </div>
                    <p className="text-sm text-slate-600">
                        Hanya event draft atau yang sudah selesai yang bisa
                        dihapus, dan event yang sudah memiliki pesanan tetap
                        disimpan agar riwayat pesanan peserta tidak hilang.
                    </p>
                    {deleteError && (
                        <p role="alert" className="mt-2 text-sm text-red-700">
                            {deleteError}
                        </p>
                    )}
                    <div className="mt-4 flex justify-end gap-3">
                        <button
                            type="button"
                            className={secondaryButtonClass}
                            onClick={() => deleteDialog.current.close()}
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white"
                            onClick={confirmDelete}
                        >
                            Hapus event
                        </button>
                    </div>
                </dialog>
            </DashboardLayout>
        </>
    );
}