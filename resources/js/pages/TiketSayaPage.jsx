import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import CheckPaymentButton from '@/components/CheckPaymentButton';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/components/AuthProvider';
import { ChevronDownIcon, SearchIcon } from '@/components/DashboardIcons';
import {
    formatTicketSchedule,
    getTicketStatus,
    getTicketTab,
    getTickets,
} from '@/lib/dashboard';
import { getCategoryAccent } from '@/lib/event';
import { getOrderHistory } from '@/lib/order';
import { usePaymentStatusCheck } from '@/lib/payment-status';
import { login as loginPage } from '@/routes';
import { index as ordersIndex } from '@/routes/orders';
import { index as ticketsIndex, show as ticketShow } from '@/routes/tickets';

const PAGE_SIZE = 6;

const ticketTabs = [
    { key: 'upcoming', label: 'Akan datang' },
    { key: 'past', label: 'Sudah lewat' },
    { key: 'all', label: 'Semua' },
];

const statusToneClasses = {
    blue: 'bg-[#E8F2FD] text-[#00539F]',
    green: 'bg-[#E7F6EC] text-[#146C2E]',
    slate: 'bg-[#F2F4F7] text-[#475467]',
};

function matchesSearch(query, ...values) {
    if (!query) {
        return true;
    }

    return values.filter(Boolean).join(' ').toLowerCase().includes(query);
}

function StatusBadge({ status }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                statusToneClasses[status.tone] ?? statusToneClasses.slate
            }`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {status.label}
        </span>
    );
}

function EmptyTickets({ hasFilters }) {
    return (
        <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-[#101828]">
                {hasFilters
                    ? 'Tidak ada tiket yang cocok'
                    : 'Belum ada tiket di tab ini'}
            </p>
            <p className="mt-1 text-sm text-[#5B6472]">
                {hasFilters
                    ? 'Coba kata kunci atau filter status lain.'
                    : 'Tiket yang kamu beli akan tampil di sini.'}
            </p>
        </div>
    );
}

export default function TiketSayaPage() {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const [activeTab, setActiveTab] = useState('upcoming');
    const [tableSearch, setTableSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(1);
    const statusCheck = usePaymentStatusCheck();

    const loginPath = loginPage({
        query: { redirect: ticketsIndex().url },
    }).url;

    useEffect(() => {
        if (!user) {
            router.visit(loginPath);
        }
    }, [user, loginPath]);

    useEffect(() => {
        setPage(1);
    }, [activeTab, tableSearch, search, statusFilter]);

    if (!user) {
        return (
            <>
                <Head title="Tiket Saya" />
                <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4">
                    <p className="text-sm text-slate-500">
                        Mengalihkan ke halaman masuk...
                    </p>
                </div>
            </>
        );
    }

    const now = new Date();
    const tickets = getTickets(user.id, now);
    // Tickets appear only once paid; pending orders can be re-checked here.
    const pendingOrders = getOrderHistory(user.id).filter(
        (order) => order.status === 'pending' && order.uuid,
    );
    const globalQuery = search.trim().toLowerCase();
    const tableQuery = tableSearch.trim().toLowerCase();

    const counts = tickets.reduce(
        (totals, ticket) => {
            totals[getTicketTab(ticket, now)] += 1;
            totals.all += 1;

            return totals;
        },
        { upcoming: 0, past: 0, all: 0 },
    );

    const filteredTickets = tickets.filter((ticket) => {
        const status = getTicketStatus(ticket, now);

        if (activeTab !== 'all' && getTicketTab(ticket, now) !== activeTab) {
            return false;
        }

        if (statusFilter !== 'all' && status.label !== statusFilter) {
            return false;
        }

        return (
            matchesSearch(
                tableQuery,
                ticket.kode_tiket,
                ticket.nama_peserta,
                ticket.email_peserta,
                ticket.event.nama_event,
            ) &&
            matchesSearch(
                globalQuery,
                ticket.kode_tiket,
                ticket.nama_peserta,
                ticket.event.nama_event,
            )
        );
    });

    const totalPages = Math.max(
        1,
        Math.ceil(filteredTickets.length / PAGE_SIZE),
    );
    const currentPage = Math.min(page, totalPages);
    const visibleTickets = filteredTickets.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );
    const hasFilters =
        tableQuery !== '' || globalQuery !== '' || statusFilter !== 'all';

    return (
        <>
            <Head title="Tiket Saya" />

            <DashboardLayout
                user={user}
                search={search}
                onSearchChange={setSearch}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-[26px] leading-[34px] font-bold text-[#101828]">
                            Tiket Saya
                        </h1>
                        <p className="mt-1 text-sm text-[#5B6472]">
                            Semua tiket yang telah dibeli. Mohon tunjukkan kode
                            tiket saat check-in.
                        </p>
                    </div>

                    <Link
                        href={ordersIndex().url}
                        className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-[18px] text-sm font-semibold text-[#101828] transition hover:bg-[#F9FAFB]"
                    >
                        Lihat riwayat pesanan
                    </Link>
                </div>

                {pendingOrders.length > 0 && (
                    <section
                        aria-label="Pesanan menunggu pembayaran"
                        className="mt-6 rounded-xl border border-[#FCD9A0] bg-[#FFF8EB] px-5 py-4"
                    >
                        <p className="text-sm font-semibold text-[#6B3A00]">
                            {pendingOrders.length} pesanan menunggu pembayaran
                        </p>
                        <p className="mt-0.5 text-sm text-[#6B3A00]">
                            Sudah membayar tapi tiket belum muncul? Cek status
                            pembayarannya ke DOKU.
                        </p>
                        <ul className="mt-3 divide-y divide-[#FCD9A0]">
                            {pendingOrders.map((order) => (
                                <li
                                    key={order.uuid}
                                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-[#101828]">
                                            {order.event.nama_event}
                                        </p>
                                        <p className="text-[13px] text-[#5B6472]">
                                            {order.id}
                                        </p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5">
                                        <CheckPaymentButton
                                            order={order}
                                            statusCheck={statusCheck}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section className="mt-6 overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] px-4 py-2">
                        <div className="flex items-center gap-1">
                            {ticketTabs.map((tab) => {
                                const isActive = activeTab === tab.key;

                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        aria-pressed={isActive}
                                        className={`flex h-11 items-center gap-1.5 border-b-2 px-3.5 text-sm transition ${
                                            isActive
                                                ? 'border-[#006FD6] font-semibold text-[#00539F]'
                                                : 'border-transparent font-medium text-[#5B6472] hover:text-[#101828]'
                                        }`}
                                    >
                                        {tab.label}
                                        <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-xs font-normal text-[#344054]">
                                            {counts[tab.key]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3 transition focus-within:border-[#006FD6] focus-within:ring-2 focus-within:ring-[#006FD6]/10 sm:w-[240px]">
                                <SearchIcon className="h-4 w-4 shrink-0 text-[#5B6472]" />
                                <span className="sr-only">
                                    Cari kode / nama peserta
                                </span>
                                <input
                                    type="search"
                                    value={tableSearch}
                                    onChange={(event) =>
                                        setTableSearch(event.target.value)
                                    }
                                    placeholder="Cari kode / nama peserta"
                                    className="w-full min-w-0 bg-transparent text-sm text-[#101828] placeholder:text-[#5B6472] focus:outline-none"
                                />
                            </label>

                            <div className="relative">
                                <select
                                    value={statusFilter}
                                    onChange={(event) =>
                                        setStatusFilter(event.target.value)
                                    }
                                    aria-label="Filter status tiket"
                                    className="h-10 w-full appearance-none rounded-lg border border-[#D0D5DD] bg-white pr-9 pl-3 text-sm text-[#101828] transition focus:border-[#006FD6] focus:ring-2 focus:ring-[#006FD6]/10 focus:outline-none sm:w-auto"
                                >
                                    <option value="all">Semua status</option>
                                    <option value="Aktif">Aktif</option>
                                    <option value="Berlangsung">
                                        Berlangsung
                                    </option>
                                    <option value="Selesai">Selesai</option>
                                </select>
                                <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#5B6472]" />
                            </div>
                        </div>
                    </div>

                    {visibleTickets.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[920px] table-fixed text-left">
                                <colgroup>
                                    <col className="w-[150px]" />
                                    <col />
                                    <col className="w-[210px]" />
                                    <col className="w-[150px]" />
                                    <col className="w-[110px]" />
                                    <col className="w-[120px]" />
                                    <col className="w-[124px]" />
                                </colgroup>
                                <thead className="border-b border-[#E4E7EC] bg-[#F9FAFB]">
                                    <tr className="text-[13px] font-medium text-[#5B6472]">
                                        <th className="px-4 py-3 font-medium">
                                            Kode tiket
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Event
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Peserta
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Jadwal
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Status
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            E-tiket
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleTickets.map((ticket) => {
                                        const status = getTicketStatus(
                                            ticket,
                                            now,
                                        );
                                        const isDelivered =
                                            ticket.status_etiket === 'terkirim';

                                        return (
                                            <tr
                                                key={ticket.kode_tiket}
                                                className="border-b border-[#EEF0F3]"
                                            >
                                                <td className="px-4 py-3.5 text-[13px] whitespace-nowrap text-[#101828]">
                                                    <Link
                                                        href={ticketShow(
                                                            ticket.kode_tiket,
                                                        )}
                                                        className="font-semibold text-blue-700 hover:underline"
                                                    >
                                                        {ticket.kode_tiket}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className="h-9 w-9 shrink-0 rounded-lg"
                                                            style={{
                                                                backgroundColor:
                                                                    getCategoryAccent(
                                                                        ticket
                                                                            .event
                                                                            .kategori_event,
                                                                    ),
                                                            }}
                                                            aria-hidden="true"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="line-clamp-2 text-sm leading-[1.3] font-semibold text-[#101828]">
                                                                {
                                                                    ticket.event
                                                                        .nama_event
                                                                }
                                                            </p>
                                                            <p className="truncate text-[13px] text-[#5B6472]">
                                                                {
                                                                    ticket.event
                                                                        .lokasi
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="truncate text-sm text-[#101828]">
                                                        {ticket.nama_peserta}
                                                    </p>
                                                    <p className="truncate text-[13px] text-[#5B6472]">
                                                        {ticket.email_peserta}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 text-sm whitespace-nowrap text-[#344054]">
                                                    {formatTicketSchedule(
                                                        ticket.event.start_at,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <StatusBadge
                                                        status={status}
                                                    />
                                                </td>
                                                <td
                                                    className={`px-4 py-3.5 text-[13px] whitespace-nowrap ${
                                                        isDelivered
                                                            ? 'text-[#146C2E]'
                                                            : 'text-[#8A4B00]'
                                                    }`}
                                                >
                                                    {isDelivered
                                                        ? 'Terkirim'
                                                        : 'Belum terkirim'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    <Link
                                                        href={ticketShow(
                                                            ticket.kode_tiket,
                                                        )}
                                                        className="inline-flex h-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#101828] transition hover:bg-[#F9FAFB]"
                                                    >
                                                        Lihat tiket
                                                    </Link>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <EmptyTickets hasFilters={hasFilters} />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                        <p className="text-[13px] text-[#5B6472]">
                            Menampilkan {visibleTickets.length} dari{' '}
                            {filteredTickets.length} tiket
                        </p>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() =>
                                    setPage(Math.max(1, currentPage - 1))
                                }
                                disabled={currentPage === 1}
                                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white px-3 text-[13px] text-[#5B6472] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:text-[#98A2B3]"
                            >
                                Sebelumnya
                            </button>

                            {Array.from({ length: totalPages }, (_, index) => {
                                const pageNumber = index + 1;
                                const isCurrent = pageNumber === currentPage;

                                return (
                                    <button
                                        key={pageNumber}
                                        type="button"
                                        onClick={() => setPage(pageNumber)}
                                        aria-current={
                                            isCurrent ? 'page' : undefined
                                        }
                                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-[13px] transition ${
                                            isCurrent
                                                ? 'bg-[#E8F2FD] font-semibold text-[#00539F]'
                                                : 'border border-[#E4E7EC] bg-white text-[#5B6472] hover:bg-[#F9FAFB]'
                                        }`}
                                    >
                                        {pageNumber}
                                    </button>
                                );
                            })}

                            <button
                                type="button"
                                onClick={() =>
                                    setPage(
                                        Math.min(totalPages, currentPage + 1),
                                    )
                                }
                                disabled={currentPage === totalPages}
                                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white px-3 text-[13px] text-[#5B6472] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:text-[#98A2B3]"
                            >
                                Berikutnya
                            </button>
                        </div>
                    </div>
                </section>
            </DashboardLayout>
        </>
    );
}
