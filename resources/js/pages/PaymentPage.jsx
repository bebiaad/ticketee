import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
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

    useEffect(() => {
        if (
            !pollUrl ||
            order?.payment_status === 'paid' ||
            order?.status === 'sukses'
        ) {
            return undefined;
        }

        const timer = window.setInterval(async () => {
            try {
                const response = await fetch(pollUrl, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });

                if (!response.ok) {
                    return;
                }

                const payload = await response.json();
                if (payload?.order) {
                    setOrder(payload.order);
                    if (
                        payload.order.payment_status === 'paid' ||
                        payload.order.status === 'sukses'
                    ) {
                        router.visit(destination);
                    }
                }
            } catch {
                // Keep waiting for the webhook; network blips are fine.
            }
        }, 3000);

        return () => window.clearInterval(timer);
    }, [pollUrl, order?.payment_status, order?.status, destination]);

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
        return (
            <section className={organizerPanel + ' space-y-3'}>
                <h1 className="text-xl font-bold">
                    {available &&
                    (order.status === 'sukses' ||
                        order.payment_status === 'paid')
                        ? 'Pesanan sudah dibayar'
                        : 'Pembayaran tidak tersedia'}
                </h1>
                <Link
                    className="inline-block text-blue-700"
                    href={
                        available &&
                        (order.status === 'sukses' ||
                            order.payment_status === 'paid')
                            ? destination
                            : back
                    }
                >
                    {available &&
                    (order.status === 'sukses' ||
                        order.payment_status === 'paid')
                        ? 'Lihat pesanan'
                        : 'Kembali'}
                </Link>
            </section>
        );
    }

    const expired =
        !Number.isFinite(Date.parse(order.payment_due_at)) ||
        Date.parse(order.payment_due_at) <= Date.now();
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
                        ? 'Menunggu konfirmasi pembayaran dari DOKU. Halaman ini diperbarui otomatis.'
                        : 'Selesaikan pembayaran QRIS di halaman DOKU Checkout.'}
                </p>
            </header>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,30%)]">
                <div className="min-w-0 space-y-5">
                    <section className={organizerPanel}>
                        <h2 className="font-bold">Bayar dengan QRIS (DOKU)</h2>
                        <div className="mt-4 flex flex-wrap items-center gap-5">
                            <div
                                className="grid size-[175px] shrink-0 place-items-center rounded-xl border-4 border-dashed border-slate-300 bg-slate-50 text-center font-bold text-slate-700"
                                aria-label="Panel pembayaran DOKU"
                            >
                                DOKU QRIS
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm text-slate-600">
                                    Total yang harus dibayar
                                </p>
                                <p className="text-2xl font-bold">
                                    {formatPrice(order.total)}
                                </p>
                                <p className="mt-2 text-sm text-slate-600">
                                    Pembayaran diproses di DOKU. Setelah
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
