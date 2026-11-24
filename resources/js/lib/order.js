import { getEvents } from '@/lib/organizer-events';
import ordersData from '@/data/orders.json';

const ORDERS_STORAGE_KEY = 'ticketee.orders';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length) {
    return Array.from(
        { length },
        () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join('');
}

function generateOrderId(paidAt) {
    const date = new Date(paidAt);
    const year = String(date.getFullYear()).slice(-2);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const sequence = String(Math.floor(Math.random() * 10000)).padStart(4, '0');

    return `ORD-${year}${month}-${sequence}`;
}

function generateTicketCodes(count) {
    const base = randomSegment(4);
    const prefix = randomSegment(2);

    return Array.from(
        { length: count },
        (_, index) => `TKT-${base}-${prefix}${String.fromCharCode(65 + index)}`,
    );
}

function readOrders() {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const storedOrders = JSON.parse(
            window.sessionStorage.getItem(ORDERS_STORAGE_KEY) ?? '[]',
        );

        return Array.isArray(storedOrders) ? storedOrders : [];
    } catch {
        return [];
    }
}

function writeOrders(orders) {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.sessionStorage.setItem(
            ORDERS_STORAGE_KEY,
            JSON.stringify(orders),
        );
    } catch {
        // Session storage may be unavailable in private browsing modes.
    }
}

export function createOrder({ event, tickets, total, method = 'QRIS', user }) {
    const paidAt = new Date().toISOString();
    const codes = generateTicketCodes(tickets.length);

    const order = {
        id: generateOrderId(paidAt),
        id_user: user?.id ?? null,
        event_id: event.id,
        status: 'sukses',
        created_at: paidAt,
        quantity: tickets.length,
        total,
        paid_at: paidAt,
        method,
        tickets: tickets.map((ticket, index) => ({
            name: ticket.name.trim(),
            email: ticket.email.trim(),
            code: codes[index],
            status: 'E-tiket terkirim',
        })),
    };

    const orders = readOrders();
    orders.push(order);
    writeOrders(orders.slice(-10));

    return order;
}

export function getOrderById(orderId) {
    return readOrders().find((order) => order.id === orderId) ?? null;
}

export function getLatestOrderForEvent(eventId) {
    return (
        [...readOrders()]
            .reverse()
            .find((order) => order.event_id === eventId) ?? null
    );
}

export function buildDemoOrder(event, user) {
    const participants = [
        {
            name: user?.nama ?? 'Craig Herwitz',
            email: user?.email ?? 'craig.herwitz@kampus.ac.id',
        },
        {
            name: 'Dimas Pratama',
            email: 'dimas.p@kampus.ac.id',
        },
    ];
    const paidAt = new Date().toISOString();
    const codes = generateTicketCodes(participants.length);

    return {
        id: generateOrderId(paidAt),
        event_id: event.id,
        quantity: participants.length,
        total: event.harga_tiket * participants.length,
        paid_at: paidAt,
        method: event.harga_tiket === 0 ? 'Gratis' : 'QRIS',
        tickets: participants.map((participant, index) => ({
            ...participant,
            code: codes[index],
            status: 'E-tiket terkirim',
        })),
    };
}

export function getOrderHistory(userId) {
    if (!userId) {
        return [];
    }

    const storedOrders = readOrders().filter(
        (order) => order.id_user === userId,
    );
    const demoOrders = ordersData.filter((order) => order.id_user === userId);

    return [...storedOrders, ...demoOrders]
        .map((order) => {
            const eventId = order.id_event ?? order.event_id;

            return {
                ...order,
                id_event: eventId,
                created_at: order.created_at ?? order.paid_at,
                event: getEvents().find((event) => event.id === eventId),
            };
        })
        .filter((order) => order.event)
        .sort(
            (first, second) =>
                new Date(second.created_at) - new Date(first.created_at),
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
