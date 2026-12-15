import { Link } from "@inertiajs/react";
import { useState } from "react";
import OrganizerLayout, {
    organizerAction,
    organizerPanel,
    organizerPrimary,
} from "@/components/OrganizerLayout";
import { getCheckIns } from "@/lib/check-in";
import { getOwnedEvents, formatEventDateRange } from "@/lib/dashboard";
import { formatPrice } from "@/lib/event";
import { useResendETickets } from "@/lib/resend-e-tickets";
import { checkIn, edit, manage, mine, show } from "@/routes/events";
import { resend as resendTicket } from "@/routes/events/tickets";

// Mirrors OrganizerTicketController::RESEND_DECAY_SECONDS.
const RESEND_COOLDOWN_SECONDS = 60;

export default function ManageEventPage({ eventId, participants = [] }) {
    return (
        <OrganizerLayout title="Kelola Event" url={manage(eventId).url}>
            {(user) => {
                const event = getOwnedEvents(user.id).find(
                    (item) => item.id === eventId,
                );
                return event ? (
                    <EventOverview
                        key={eventId}
                        event={event}
                        participants={participants}
                    />
                ) : (
                    <p role="alert">Event ini tidak tersedia untuk akunmu.</p>
                );
            }}
        </OrganizerLayout>
    );
}

function EventOverview({ event, participants }) {
    const [search, setSearch] = useState("");
    const checked = getCheckIns(event.id);
    const paidCount = participants.filter(
        (ticket) => ticket.status_pesanan === "sukses",
    ).length;
    const query = search.trim().toLowerCase();
    const matches = participants.filter((ticket) =>
        [
            ticket.nama_peserta,
            ticket.email_peserta,
            ticket.kode_tiket,
            ticket.no_pesanan,
        ].some((value) => (value ?? "").toLowerCase().includes(query)),
    );

    function exportParticipants() {
        const cell = (value) => {
            const safe = /^[\s]*[=+@-]|^[\t\r]/.test(value)
                ? "'" + value
                : value;
            return '"' + safe.replaceAll('"', '""') + '"';
        };
        const csv = [
            ["Peserta", "Email", "No. pesanan", "Kode tiket"],
            ...matches.map((ticket) => [
                ticket.nama_peserta,
                ticket.email_peserta,
                ticket.no_pesanan,
                ticket.kode_tiket ?? "",
            ]),
        ]
            .map((row) => row.map(cell).join(","))
            .join("\r\n");
        const url = URL.createObjectURL(
            new Blob([csv], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "peserta.csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return (
        <div className="space-y-6">
            <p className="text-sm">
                <Link href={mine()} className="text-blue-700">
                    Event Saya
                </Link>{" "}
                / {event.nama_event}
            </p>
            <section
                className={
                    organizerPanel + " flex flex-wrap items-center gap-5"
                }
            >
                <img
                    src={event.img_poster}
                    alt=""
                    className="h-28 w-24 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-blue-700">
                        {event.display_status}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold">
                        {event.nama_event}
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        {event.organisasi} ·{" "}
                        {formatEventDateRange(event.start_at, event.end_at)} ·{" "}
                        {event.lokasi}
                    </p>
                </div>
                <div className="grid w-full gap-2 sm:w-auto">
                    <Link href={edit(event.id)} className={organizerAction}>
                        Edit event
                    </Link>
                    {event.status !== "draft" && (
                        <Link href={show(event.id)} className={organizerAction}>
                            Lihat halaman publik
                        </Link>
                    )}
                    {event.status !== "draft" && (
                        <Link
                            href={checkIn({ query: { event: event.id } })}
                            className={organizerPrimary}
                        >
                            Buka check-in
                        </Link>
                    )}
                </div>
            </section>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    [
                        "Tiket terjual",
                        event.tiket_terjual + " / " + event.quota_tiket,
                    ],
                    [
                        "Pendapatan",
                        formatPrice(event.tiket_terjual * event.harga_tiket),
                    ],
                    ["Check-in", checked.length + " / " + event.tiket_terjual],
                    [
                        "Registrasi ditutup",
                        event.registration_close_at?.slice(0, 10) ||
                            "Belum ditentukan",
                    ],
                ].map(([label, value]) => (
                    <div key={label} className={organizerPanel}>
                        <p className="text-sm text-slate-600">{label}</p>
                        <p className="mt-1 font-bold">{value}</p>
                    </div>
                ))}
            </div>
            <section className={organizerPanel}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold">Peserta ({paidCount})</h2>
                    <div className="flex flex-wrap gap-2">
                        <input
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            type="search"
                            aria-label="Cari peserta"
                            placeholder="Cari nama, email, kode, pesanan"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <button
                            type="button"
                            className={organizerAction}
                            onClick={exportParticipants}
                        >
                            Ekspor CSV
                        </button>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left text-sm">
                        <thead className="bg-slate-50">
                            <tr>
                                {[
                                    "Peserta",
                                    "No. pesanan",
                                    "Kode tiket",
                                    "E-tiket",
                                    "Check-in",
                                    "Aksi",
                                ].map((label) => (
                                    <th key={label} scope="col" className="p-3">
                                        {label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {matches.map((ticket) => (
                                <tr
                                    key={ticket.id_tiket}
                                    className="border-b border-slate-100 align-top"
                                >
                                    <td className="p-3">
                                        <p className="font-semibold">
                                            {ticket.nama_peserta}
                                        </p>
                                        <p className="text-slate-600">
                                            {ticket.email_peserta}
                                        </p>
                                    </td>
                                    <td className="p-3">
                                        {ticket.no_pesanan}
                                    </td>
                                    <td className="p-3">
                                        {ticket.kode_tiket ?? "—"}
                                    </td>
                                    <td className="p-3 capitalize">
                                        {ticket.status_etiket}
                                    </td>
                                    <td className="p-3">
                                        {ticket.check_in ? "Hadir" : "Belum"}
                                    </td>
                                    <td className="p-3">
                                        <ResendTicketButton
                                            eventId={event.id}
                                            ticket={ticket}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {matches.length === 0 && (
                    <p className="py-5 text-sm text-slate-600">
                        Peserta tidak ditemukan.
                    </p>
                )}
            </section>
        </div>
    );
}

function ResendTicketButton({ eventId, ticket }) {
    const { resend, status, isResending, cooldown } = useResendETickets({
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    });

    if (ticket.status_pesanan !== "sukses") {
        // A disabled button gets no hover events, so the tooltip sits on
        // the wrapper.
        return (
            <span
                className="inline-block cursor-not-allowed"
                title="Pesanan belum lunas"
            >
                <button
                    type="button"
                    disabled
                    aria-label="Kirim ulang e-tiket (pesanan belum lunas)"
                    className="pointer-events-none rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold whitespace-nowrap text-slate-400"
                >
                    Kirim ulang e-tiket
                </button>
            </span>
        );
    }

    return (
        <div className="space-y-1">
            <button
                type="button"
                className={
                    organizerAction +
                    " whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                }
                onClick={() =>
                    resend(
                        resendTicket({
                            event: eventId,
                            ticket: ticket.id_tiket,
                        }).url,
                    )
                }
                disabled={isResending || cooldown > 0}
                aria-busy={isResending}
            >
                {isResending
                    ? "Mengirim..."
                    : cooldown > 0
                      ? `Kirim lagi dalam ${cooldown} dtk`
                      : "Kirim ulang e-tiket"}
            </button>
            {status && (
                <p
                    role="status"
                    className={`max-w-56 text-xs font-medium ${
                        status.ok ? "text-green-700" : "text-red-600"
                    }`}
                >
                    {status.message}
                </p>
            )}
        </div>
    );
}
