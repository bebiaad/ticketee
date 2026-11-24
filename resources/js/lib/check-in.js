import { getIssuedTickets } from '@/lib/order';
import dashboard from '@/data/dashboard.json';
import { getEvents } from '@/lib/organizer-events';

const storageKey = 'ticketee.check-ins';

export function getParticipants(eventId) {
    return [
        ...dashboard.tickets.filter((ticket) => ticket.id_event === eventId),
        ...getIssuedTickets(eventId),
    ];
}

export function getCheckIns() {
    try {
        const entries = JSON.parse(
            window.localStorage.getItem(storageKey) ?? '[]',
        );
        return Array.isArray(entries) ? entries : [];
    } catch {
        return [];
    }
}

export function checkInParticipant(user, eventId, code) {
    const event = getEvents().find((item) => item.id === eventId);
    if (!user || event?.id_user !== user.id || event.status !== 'published') {
        throw new Error('Check-in tidak tersedia untuk event ini.');
    }

    const ticket = getParticipants(eventId).find(
        (item) => item.kode_tiket === code.trim().toUpperCase(),
    );
    if (!ticket) {
        throw new Error('Kode tiket tidak ditemukan untuk event ini.');
    }

    const entries = getCheckIns();
    if (
        entries.some(
            (entry) =>
                entry.eventId === eventId && entry.code === ticket.kode_tiket,
        )
    ) {
        throw new Error('Tiket ini sudah digunakan untuk check-in.');
    }

    const entry = {
        eventId,
        code: ticket.kode_tiket,
        name: ticket.nama_peserta,
        organizer: user.nama,
        time: new Date().toISOString(),
    };
    window.localStorage.setItem(
        storageKey,
        JSON.stringify([entry, ...entries]),
    );
    return entry;
}
