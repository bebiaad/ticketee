import { router } from '@inertiajs/react';
import { useState } from 'react';
import { status as orderStatusRoute } from '@/routes/orders';

/** Auto-check interval and how long the payment page keeps checking. */
export const PAYMENT_POLL_INTERVAL_MS = 5000;
export const PAYMENT_POLL_LIMIT_MS = 10 * 60 * 1000;

/**
 * Asks the server to check the order with DOKU's Check Status API.
 * Resolves with { order, doku_status } or throws when the request failed.
 */
export async function fetchPaymentStatus(orderUuid) {
    const response = await fetch(orderStatusRoute(orderUuid).url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
    });

    if (!response.ok) {
        throw new Error(`Status check failed (${response.status})`);
    }

    return response.json();
}

export function isPaid(order) {
    return order?.status === 'sukses';
}

/** Failed, cancelled or past its payment deadline (the server reports all as 'gagal'). */
export function isFailedOrExpired(order) {
    return order?.status === 'gagal';
}

/** The message shown for a checked order. */
export function describePaymentStatus(order, dokuStatus = null) {
    if (isPaid(order)) {
        return { tone: 'success', message: 'Pembayaran berhasil' };
    }

    if (isFailedOrExpired(order) || dokuStatus === 'EXPIRED') {
        return { tone: 'error', message: 'Pembayaran gagal/kedaluwarsa' };
    }

    if (dokuStatus === 'FAILED') {
        return {
            tone: 'error',
            message:
                'Pembayaran gagal di DOKU. Coba bayar lagi dengan metode lain, lalu cek status pembayaran.',
        };
    }

    return { tone: 'pending', message: 'Menunggu pembayaran...' };
}

export const paymentStatusToneClasses = {
    success: 'text-[#146C2E]',
    error: 'text-red-700',
    pending: 'text-[#8A4B00]',
};

/**
 * "Cek status pembayaran" button state for order lists (Riwayat Pesanan,
 * Tiket Saya): checks one order, then reloads the shared orders so the
 * list shows the new status.
 */
export function usePaymentStatusCheck() {
    const [checkingId, setCheckingId] = useState(null);
    const [results, setResults] = useState({});

    async function check(order) {
        if (checkingId) return;

        setCheckingId(order.uuid);

        try {
            const payload = await fetchPaymentStatus(order.uuid);
            setResults((current) => ({
                ...current,
                [order.uuid]: describePaymentStatus(
                    payload.order,
                    payload.doku_status,
                ),
            }));

            if (payload.order?.status !== order.status) {
                router.reload({ only: ['myOrders'] });
            }
        } catch {
            setResults((current) => ({
                ...current,
                [order.uuid]: {
                    tone: 'error',
                    message:
                        'Status pembayaran gagal dicek. Coba lagi sebentar lagi.',
                },
            }));
        } finally {
            setCheckingId(null);
        }
    }

    return { check, checkingId, results };
}
