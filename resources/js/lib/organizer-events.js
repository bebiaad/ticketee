import { getIssuedTickets } from '@/lib/order';
import fixtures from '@/data/events.json';

const storageKey = 'ticketee.organizer-events';

function readChanges() {
    try {
        return (
            JSON.parse(window.localStorage.getItem(storageKey) ?? '{}') ?? {}
        );
    } catch {
        return {};
    }
}

export function getEvents() {
    const events = new Map(fixtures.map((event) => [event.id, event]));
    for (const [id, event] of Object.entries(readChanges())) {
        if (event) {
            events.set(id, event);
        } else {
            events.delete(id);
        }
    }

    return [...events.values()];
}

export function saveOrganizerEvent(userId, eventId, fields) {
    const previous =
        eventId && getEvents().find((event) => event.id === eventId);
    if (!userId || (eventId && previous?.id_user !== userId)) {
        throw new Error('Event ini tidak tersedia untuk akunmu.');
    }

    const now = new Date().toISOString();
    const event = {
        ...previous,
        ...fields,
        id: previous?.id ?? crypto.randomUUID(),
        id_user: userId,
        tiket_terjual: previous?.tiket_terjual ?? 0,
        created_at: previous?.created_at ?? now,
        updated_at: now,
    };

    window.localStorage.setItem(
        storageKey,
        JSON.stringify({
            ...readChanges(),
            [event.id]: event,
        }),
    );

    return event;
}

export function deleteOrganizerEvent(userId, eventId) {
    const event = getEvents().find((item) => item.id === eventId);
    if (
        !userId ||
        event?.id_user !== userId ||
        event.tiket_terjual > 0 ||
        getIssuedTickets(eventId).length > 0
    ) {
        throw new Error(
            'Hanya event milikmu tanpa tiket terjual yang bisa dihapus.',
        );
    }

    window.localStorage.setItem(
        storageKey,
        JSON.stringify({
            ...readChanges(),
            [eventId]: null,
        }),
    );
}
