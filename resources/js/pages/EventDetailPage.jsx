import { Head, Link } from "@inertiajs/react";
import { useEffect, useState } from "react";
import EventCard from "@/components/EventCard";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { getEvents } from "@/lib/organizer-events";
import {
    formatLongDate,
    formatPrice,
    formatRegistrationClose,
    formatTimeRange,
    getRemaining,
    isEventFinished,
    isOrderingClosed,
} from "@/lib/event";
import { home } from "@/routes";
import {
    checkout as eventCheckout,
    index as eventsIndex,
} from "@/routes/events";

export default function EventDetailPage({ event: eventId, publicEvents }) {
    const event = getEvents().find(
        (item) => item.id === eventId && item.status !== "draft",
    );
    const remaining = event ? getRemaining(event) : 0;
    const maxQuantity = Math.min(5, Math.max(remaining, 1));

    const [quantity, setQuantity] = useState(Math.min(1, maxQuantity));
    const [shareStatus, setShareStatus] = useState("");

    useEffect(() => {
        setQuantity(Math.min(1, maxQuantity));
        setShareStatus("");
    }, [eventId, maxQuantity]);

    if (!event) {
        return (
            <>
                <Head title="Event tidak ditemukan" />
                <Navbar />

                <main className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 lg:px-8">
                    <h1 className="text-2xl font-bold text-slate-900">
                        Event tidak ditemukan
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">
                        Event yang kamu cari tidak tersedia atau sudah dihapus.
                    </p>
                    <Link
                        href={home()}
                        className="mt-6 inline-flex rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        Kembali ke beranda
                    </Link>
                </main>

                <Footer />
            </>
        );
    }

    const isSoldOut = remaining <= 0;
    const isClosed = isOrderingClosed(event);
    const isFinished = isEventFinished(event);
    const closedReason = isFinished
        ? "Event sudah selesai"
        : "Registrasi sudah ditutup";
    const subtotal = event.harga_tiket * quantity;
    const currentEventIndex = publicEvents.findIndex(
        (item) => item.id === event.id,
    );
    const otherEvents = (
        currentEventIndex === -1
            ? publicEvents
            : [
                  ...publicEvents.slice(currentEventIndex + 1),
                  ...publicEvents.slice(0, currentEventIndex),
              ]
    ).slice(0, 3);

    async function handleShare() {
        const shareUrl = window.location.href;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: event.nama_event,
                    url: shareUrl,
                });
            } catch {
                // The user closed the share dialog without sharing.
            }

            return;
        }

        await navigator.clipboard.writeText(shareUrl);
        setShareStatus("Tautan disalin");
        window.setTimeout(() => setShareStatus(""), 2000);
    }

    return (
        <>
            <Head title={event.nama_event} />
            <Navbar />

            <main className="bg-white">
                <nav
                    className="mx-auto flex max-w-7xl items-center gap-2 px-4 pt-8 text-sm sm:px-6 lg:px-8"
                    aria-label="Breadcrumb"
                >
                    <Link
                        href={eventsIndex()}
                        className="font-medium text-blue-600 transition hover:text-blue-700"
                    >
                        Jelajahi Event
                    </Link>
                    <span className="text-slate-400" aria-hidden="true">
                        /
                    </span>
                    <span className="truncate text-slate-600">
                        {event.nama_event}
                    </span>
                </nav>

                <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8">
                    <div className="min-w-0">
                        {/* Poster */}
                        <img
                            src={event.img_poster}
                            alt={event.nama_event}
                            className="w-full rounded-2xl object-cover"
                            loading="eager"
                        />

                        {/* About */}
                        <section className="mt-8">
                            <h2 className="text-xl font-bold text-slate-900">
                                Tentang event
                            </h2>
                            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">
                                {event.deskripsi_event
                                    .split(/\n+/)
                                    .map((paragraph) => (
                                        <p key={paragraph}>{paragraph}</p>
                                    ))}
                            </div>
                        </section>

                        {/* Good to know */}
                        <section className="mt-8">
                            <h2 className="text-xl font-bold text-slate-900">
                                Yang perlu diketahui
                            </h2>
                            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
                                <li>
                                    Registrasi ditutup{" "}
                                    {formatRegistrationClose(
                                        event.registration_close_at,
                                    )}{" "}
                                    atau saat kuota habis.
                                </li>
                                <li>
                                    Setiap tiket punya kode QR sendiri dan
                                    dikirim ke email peserta.
                                </li>
                                <li>Maksimal 5 tiket per pesanan.</li>
                            </ul>
                        </section>
                    </div>

                    {/* Booking sidebar */}
                    <aside className="lg:sticky lg:top-24 lg:self-start">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                                {event.kategori_event}
                            </span>
                            {isFinished && (
                                <span className="ml-2 inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                    Event sudah selesai
                                </span>
                            )}

                            <h2 className="mt-3 text-2xl leading-tight font-bold text-slate-900">
                                {event.nama_event}
                            </h2>

                            <div className="mt-6 space-y-4">
                                <InfoRow
                                    icon={<CalendarIcon />}
                                    label="Tanggal"
                                    value={formatLongDate(event.start_at)}
                                />
                                <InfoRow
                                    icon={<ClockIcon />}
                                    label="Waktu"
                                    value={formatTimeRange(
                                        event.start_at,
                                        event.end_at,
                                    )}
                                />
                                <InfoRow
                                    icon={<LocationIcon />}
                                    label="Lokasi"
                                    value={event.lokasi}
                                />
                                <InfoRow
                                    icon={<OrganizerIcon />}
                                    label="Penyelenggara"
                                    value={event.organisasi}
                                />
                            </div>

                            <div className="mt-6 border-t border-slate-100 pt-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs text-slate-500">
                                            Harga per tiket
                                        </p>
                                        <p className="mt-1 text-xl font-bold text-slate-900">
                                            {formatPrice(event.harga_tiket)}
                                        </p>
                                    </div>
                                    <p className="mt-4 text-right text-xs text-slate-500">
                                        Sisa {remaining} dari{" "}
                                        {event.quota_tiket}
                                    </p>
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-4">
                                    <span className="text-sm text-slate-600">
                                        Jumlah tiket
                                    </span>
                                    <div className="flex items-center gap-4 rounded-xl border border-slate-300 px-4 py-1.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQuantity((current) =>
                                                    Math.max(1, current - 1),
                                                )
                                            }
                                            disabled={isClosed || quantity <= 1}
                                            className="text-lg leading-none text-slate-600 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                                            aria-label="Kurangi jumlah tiket"
                                        >
                                            −
                                        </button>
                                        <span className="min-w-4 text-center text-sm font-semibold text-slate-900">
                                            {quantity}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQuantity((current) =>
                                                    Math.min(
                                                        maxQuantity,
                                                        current + 1,
                                                    ),
                                                )
                                            }
                                            disabled={
                                                isClosed ||
                                                quantity >= maxQuantity
                                            }
                                            className="text-lg leading-none text-slate-600 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                                            aria-label="Tambah jumlah tiket"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-4">
                                    <span className="text-sm text-slate-500">
                                        Subtotal
                                    </span>
                                    <span className="text-lg font-bold text-slate-900">
                                        {formatPrice(subtotal)}
                                    </span>
                                </div>

                                {isClosed ? (
                                    <div
                                        className="group relative mt-5"
                                        title={closedReason}
                                    >
                                        <button
                                            type="button"
                                            disabled
                                            aria-describedby="order-closed-tooltip"
                                            className="block w-full cursor-not-allowed rounded-lg bg-slate-300 px-6 py-3 text-center text-sm font-semibold text-white"
                                        >
                                            Pesan tiket
                                        </button>
                                        <span
                                            id="order-closed-tooltip"
                                            role="tooltip"
                                            className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow transition-opacity group-hover:opacity-100"
                                        >
                                            {closedReason}
                                        </span>
                                    </div>
                                ) : isSoldOut ? (
                                    <span className="mt-5 block w-full cursor-not-allowed rounded-lg bg-slate-300 px-6 py-3 text-center text-sm font-semibold text-white">
                                        Tiket habis
                                    </span>
                                ) : (
                                    <Link
                                        href={eventCheckout(
                                            { event: event.id },
                                            { query: { quantity } },
                                        )}
                                        className="mt-5 block w-full rounded-lg bg-blue-600 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-blue-700"
                                    >
                                        Pesan tiket
                                    </Link>
                                )}

                                <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
                                    Kamu akan diminta masuk dulu, lalu lanjut
                                    mengisi data peserta.
                                </p>

                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className="mt-4 w-full rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    {shareStatus || "Bagikan event"}
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>

                {/* Other events */}
                <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between gap-4">
                        <h2 className="text-xl font-bold text-slate-900">
                            Event lainnya
                        </h2>
                        <Link
                            href={eventsIndex()}
                            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
                        >
                            Lihat semua
                            <svg
                                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                                />
                            </svg>
                        </Link>
                    </div>

                    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {otherEvents.map((otherEvent) => (
                            <EventCard key={otherEvent.id} event={otherEvent} />
                        ))}
                    </div>
                </section>
            </main>

            <Footer />
        </>
    );
}

function InfoRow({ icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                {icon}
            </span>
            <div className="min-w-0">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-sm font-semibold text-slate-900">{value}</p>
            </div>
        </div>
    );
}

function CalendarIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
            />
        </svg>
    );
}

function ClockIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        </svg>
    );
}

function LocationIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
            />
        </svg>
    );
}

function OrganizerIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"
            />
        </svg>
    );
}
