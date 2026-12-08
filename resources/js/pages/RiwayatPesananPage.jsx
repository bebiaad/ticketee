import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/components/AuthProvider';
import CheckPaymentButton from '@/components/CheckPaymentButton';
import { AlertIcon } from '@/components/DashboardIcons';
import { formatPrice } from '@/lib/event';
import { formatOrderTime, formatPaidAt, getOrderHistory } from '@/lib/order';
import { usePaymentStatusCheck } from '@/lib/payment-status';
import { login as loginPage } from '@/routes';
import {
    payment as eventPayment,
    show as eventShow,
    success as eventSuccess,
} from '@/routes/events';
import { index as ordersIndex } from '@/routes/orders';
import { index as ticketsIndex } from '@/routes/tickets';

const orderTabs = [
    { key: 'all', label: 'Semua' },
    { key: 'pending', label: 'Pending' },
    { key: 'sukses', label: 'Sukses' },
    { key: 'gagal', label: 'Gagal' },
];

const statusStyles = {
    pending: { label: 'Pending', className: 'bg-[#FFF4E0] text-[#8A4B00]' },
    sukses: { label: 'Sukses', className: 'bg-[#E7F6EC] text-[#146C2E]' },
    gagal: { label: 'Gagal', className: 'bg-[#FDECEC] text-[#B42318]' },
};

const primaryButtonClass =
    'inline-flex h-9 items-center justify-center rounded-lg bg-[#006FD6] px-3.5 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#00539F]';

const secondaryButtonClass =
    'inline-flex h-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#101828] transition hover:bg-[#F9FAFB]';

function StatusBadge({ status }) {
    const style = statusStyles[status] ?? statusStyles.pending;

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${style.className}`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {style.label}
        </span>
    );
}

function canPay(order, now = Date.now()) {
    return order.status === 'pending' && Date.parse(order.payment_due_at) > now;
}

function getOrderNote(order) {
    if (order.status === 'pending') {
        return canPay(order)
            ? `Batas bayar ${formatOrderTime(order.payment_due_at)}`
            : 'Batas pembayaran berakhir';
    }

    if (order.status === 'gagal') {
        return 'Pembayaran gagal atau dibatalkan';
    }

    if (order.total === 0) {
        return 'Tanpa pembayaran';
    }

    return `Dibayar ${formatOrderTime(order.paid_at)}`;
}

function OrderAction({ order }) {
    if (canPay(order)) {
        return (
            <Link
                href={eventPayment(
                    { event: order.id_event },
                    { query: { order: order.id, dashboard: 1 } },
                )}
                className={primaryButtonClass}
            >
                Bayar sekarang
            </Link>
        );
    }

    if (order.status === 'gagal' || order.status === 'pending') {
        return (
            <Link
                href={eventShow(order.id_event)}
                className={secondaryButtonClass}
            >
                Pesan ulang
            </Link>
        );
    }

    if (order.tickets?.length) {
        return (
            <Link
                href={eventSuccess(order.id_event, {
                    query: { order: order.id, dashboard: 1 },
                })}
                className={secondaryButtonClass}
            >
                Detail pembayaran
            </Link>
        );
    }

    return (
        <Link href={ticketsIndex()} className={secondaryButtonClass}>
            Lihat tiket
        </Link>
    );
}

function matchesSearch(query, ...values) {
    if (!query) {
        return true;
    }

    return values.filter(Boolean).join(' ').toLowerCase().includes(query);
}

export default function RiwayatPesananPage() {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const [activeTab, setActiveTab] = useState('all');
    const statusCheck = usePaymentStatusCheck();

    const loginPath = loginPage({
        query: { redirect: ordersIndex().url },
    }).url;

    useEffect(() => {
        if (!user) {
            router.visit(loginPath);
        }
    }, [user, loginPath]);

    if (!user) {
        return (
            <>
                <Head title="Riwayat Pesanan" />
                <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4">
                    <p className="text-sm text-slate-500">
                        Mengalihkan ke halaman masuk...
                    </p>
                </div>
            </>
        );
    }

    const orders = getOrderHistory(user.id);
    const query = search.trim().toLowerCase();

    const filteredOrders = orders.filter((order) => {
        if (activeTab !== 'all' && order.status !== activeTab) {
            return false;
        }

        return matchesSearch(
            query,
            order.id,
            order.event.nama_event,
            order.event.lokasi,
        );
    });

    const pendingOrders = orders
        .filter((order) => canPay(order))
        .sort(
            (first, second) =>
                new Date(first.payment_due_at) -
                new Date(second.payment_due_at),
        );
    const nextPendingOrder = pendingOrders[0] ?? null;

    return (
        <>
            <Head title="Riwayat Pesanan" />

            <DashboardLayout
                user={user}
                search={search}
                onSearchChange={setSearch}
            >
                <div>
                    <h1 className="text-[26px] leading-[34px] font-bold text-[#101828]">
                        Riwayat Pesanan
                    </h1>
                    <p className="mt-1 text-sm text-[#5B6472]">
                        Setiap pembelian tiket tercatat di sini. Pesanan yang
                        belum dibayar akan batal otomatis setelah batas waktu.
                    </p>
                </div>

                {nextPendingOrder && (
                    <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-[#FCD9A0] bg-[#FFF8EB] px-5 py-4">
                        <AlertIcon className="h-5 w-5 shrink-0 text-[#8A4B00]" />
                        <p className="min-w-0 flex-1 text-sm text-[#6B3A00]">
                            <span className="font-semibold">
                                {pendingOrders.length} pesanan menunggu
                                pembayaran.
                            </span>{' '}
                            Selesaikan sebelum{' '}
                            {formatPaidAt(nextPendingOrder.payment_due_at)} agar
                            tiket {nextPendingOrder.event.nama_event} tidak
                            hangus.
                        </p>
                        <Link
                            href={eventPayment(
                                { event: nextPendingOrder.id_event },
                                {
                                    query: {
                                        order: nextPendingOrder.id,
                                        dashboard: 1,
                                    },
                                },
                            )}
                            className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-[#006FD6] px-[18px] text-sm font-semibold whitespace-nowrap text-white transition hover:bg-[#00539F]"
                        >
                            Bayar sekarang
                        </Link>
                    </div>
                )}

                <section className="mt-6 overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white">
                    <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E4E7EC] px-4 pt-2">
                        {orderTabs.map((tab) => {
                            const isActive = activeTab === tab.key;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    aria-pressed={isActive}
                                    className={`flex h-11 shrink-0 items-center border-b-2 px-3.5 text-sm transition ${
                                        isActive
                                            ? 'border-[#006FD6] font-semibold text-[#00539F]'
                                            : 'border-transparent font-medium text-[#5B6472] hover:text-[#101828]'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[980px] table-fixed text-left">
                            <colgroup>
                                <col className="w-[150px]" />
                                <col />
                                <col className="w-[96px]" />
                                <col className="w-[116px]" />
                                <col className="w-[110px]" />
                                <col className="w-[190px]" />
                                <col className="w-[210px]" />
                            </colgroup>
                            <thead className="border-b border-[#E4E7EC] bg-[#F9FAFB]">
                                <tr className="text-[13px] font-medium text-[#5B6472]">
                                    <th className="px-4 py-3 font-medium">
                                        No. pesanan
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Event
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Jumlah
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Total
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Status
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Tanggal
                                    </th>
                                    <th className="px-4 py-3 text-right font-medium">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredOrders.length > 0 ? (
                                    filteredOrders.map((order) => (
                                        <tr
                                            key={order.id}
                                            className="border-b border-[#EEF0F3]"
                                        >
                                            <td className="px-4 py-3.5 text-[13px] whitespace-nowrap text-[#101828]">
                                                {order.id}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="line-clamp-2 text-sm leading-[1.3] font-semibold text-[#101828]">
                                                    {order.event.nama_event}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-sm whitespace-nowrap text-[#101828]">
                                                {order.quantity} tiket
                                            </td>
                                            <td className="px-4 py-3.5 text-sm font-semibold whitespace-nowrap text-[#101828]">
                                                {formatPrice(order.total)}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <StatusBadge
                                                    status={order.status}
                                                />
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="text-[13px] whitespace-nowrap text-[#344054]">
                                                    {formatPaidAt(
                                                        order.created_at,
                                                    )}
                                                </p>
                                                <p className="text-[13px] whitespace-nowrap text-[#5B6472]">
                                                    {getOrderNote(order)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                <div className="flex flex-col items-end gap-2">
                                                    <OrderAction
                                                        order={order}
                                                    />
                                                    {order.status ===
                                                        'pending' &&
                                                        order.uuid && (
                                                            <CheckPaymentButton
                                                                order={order}
                                                                statusCheck={
                                                                    statusCheck
                                                                }
                                                            />
                                                        )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-6 py-14 text-center"
                                        >
                                            <p className="text-sm font-semibold text-[#101828]">
                                                {query
                                                    ? 'Tidak ada pesanan yang cocok'
                                                    : 'Belum ada pesanan di tab ini'}
                                            </p>
                                            <p className="mt-1 text-sm text-[#5B6472]">
                                                {query
                                                    ? 'Coba kata kunci lain.'
                                                    : 'Pesanan tiket yang kamu buat akan tampil di sini.'}
                                            </p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="px-4 py-3.5">
                        <p className="text-[13px] text-[#5B6472]">
                            Menampilkan {filteredOrders.length} pesanan
                        </p>
                    </div>
                </section>
            </DashboardLayout>
        </>
    );
}
