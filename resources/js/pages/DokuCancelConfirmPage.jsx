import { Head, Link, router } from '@inertiajs/react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { formatPrice } from '@/lib/event';
import { getEvents } from '@/lib/organizer-events';
import { index as eventsIndex, show as eventShow } from '@/routes/events';

export default function DokuCancelConfirmPage({
    eventId,
    orderId,
    cancelAction,
    order,
}) {
    const event = getEvents().find((item) => item.id === eventId);

    function confirmCancel() {
        router.post(cancelAction);
    }

    return (
        <>
            <Head title="Batalkan pembayaran" />
            <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                <Navbar />
                <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-16">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h1 className="text-2xl font-bold text-slate-900">
                            Batalkan pembayaran?
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                            Pesanan {orderId}
                            {event ? ` untuk ${event.nama_event}` : ''} masih
                            menunggu pembayaran. Membatalkan akan menutup sesi
                            DOKU untuk pesanan ini.
                        </p>
                        {order && (
                            <p className="mt-4 text-sm text-slate-700">
                                Total:{' '}
                                <span className="font-semibold">
                                    {formatPrice(order.total)}
                                </span>
                            </p>
                        )}
                        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                            <button
                                type="button"
                                onClick={confirmCancel}
                                className="inline-flex justify-center rounded-lg border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700"
                            >
                                Ya, batalkan pesanan
                            </button>
                            <Link
                                href={
                                    event
                                        ? eventShow(eventId).url
                                        : eventsIndex().url
                                }
                                className="inline-flex justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
                            >
                                Kembali
                            </Link>
                        </div>
                    </section>
                </main>
                <Footer />
            </div>
        </>
    );
}
