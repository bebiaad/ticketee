import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

/**
 * "Kirim ulang e-tiket" shared by the payment success page and the ticket
 * detail page: posts to the given resend URL and reports loading/result.
 *
 * cooldownSeconds keeps the button disabled after a successful send so it
 * cannot be clicked again right away (the server enforces the same limit).
 */
export function useResendETickets({ cooldownSeconds = 0 } = {}) {
    const [status, setStatus] = useState(null);
    const [isResending, setIsResending] = useState(false);
    const [cooldown, setCooldown] = useState(0);

    useEffect(() => {
        if (cooldown <= 0) return undefined;

        const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    function resend(url) {
        if (isResending || cooldown > 0) return;

        let settled = false;

        router.post(
            url,
            {},
            {
                preserveScroll: true,
                onStart: () => {
                    setStatus(null);
                    setIsResending(true);
                },
                onSuccess: (page) => {
                    settled = true;
                    setCooldown(cooldownSeconds);
                    setStatus({
                        ok: true,
                        message:
                            page.props.flash?.status ??
                            'E-tiket sudah dikirim ulang ke email peserta.',
                    });
                },
                onError: (errors) => {
                    settled = true;
                    setStatus({
                        ok: false,
                        message:
                            Object.values(errors)[0] ??
                            'E-tiket gagal dikirim ulang.',
                    });
                },
                onFinish: () => {
                    setIsResending(false);

                    if (!settled) {
                        setStatus({
                            ok: false,
                            message:
                                'E-tiket gagal dikirim ulang. Coba lagi beberapa saat lagi.',
                        });
                    }
                },
            },
        );
    }

    return { resend, status, isResending, cooldown };
}
