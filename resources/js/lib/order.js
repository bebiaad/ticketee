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

function readStorage(storage) {
    try {
        const orders = JSON.parse(storage.getItem(ORDERS_STORAGE_KEY) ?? '[]');
        return Array.isArray(orders) ? orders : [];
    } catch {
        return [];
    }
}

function readOrders() {
    if (typeof window === 'undefined') return [];
    const orders = [
        ...readStorage(window.sessionStorage),
        ...readStorage(window.localStorage),
    ];
    return [...new Map(orders.map((order) => [order.id, order])).values()];
}

function writeOrder(order) {
    const orders = readOrders().filter((item) => item.id !== order.id);
    window.localStorage.setItem(
        ORDERS_STORAGE_KEY,
        JSON.stringify([...orders, order]),
    );
}

function completeOrder(order) {
    const codes = generateTicketCodes(order.tickets.length);
    return {
        ...order,
        status: 'sukses',
        paid_at: new Date().toISOString(),
        tickets: order.tickets.map((ticket, index) => ({
            ...ticket,
            code: codes[index],
            status: 'E-tiket terkirim',
        })),
    };
}

export function createOrder({ event, tickets, total, method, user }) {
    if (
        !user ||
        !tickets.length ||
        tickets.length > remainingOrderQuota(event)
    ) {
        throw new Error('Jumlah tiket melebihi kuota yang tersedia.');
    }
    const now = new Date();
    let id;
    do {
        id = generateOrderId(now);
    } while (getOrderById(id));

    const order = {
        id,
        id_user: user.id,
        event_id: event.id,
        status: 'pending',
        created_at: now.toISOString(),
        payment_due_at: new Date(
            now.getTime() + 12 * 60 * 60 * 1000,
        ).toISOString(),
        quantity: tickets.length,
        total,
        method,
        tickets: tickets.map((ticket) => ({
            name: ticket.name.trim(),
            email: ticket.email.trim(),
        })),
    };
    const saved = total === 0 ? completeOrder(order) : order;
    writeOrder(saved);
    return saved;
}

export function getOrderById(orderId) {
    const order =
        readOrders().find((item) => item.id === orderId) ??
        ordersData.find((item) => item.id === orderId);
    return order
        ? { ...order, event_id: order.event_id ?? order.id_event }
        : null;
}

export function confirmOrder({ orderId, eventId, user }) {
    const order = getOrderById(orderId);
    if (
        !user ||
        !order ||
        order.event_id !== eventId ||
        order.id_user !== user.id
    ) {
        throw new Error('Pesanan tidak ditemukan.');
    }
    if (order.status === 'sukses') return order;
    if (
        order.status !== 'pending' ||
        !(Date.parse(order.payment_due_at) > Date.now())
    ) {
        throw new Error('Batas pembayaran pesanan sudah berakhir.');
    }
    const event = getEvents().find((item) => item.id === eventId);
    if (
        event?.status !== 'published' ||
        order.quantity > remainingOrderQuota(event)
    ) {
        throw new Error('Kuota tiket sudah tidak tersedia.');
    }
    const tickets =
        order.tickets ??
        Array.from({ length: order.quantity }, (_, index) => ({
            name: index === 0 ? user.nama : `Peserta ${index + 1}`,
            email: user.email,
        }));
    const completed = completeOrder({ ...order, tickets, method: 'QRIS' });
    writeOrder(completed);
    return completed;
}

export function getIssuedTickets(eventId) {
    return readOrders()
        .filter(
            (order) =>
                order.status === 'sukses' &&
                (!eventId || order.event_id === eventId),
        )
        .flatMap((order) =>
            (order.tickets ?? [])
                .filter((ticket) => ticket.code)
                .map((ticket) => ({
                    kode_tiket: ticket.code,
                    id_user: order.id_user,
                    id_event: order.event_id,
                    nama_peserta: ticket.name,
                    email_peserta: ticket.email,
                    status_etiket: 'terkirim',
                    accent: '#2F8BF5',
                })),
        );
}

export function getOrderHistory(userId) {
    if (!userId) {
        return [];
    }

    const storedOrders = readOrders().filter(
        (order) => order.id_user === userId,
    );
    const demoOrders = ordersData.filter((order) => order.id_user === userId);

    const storedIds = new Set(storedOrders.map((order) => order.id));
    return [
        ...storedOrders,
        ...demoOrders.filter((order) => !storedIds.has(order.id)),
    ]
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

export function cancelOrder({ orderId, eventId, user }) {
    const order = getOrderById(orderId);
    if (
        !user ||
        order?.id_user !== user.id ||
        order.event_id !== eventId ||
        order.status !== 'pending'
    ) {
        throw new Error('Pesanan ini tidak dapat dibatalkan.');
    }
    writeOrder({ ...order, status: 'gagal' });
}

export function remainingOrderQuota(event) {
    return Math.max(
        0,
        event.quota_tiket -
            event.tiket_terjual -
            getIssuedTickets(event.id).length,
    );
}
