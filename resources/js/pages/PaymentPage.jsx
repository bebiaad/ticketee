import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import CheckoutStepper from '@/components/CheckoutStepper';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import OrganizerLayout, {
    organizerPanel,
    organizerPrimary,
} from '@/components/OrganizerLayout';
import { formatPrice } from '@/lib/event';
import { formatPaidAt, getOrderById } from '@/lib/order';
import {
    PAYMENT_POLL_INTERVAL_MS,
    PAYMENT_POLL_LIMIT_MS,
    describePaymentStatus,
    fetchPaymentStatus,
    isFailedOrExpired,
    isPaid,
    paymentStatusToneClasses,
} from '@/lib/payment-status';
import { getEvents } from '@/lib/organizer-events';
import { login } from '@/routes';
import { cancel as cancelCheckout } from '@/actions/App/Http/Controllers/CheckoutController';
import { index as events, payment, show, success } from '@/routes/events';
import { index as orders } from '@/routes/orders';

export default function PaymentPage({
    eventId,
    orderId,
    order: serverOrder = null,
    dashboard = false,
    pendingPayment = false,
    pollUrl = null,
    requiresLogin = false,
}) {
    const { user } = useAuth();
    const url = payment(eventId, {
        query: { order: orderId, dashboard: dashboard ? 1 : undefined },
    }).url;
    const loginUrl = login({ query: { redirect: url } }).url;

    useEffect(() => {
        if (!dashboard && !user && !requiresLogin) router.visit(loginUrl);
    }, [dashboard, user, loginUrl, requiresLogin]);

    if (dashboard) {
        return (
            <OrganizerLayout title="Pembayaran" url={url}>
                {(account) => (
                    <PaymentContent
                        key={account.id + orderId}
                        user={account}
                        eventId={eventId}
                        orderId={orderId}
                        serverOrder={serverOrder}
                        pendingPayment={pendingPayment}
                        pollUrl={pollUrl}
                        dashboard
                    />
                )}
            </OrganizerLayout>
        );
    }

    return (
        <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
            <Head title="Pembayaran" />
            <Navbar />
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
                {user ? (
                    <PaymentContent
                        key={user.id + orderId}
                        user={user}
                        eventId={eventId}
                        orderId={orderId}
                        serverOrder={serverOrder}
                        pendingPayment={pendingPayment}
                        pollUrl={pollUrl}
                    />
                ) : requiresLogin && serverOrder ? (
                    <GuestPendingPayment
                        eventId={eventId}
                        orderId={orderId}
                        order={serverOrder}
                        loginUrl={loginUrl}
                    />
                ) : (
                    <p>Mengalihkan ke halaman masuk...</p>
                )}
            </main>
            <Footer />
        </div>
    );
}

function GuestPendingPayment({ eventId, orderId, order, loginUrl }) {
    const event = getEvents().find((item) => item.id === eventId);

    return (
        <section className={organizerPanel + ' mx-auto max-w-lg space-y-4'}>
            <h1 className="text-xl font-bold">Pembayaran diproses</h1>
            <p className="text-sm text-slate-600">
                Pesanan {orderId}
                {event ? ` untuk ${event.nama_event}` : ''} menunggu konfirmasi
                dari DOKU. Masuk ke akun pemilik pesanan untuk melihat detail
                lengkap.
            </p>
            <p className="text-sm text-slate-700">
                Total:{' '}
                <span className="font-semibold">
                    {formatPrice(order.total)}
                </span>
            </p>
            <Link
                href={loginUrl}
                className={organizerPrimary + ' inline-flex justify-center'}
            >
                Masuk untuk melihat detail
            </Link>
        </section>
    );
}

function PaymentContent({
    user,
    eventId,
    orderId,
    serverOrder,
    pendingPayment,
    pollUrl,
    dashboard,
}) {
    const [error, setError] = useState('');
    const [order, setOrder] = useState(
        () => serverOrder ?? getOrderById(orderId),
    );
    const event = getEvents().find((item) => item.id === eventId);
    const destination = success(eventId, {
        query: { order: orderId, dashboard: dashboard ? 1 : undefined },
    });
    const back = dashboard ? orders() : event ? show(eventId) : events();
    const available =
        event && order?.id_user === user.id && order.event_id === eventId;

    useEffect(() => {
        if (serverOrder) {
            setOrder(serverOrder);
        }
    }, [serverOrder]);

    const [dokuStatus, setDokuStatus] = useState(null);
    const [checking, setChecking] = useState(false);
    const [checkError, setCheckError] = useState('');
    const [pollTimedOut, setPollTimedOut] = useState(false);
    const inFlight = useRef(false);
    const canCheck = Boolean(pollUrl && order?.uuid);
    const finished =
        isPaid(order) ||
        isFailedOrExpired(order) ||
        dokuStatus === 'FAILED' ||
        dokuStatus === 'EXPIRED';

    // Asks the server to check DOKU's Check Status API (the webhook never
    // reaches localhost). Paid orders move on to the success page.
    async function checkStatus() {
        if (!canCheck || inFlight.current) return;

        inFlight.current = true;
        setChecking(true);

        try {
            const payload = await fetchPaymentStatus(order.uuid);
            setCheckError('');

            if (payload?.order) {
                setOrder(payload.order);
            }

            if (payload?.doku_status) {
                setDokuStatus(payload.doku_status);
            }

            if (isPaid(payload?.order)) {
                router.visit(destination);
            }
        } catch {
            setCheckError(
                'Status pembayaran gagal dicek. Coba lagi sebentar lagi.',
            );
        } finally {
            inFlight.current = false;
            setChecking(false);
        }
    }

    const checkStatusRef = useRef(checkStatus);

    useEffect(() => {
        checkStatusRef.current = checkStatus;
    });

    // Auto-check every 5 seconds while pending; stop once the payment
    // succeeded, failed or expired, or after 10 minutes.
    const polling = canCheck && !finished && !pollTimedOut;

    useEffect(() => {
        if (!polling) return undefined;

        const startedAt = Date.now();
        const timer = window.setInterval(() => {
            if (Date.now() - startedAt >= PAYMENT_POLL_LIMIT_MS) {
                window.clearInterval(timer);
                setPollTimedOut(true);
                return;
            }

            void checkStatusRef.current();
        }, PAYMENT_POLL_INTERVAL_MS);

        return () => window.clearInterval(timer);
    }, [polling]);

    function resumePayment() {
        if (order?.doku_payment_url) {
            window.location.assign(order.doku_payment_url);
            return;
        }

        setError('Sesi pembayaran DOKU tidak tersedia. Buat pesanan baru.');
    }

    function cancel() {
        if (!window.confirm('Batalkan pesanan ini?')) return;

        router.post(
            cancelCheckout.url(eventId, { query: { order: orderId } }),
            {},
            {
                onError: () => setError('Pesanan ini tidak dapat dibatalkan.'),
            },
        );
    }

    if (
        !available ||
        (order.status !== 'pending' &&
            order.payment_status !== 'pending_payment')
    ) {
        const paid = available && isPaid(order);
        const failed = available && isFailedOrExpired(order);

        return (
            <section className={organizerPanel + ' space-y-3'}>
                <h1
                    role="status"
                    className={
                        'text-xl font-bold ' +
                        (paid
                            ? paymentStatusToneClasses.success
                            : failed
                              ? paymentStatusToneClasses.error
                              : '')
                    }
                >
                    {paid
                        ? 'Pembayaran berhasil'
                        : failed
                          ? 'Pembayaran gagal/kedaluwarsa'
                          : 'Pembayaran tidak tersedia'}
                </h1>
                {failed && (
                    <p className="text-sm text-slate-600">
                        Pesanan {order.id} tidak dibayar sampai batas waktu atau
                        dibatalkan. Silakan pesan ulang tiketnya.
                    </p>
                )}
                <Link
                    className="inline-block text-blue-700"
                    href={paid ? destination : back}
                >
                    {paid ? 'Lihat pesanan' : 'Kembali'}
                </Link>
            </section>
        );
    }

    const expired =
        !Number.isFinite(Date.parse(order.payment_due_at)) ||
        Date.parse(order.payment_due_at) <= Date.now();
    const statusMessage = describePaymentStatus(order, dokuStatus);
    const participants = order.tickets ?? [
        { name: user.nama, email: user.email },
    ];

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p>
                    <Link className="text-blue-700" href={back}>
                        {dashboard ? 'Riwayat Pesanan' : event.nama_event}
                    </Link>{' '}
                    / Pembayaran
                </p>
                {!dashboard && <CheckoutStepper currentStep={3} />}
            </div>
            <header>
                <h1 className="text-[26px] font-bold">Pembayaran</h1>
                <p className="text-sm text-slate-600">
                    {pendingPayment
                        ? 'Menunggu konfirmasi pembayaran dari DOKU. Status dicek otomatis setiap 5 detik.'
                        : 'Pembayaran melalui DOKU Checkout (Virtual Account, e-Wallet, dan lainnya).'}
                </p>
            </header>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,30%)]">
                <div className="min-w-0 space-y-5">
                    <section className={organizerPanel}>
                        <h2 className="font-bold">
                            Bayar melalui DOKU Checkout
                        </h2>
                        <div className="mt-4 flex flex-wrap items-center gap-5">
                            <div
                                className="grid size-[175px] shrink-0 place-items-center rounded-xl border-4 border-dashed border-slate-300 bg-slate-50 text-center font-bold text-slate-700"
                                aria-label="Panel pembayaran DOKU"
                            >
                                DOKU Checkout
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm text-slate-600">
                                    Total yang harus dibayar
                                </p>
                                <p className="text-2xl font-bold">
                                    {formatPrice(order.total)}
                                </p>
                                <p className="mt-2 text-sm text-slate-600">
                                    Pembayaran melalui DOKU Checkout (Virtual
                                    Account, e-Wallet, dan lainnya). Setelah
                                    berhasil, e-tiket terbit otomatis.
                                </p>
                            </div>
                        </div>
                    </section>
                    <section className={organizerPanel}>
                        <h2 className="mb-3 font-bold">Data peserta</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {participants.map((person, index) => (
                                <div
                                    key={index}
                                    className="min-w-0 rounded-lg border border-slate-200 p-3 text-sm break-words"
                                >
                                    <p className="text-xs text-slate-600">
                                        Tiket {index + 1}
                                    </p>
                                    <p className="font-semibold">
                                        {person.name}
                                    </p>
                                    <p>{person.email}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
                <aside className="space-y-4">
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        {expired
                            ? 'Batas pembayaran sudah berakhir.'
                            : 'Bayar sebelum ' +
                              formatPaidAt(order.payment_due_at)}
                    </p>
                    <section className={organizerPanel + ' space-y-3 text-sm'}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-bold">Ringkasan pesanan</h2>
                            <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-900">
                                Pending
                            </span>
                        </div>
                        <p className="font-semibold">{event.nama_event}</p>
                        <p className="flex justify-between gap-2">
                            <span>No. pesanan</span>
                            <span>{order.id}</span>
                        </p>
                        <p className="flex justify-between gap-2">
                            <span>Jumlah tiket</span>
                            <span>{order.quantity}</span>
                        </p>
                        <p className="flex justify-between gap-2 border-t border-slate-200 pt-3 font-bold">
                            <span>Total</span>
                            <span>{formatPrice(order.total)}</span>
                        </p>
                        {error && (
                            <p role="alert" className="text-red-700">
                                {error}
                            </p>
                        )}
                        <button
                            type="button"
                            disabled={expired || !order.doku_payment_url}
                            onClick={resumePayment}
                            className={organizerPrimary + ' w-full'}
                        >
                            {pendingPayment
                                ? 'Lanjut bayar di DOKU'
                                : 'Bayar dengan DOKU'}
                        </button>
                        {canCheck && (
                            <div className="space-y-2 border-t border-slate-200 pt-3">
                                <p
                                    role="status"
                                    aria-live="polite"
                                    className={
                                        'font-semibold ' +
                                        paymentStatusToneClasses[
                                            statusMessage.tone
                                        ]
                                    }
                                >
                                    {statusMessage.message}
                                </p>
                                {pollTimedOut && !finished && (
                                    <p className="text-slate-600">
                                        Pengecekan otomatis berhenti setelah 10
                                        menit. Tekan tombol di bawah setelah
                                        membayar.
                                    </p>
                                )}
                                {checkError && (
                                    <p role="alert" className="text-red-700">
                                        {checkError}
                                    </p>
                                )}
                                <button
                                    type="button"
                                    onClick={checkStatus}
                                    disabled={checking}
                                    aria-busy={checking}
                                    className="w-full rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                                >
                                    {checking
                                        ? 'Mengecek status...'
                                        : 'Cek status pembayaran'}
                                </button>
                            </div>
                        )}
                    </section>
                    <button
                        type="button"
                        onClick={cancel}
                        className="w-full rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"
                    >
                        Batalkan pesanan
                    </button>
                </aside>
            </div>
        </div>
    );
}
