import { paymentStatusToneClasses } from '@/lib/payment-status';

/**
 * "Cek status pembayaran" for a pending order: the server asks DOKU's Check
 * Status API, so a buyer who closed the browser after paying can still
 * update the order. statusCheck comes from usePaymentStatusCheck().
 */
export default function CheckPaymentButton({ order, statusCheck }) {
    const isChecking = statusCheck.checkingId === order.uuid;
    const result = statusCheck.results[order.uuid];

    return (
        <>
            <button
                type="button"
                onClick={() => statusCheck.check(order)}
                disabled={Boolean(statusCheck.checkingId)}
                aria-busy={isChecking}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#101828] transition hover:bg-[#F9FAFB] disabled:cursor-wait disabled:opacity-60"
            >
                {isChecking ? 'Mengecek status...' : 'Cek status pembayaran'}
            </button>
            {result && (
                <p
                    role="status"
                    className={`max-w-[220px] text-right text-[13px] font-medium whitespace-normal ${paymentStatusToneClasses[result.tone]}`}
                >
                    {result.message}
                </p>
            )}
        </>
    );
}
