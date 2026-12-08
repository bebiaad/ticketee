import { getEvents } from '@/lib/organizer-events';

// Orders come from Supabase via the shared Inertia prop `myOrders` (the
// signed-in user's orders with their tickets). SharedEventsLayout copies it
// here before each page renders. Orders are created, paid and cancelled
// only on the server (CheckoutController / DOKU webhook), never in the browser.
let sharedOrders = [];

export function setSharedOrders(orders) {
    sharedOrders = Array.isArray(orders) ? orders : [];
}

/**
 * The live event if the viewer can still see it, otherwise the snapshot
 * stored on the order when it was placed.
 */
export function getOrderEvent(order) {
    const eventId = order.event_id ?? order.id_event;

    return (
        getEvents().find((event) => event.id === eventId) ??
        (order.event_snapshot
            ? { id: eventId, ...order.event_snapshot }
            : undefined)
    );
}

export function getOrderById(orderId) {
    return sharedOrders.find((order) => order.id === orderId) ?? null;
}

export function getOrderHistory(userId) {
    if (!userId) {
        return [];
    }

    return sharedOrders
        .filter((order) => order.id_user === userId)
        .map((order) => ({
            ...order,
            id_event: order.event_id,
            event: getOrderEvent(order),
        }))
        .filter((order) => order.event)
        .sort(
            (first, second) =>
                new Date(second.created_at) - new Date(first.created_at),
        );
}

/** Valid e-tickets (paid orders) bought by the user. */
export function getMyTickets(userId) {
    return getOrderHistory(userId)
        .filter((order) => order.status === 'sukses')
        .flatMap((order) =>
            (order.tickets ?? [])
                .filter((ticket) => ticket.code)
                .map((ticket) => ({
                    kode_tiket: ticket.code,
                    id_user: order.id_user,
                    id_event: order.event_id,
                    id_order: order.id,
                    nama_peserta: ticket.name,
                    email_peserta: ticket.email,
                    status_etiket:
                        ticket.status === 'E-tiket terkirim'
                            ? 'terkirim'
                            : 'belum terkirim',
                    checked_in_at: ticket.checked_in_at,
                    event: order.event,
                })),
        );
}

export function formatOrderTime(value) {
    if (!value) {
        return '';
    }

    return new Date(value).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatPaidAt(value) {
    const date = new Date(value);
    const day = date.getDate();
    const month = date.toLocaleDateString('id-ID', { month: 'short' });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${day} ${month} ${year}, ${time}`;
}

/** Seats left after sold tickets and live pending holds (computed server-side). */
export function remainingOrderQuota(event) {
    return Math.max(
        0,
        event.sisa_tiket ?? event.quota_tiket - event.tiket_terjual,
    );
}
