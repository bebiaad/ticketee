import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import CheckIcon from '@/components/CheckIcon';
import CheckoutStepper from '@/components/CheckoutStepper';
import OrganizerLayout from '@/components/OrganizerLayout';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { getEvents } from '@/lib/organizer-events';
import { downloadEventCalendar } from '@/lib/calendar';
import { formatPrice, formatShortSchedule } from '@/lib/event';
import { formatPaidAt, getOrderById } from '@/lib/order';
import { dashboard as dashboardPage, login as loginPage } from '@/routes';
import {
    index as eventsIndex,
    show as eventShow,
    success as eventSuccess,
} from '@/routes/events';
import { resend as resendTickets } from '@/routes/orders/tickets';
import { index as ticketsIndex } from '@/routes/tickets';

function PageLayout({
    title = 'Pesanan berhasil',
    centered = false,
    dashboard = false,
    url,
    children,
}) {
    if (dashboard) {
        return (
            <OrganizerLayout title={title} url={url}>
                {() => children}
            </OrganizerLayout>
        );
    }
    return (
        <>
            <Head title={title} />
            <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                <Navbar />
                {centered ? (
                    <main className="flex flex-1 items-center justify-center px-4 py-24 text-center">
                        {children}
                    </main>
                ) : (
                    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-14 sm:px-6 lg:px-8">
                        {children}
                    </main>
                )}
                <Footer />
            </div>
        </>
    );
}

export default function PaymentSuccessPage({
    event: eventId,
    orderId = null,
    order: serverOrder = null,
    dashboard = false,
}) {
    const { user } = useAuth();
    const event = getEvents().find((item) => item.id === eventId);
    const [resendStatus, setResendStatus] = useState(null);
    const [isResending, setIsResending] = useState(false);
    const successPath = eventSuccess(eventId, {
        query: { order: orderId, dashboard: dashboard ? 1 : undefined },
    }).url;
    const loginPath = loginPage({ query: { redirect: successPath } }).url;
    const storedOrder = orderId ? getOrderById(orderId) : null;
    const candidate = serverOrder ?? storedOrder;
    const order =
        user &&
        candidate?.id_user === user.id &&
        candidate.event_id === eventId &&
        candidate.status === 'sukses' &&
        Array.isArray(candidate.tickets)
            ? candidate
            : null;

    useEffect(() => {
        if (eventId && !user) router.visit(loginPath);
    }, [eventId, user, loginPath]);

    if (!event) {
        return (
            <PageLayout centered title="Event tidak ditemukan">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Event tidak ditemukan
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">
                        Event yang kamu cari tidak tersedia atau sudah dihapus.
                    </p>
                    <Link
                        href={eventsIndex()}
                        className="mt-6 inline-flex rounded-lg bg-[#0070D6] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0063BE]"
                    >
                        Kembali ke daftar event
                    </Link>
                </div>
            </PageLayout>
        );
    }

    if (!user) {
        return (
            <PageLayout centered>
                <p className="text-sm text-slate-500">
                    Mengalihkan ke halaman masuk...
                </p>
            </PageLayout>
        );
    }

    if (!order) {
        return (
            <PageLayout centered title="Pesanan tidak ditemukan">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Pesanan tidak ditemukan
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">
                        Kami tidak menemukan detail pesanan untuk halaman ini.
                        Selesaikan pemesanan tiket terlebih dahulu.
                    </p>
                    <Link
                        href={eventShow(event.id)}
                        className="mt-6 inline-flex rounded-lg bg-[#0070D6] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0063BE]"
                    >
                        Kembali ke detail event
                    </Link>
                </div>
            </PageLayout>
        );
    }

    const isFree = order.total === 0;
    const allSent = order.tickets.every(
        (ticket) => ticket.status === 'E-tiket terkirim',
    );

    function handleResend() {
        if (isResending) return;
        router.post(
            resendTickets(order.uuid).url,
            {},
            {
                preserveScroll: true,
                onStart: () => setIsResending(true),
                onFinish: () => setIsResending(false),
                onSuccess: (page) =>
                    setResendStatus({
                        ok: true,
                        message:
                            page.props.flash?.status ??
                            'E-tiket sudah dikirim ulang ke email peserta.',
                    }),
                onError: (errors) =>
                    setResendStatus({
                        ok: false,
                        message:
                            Object.values(errors)[0] ??
                            'E-tiket gagal dikirim ulang.',
                    }),
            },
        );
    }

    return (
        <PageLayout dashboard={dashboard} url={successPath}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <nav
                    className="flex items-center gap-2 text-sm"
                    aria-label="Breadcrumb"
                >
                    <Link
                        href={eventShow(event.id)}
                        className="font-medium text-[#0070D6] transition hover:text-[#0063BE]"
                    >
                        {event.nama_event}
                    </Link>
                    <span className="text-slate-400" aria-hidden="true">
                        /
                    </span>
                    <span className="text-slate-500">Pesanan berhasil</span>
                </nav>

                {!dashboard && <CheckoutStepper allComplete />}
            </div>

            <div className="mx-auto mt-5 w-full max-w-[753px]">
                <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <div className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#E6F6EC]">
                        <div className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#146C2E] text-white">
                            <CheckIcon className="h-6 w-6" />
                        </div>
                    </div>

                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                        {isFree ? 'Pesanan berhasil' : 'Pembayaran berhasil'}
                    </h1>
                    <p className="mx-auto mt-2 text-base leading-relaxed text-slate-500">
                        {order.tickets.length} tiket{' '}
                        <strong className="font-semibold text-slate-900">
                            {event.nama_event}
                        </strong>{' '}
                        sudah jadi milikmu.{' '}
                        {allSent
                            ? 'E-tiket sudah dikirim ke email setiap peserta.'
                            : 'Sebagian e-tiket belum terkirim ke email peserta. Kamu bisa mengirim ulang di bawah.'}
                    </p>

                    <div className="mt-4 grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        <div className="px-5 py-3 text-left">
                            <p className="text-xs text-slate-500">
                                Total dibayar
                            </p>
                            <p className="mt-1 text-lg leading-6 font-bold text-slate-900">
                                {formatPrice(order.total)}
                            </p>
                        </div>
                        <div className="px-5 py-3 text-left">
                            <p className="text-xs text-slate-500">
                                Dibayar pada
                            </p>
                            <p className="mt-1 text-base leading-6 font-semibold text-slate-900">
                                {formatPaidAt(order.paid_at)}
                            </p>
                        </div>
                        <div className="px-5 py-3 text-left">
                            <p className="text-xs text-slate-500">Metode</p>
                            <p className="mt-1 text-base leading-6 font-semibold text-slate-900">
                                {order.method}
                            </p>
                        </div>
                    </div>

                    <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
                        <Link
                            href={ticketsIndex().url}
                            className="inline-flex items-center justify-center rounded-lg bg-[#0070D6] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0063BE]"
                        >
                            Lihat tiket saya
                        </Link>
                        <Link
                            href={dashboardPage()}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            Kembali ke Dashboard
                        </Link>
                    </div>
                </section>

                <section id="tiket-saya" className="mt-6 scroll-mt-24">
                    <div className="flex items-center justify-between gap-4">
                        <h2 className="text-xl font-bold text-slate-900">
                            Tiket di pesanan ini
                        </h2>
                        <span className="text-sm text-slate-500">
                            {order.id}
                        </span>
                    </div>

                    <div className="mt-2 space-y-3">
                        {order.tickets.map((ticket, index) => (
                            <article
                                key={ticket.code}
                                className="relative overflow-hidden rounded-xl border border-slate-200 bg-white"
                            >
                                <span
                                    className="absolute inset-y-0 left-0 w-1.5 bg-[#FDB022]"
                                    aria-hidden="true"
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px]">
                                    <div className="px-5 py-3.5 pl-6">
                                        <p className="text-xs text-slate-500">
                                            Tiket {index + 1}
                                        </p>
                                        <p className="mt-0.5 text-lg leading-6 font-semibold text-slate-900">
                                            {ticket.name}
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {ticket.email}
                                        </p>
                                    </div>
                                    <div className="flex flex-col justify-center gap-1.5 border-t border-dashed border-slate-300 px-6 py-3.5 sm:border-t-0 sm:border-l">
                                        <p className="text-sm font-bold text-slate-900">
                                            {ticket.code}
                                        </p>
                                        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#146C2E]">
                                            <CheckIcon className="h-4 w-4" />
                                            {ticket.status}
                                        </p>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>

                    <p className="mt-4 text-sm text-slate-500">
                        Belum menerima email? Cek folder spam, atau{' '}
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={isResending}
                            className="font-semibold text-[#0070D6] hover:underline disabled:cursor-wait disabled:opacity-60"
                        >
                            {isResending
                                ? 'mengirim ulang...'
                                : 'kirim ulang e-tiket'}
                        </button>
                        .
                    </p>

                    {resendStatus && (
                        <p
                            role="status"
                            className={`mt-2 text-sm font-medium ${
                                resendStatus.ok
                                    ? 'text-[#146C2E]'
                                    : 'text-red-700'
                            }`}
                        >
                            {resendStatus.message}
                        </p>
                    )}
                </section>

                <section className="mt-5 rounded-2xl border border-slate-200 bg-white px-6 py-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-sm font-medium text-slate-500">
                                Sampai jumpa di
                            </p>
                            <p className="mt-0.5 text-lg leading-6 font-bold text-slate-900">
                                {event.nama_event}
                            </p>
                            <p className="mt-0.5 text-sm text-slate-500">
                                {formatShortSchedule(event.start_at)} ·{' '}
                                {event.lokasi}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => downloadEventCalendar(event)}
                            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            Tambah ke kalender
                        </button>
                    </div>
                </section>
            </div>
        </PageLayout>
    );
}
