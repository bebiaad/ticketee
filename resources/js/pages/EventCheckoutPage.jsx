import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import events from '@/data/events.json';
import { formatPrice, formatShortSchedule, getRemaining } from '@/lib/event';
import { getInitials } from '@/lib/user';
import { login as loginPage } from '@/routes';
import {
    checkout as eventCheckout,
    index as eventsIndex,
    show as eventShow,
} from '@/routes/events';

const MAX_TICKETS = 5;

function buildTickets(count, user) {
    return Array.from({ length: count }, (_, index) => ({
        name: index === 0 && user ? user.nama : '',
        email: index === 0 && user ? user.email : '',
    }));
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function inputClass(isFilledOwner, hasError) {
    if (hasError) {
        return 'w-full rounded-lg border border-red-400 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none';
    }

    return `w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#0070D6] focus:ring-2 focus:ring-[#0070D6]/15 focus:outline-none ${
        isFilledOwner ? 'bg-slate-50' : 'bg-white'
    }`;
}

export default function EventCheckoutPage({
    event: eventId,
    quantity: requestedQuantity = 1,
}) {
    const { user } = useAuth();
    const event = events.find((item) => item.id === eventId);
    const remaining = event ? getRemaining(event) : 0;
    const maxQuantity = Math.max(1, Math.min(MAX_TICKETS, remaining));
    const parsedQuantity = Number(requestedQuantity);
    const safeRequestedQuantity = Number.isFinite(parsedQuantity)
        ? parsedQuantity
        : 1;
    const initialQuantity = Math.min(
        Math.max(safeRequestedQuantity, 1),
        maxQuantity,
    );

    const [quantity, setQuantity] = useState(initialQuantity);
    const [tickets, setTickets] = useState(() =>
        buildTickets(initialQuantity, user),
    );
    const [isOwnerTicket, setIsOwnerTicket] = useState(true);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formMessage, setFormMessage] = useState(null);

    const checkoutPath = event
        ? eventCheckout(
              { event: event.id },
              { query: { quantity: initialQuantity } },
          ).url
        : eventsIndex().url;
    const loginPath = loginPage({
        query: { redirect: checkoutPath },
    }).url;

    useEffect(() => {
        if (!user && event) {
            router.visit(loginPath);
        }
    }, [user, event, loginPath]);

    if (!event) {
        return (
            <>
                <Head title="Pemesanan" />
                <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                    <Navbar />
                    <main className="flex flex-1 items-center justify-center px-4 py-24 text-center">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">
                                Event tidak ditemukan
                            </h1>
                            <p className="mt-2 text-sm text-slate-500">
                                Event yang kamu cari tidak tersedia atau sudah
                                dihapus.
                            </p>
                            <Link
                                href={eventsIndex()}
                                className="mt-6 inline-flex rounded-lg bg-[#0070D6] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0063BE]"
                            >
                                Kembali ke daftar event
                            </Link>
                        </div>
                    </main>
                    <Footer />
                </div>
            </>
        );
    }

    if (!user) {
        return (
            <>
                <Head title="Pemesanan" />
                <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                    <Navbar />
                    <main className="flex flex-1 items-center justify-center px-4 py-24 text-center">
                        <p className="text-sm text-slate-500">
                            Mengalihkan ke halaman masuk...
                        </p>
                    </main>
                    <Footer />
                </div>
            </>
        );
    }

    if (remaining <= 0) {
        return (
            <>
                <Head title="Pemesanan" />
                <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                    <Navbar />
                    <main className="flex flex-1 items-center justify-center px-4 py-24 text-center">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">
                                Tiket habis
                            </h1>
                            <p className="mt-2 text-sm text-slate-500">
                                Tiket untuk {event.nama_event} sudah habis.
                            </p>
                            <Link
                                href={eventShow(event.id)}
                                className="mt-6 inline-flex rounded-lg bg-[#0070D6] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0063BE]"
                            >
                                Kembali ke detail event
                            </Link>
                        </div>
                    </main>
                    <Footer />
                </div>
            </>
        );
    }

    const isFree = event.harga_tiket === 0;
    const totalPrice = event.harga_tiket * quantity;

    function updateTicket(index, field, value) {
        setTickets((currentTickets) =>
            currentTickets.map((ticket, ticketIndex) =>
                ticketIndex === index ? { ...ticket, [field]: value } : ticket,
            ),
        );
        setFieldErrors((currentErrors) => ({
            ...currentErrors,
            [`${field}-${index}`]: '',
        }));
        setFormMessage(null);
    }

    function handleOwnerToggle(checked) {
        setIsOwnerTicket(checked);
        setTickets((currentTickets) => {
            const nextTickets = [...currentTickets];
            nextTickets[0] = {
                ...nextTickets[0],
                name: checked ? user.nama : '',
                email: checked ? user.email : '',
            };

            return nextTickets;
        });
        setFieldErrors((currentErrors) => ({
            ...currentErrors,
            'name-0': '',
            'email-0': '',
        }));
        setFormMessage(null);
    }

    function updateQuantity(nextQuantity) {
        const clampedQuantity = Math.min(
            Math.max(nextQuantity, 1),
            maxQuantity,
        );

        setQuantity(clampedQuantity);
        setTickets((currentTickets) => {
            if (clampedQuantity <= currentTickets.length) {
                return currentTickets.slice(0, clampedQuantity);
            }

            return [
                ...currentTickets,
                ...Array.from(
                    { length: clampedQuantity - currentTickets.length },
                    () => ({ name: '', email: '' }),
                ),
            ];
        });
        setFieldErrors({});
        setFormMessage(null);
    }

    function handleContinue() {
        const nextErrors = {};

        tickets.forEach((ticket, index) => {
            if (!ticket.name.trim()) {
                nextErrors[`name-${index}`] = 'Nama peserta wajib diisi.';
            }

            if (!ticket.email.trim()) {
                nextErrors[`email-${index}`] = 'Email peserta wajib diisi.';
            } else if (!isValidEmail(ticket.email.trim())) {
                nextErrors[`email-${index}`] = 'Format email tidak valid.';
            }
        });

        if (!termsAccepted) {
            nextErrors.terms = 'Setujui syarat dan ketentuan pembelian tiket.';
        }

        setFieldErrors(nextErrors);

        if (Object.keys(nextErrors).length > 0) {
            setFormMessage({
                type: 'error',
                text: 'Lengkapi data peserta dan setujui syarat pembelian.',
            });

            return;
        }

        setFormMessage({
            type: 'success',
            text: isFree
                ? 'Data peserta sudah lengkap. Pesanan gratis siap dikonfirmasi.'
                : 'Data peserta sudah lengkap. Lanjut ke pembayaran.',
        });
    }

    return (
        <>
            <Head title="Pemesanan" />
            <div className="flex min-h-screen flex-col bg-[#F5F7FA]">
                <Navbar />

                <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-16 sm:px-6 lg:px-8">
                    <nav
                        className="flex items-center gap-2 text-sm"
                        aria-label="Breadcrumb"
                    >
                        <Link
                            href={eventShow(event.id)}
                            className="font-medium text-[#0070D6] transition hover:text-[#0063BE]"
                        >
                            {event.nama_event}
                        </Link>
                        <span className="text-slate-400" aria-hidden="true">
                            /
                        </span>
                        <span className="text-slate-500">Pemesanan</span>
                    </nav>

                    <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                            Isi data peserta
                        </h1>
                        <CheckoutStepper />
                    </div>

                    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="min-w-0 space-y-6 lg:col-span-2">
                            {formMessage && (
                                <div
                                    role={
                                        formMessage.type === 'error'
                                            ? 'alert'
                                            : 'status'
                                    }
                                    className={`rounded-xl px-4 py-3 text-sm ${
                                        formMessage.type === 'error'
                                            ? 'bg-red-50 text-red-600'
                                            : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                >
                                    {formMessage.text}
                                </div>
                            )}

                            <section className="rounded-2xl border border-slate-200 bg-white p-5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-4">
                                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0F2747] text-sm font-semibold text-white">
                                            {getInitials(user.nama)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-xs text-slate-500">
                                                Dipesan oleh
                                            </p>
                                            <p className="mt-0.5 truncate text-base font-semibold text-slate-900">
                                                {user.nama}
                                            </p>
                                            <p className="truncate text-sm text-slate-500">
                                                {user.email}
                                            </p>
                                        </div>
                                    </div>
                                    <p className="text-sm text-slate-500 sm:text-right">
                                        Bukti pesanan dikirim ke email ini.
                                    </p>
                                </div>
                            </section>

                            {tickets.map((ticket, index) => {
                                const isFirstTicket = index === 0;
                                const isLocked = isFirstTicket && isOwnerTicket;
                                const isOwnerCard =
                                    isFirstTicket && isOwnerTicket;

                                return (
                                    <section
                                        key={index}
                                        className="rounded-2xl border border-slate-200 bg-white p-6"
                                    >
                                        <div className="flex items-center justify-between gap-4">
                                            <h2 className="text-base font-semibold text-slate-900">
                                                Tiket {index + 1}
                                            </h2>

                                            {isFirstTicket && (
                                                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                                                    <input
                                                        type="checkbox"
                                                        checked={isOwnerTicket}
                                                        onChange={(event) =>
                                                            handleOwnerToggle(
                                                                event.target
                                                                    .checked,
                                                            )
                                                        }
                                                        className="h-4 w-4 rounded border-slate-300 accent-[#0070D6]"
                                                    />
                                                    Tiket ini untuk saya
                                                </label>
                                            )}
                                        </div>

                                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label
                                                    htmlFor={`ticket-name-${index}`}
                                                    className="text-sm font-medium text-slate-700"
                                                >
                                                    Nama peserta
                                                </label>
                                                <input
                                                    id={`ticket-name-${index}`}
                                                    type="text"
                                                    value={ticket.name}
                                                    onChange={(event) =>
                                                        updateTicket(
                                                            index,
                                                            'name',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Nama sesuai kartu identitas"
                                                    autoComplete="name"
                                                    className={inputClass(
                                                        isOwnerCard,
                                                        Boolean(
                                                            fieldErrors[
                                                                `name-${index}`
                                                            ],
                                                        ),
                                                    )}
                                                />
                                                {fieldErrors[
                                                    `name-${index}`
                                                ] && (
                                                    <p className="mt-1.5 text-xs text-red-600">
                                                        {
                                                            fieldErrors[
                                                                `name-${index}`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor={`ticket-email-${index}`}
                                                    className="text-sm font-medium text-slate-700"
                                                >
                                                    Email peserta
                                                </label>
                                                <input
                                                    id={`ticket-email-${index}`}
                                                    type="email"
                                                    value={ticket.email}
                                                    onChange={(event) =>
                                                        updateTicket(
                                                            index,
                                                            'email',
                                                            event.target.value,
                                                        )
                                                    }
                                                    readOnly={isLocked}
                                                    aria-readonly={isLocked}
                                                    title={
                                                        isLocked
                                                            ? 'Email terkunci karena tiket ini untuk akun yang sedang masuk.'
                                                            : undefined
                                                    }
                                                    placeholder="E-tiket dikirim ke email ini"
                                                    autoComplete="email"
                                                    className={`${inputClass(
                                                        isOwnerCard,
                                                        Boolean(
                                                            fieldErrors[
                                                                `email-${index}`
                                                            ],
                                                        ),
                                                    )}${
                                                        isLocked
                                                            ? ' cursor-not-allowed'
                                                            : ''
                                                    }`}
                                                />
                                                {fieldErrors[
                                                    `email-${index}`
                                                ] && (
                                                    <p className="mt-1.5 text-xs text-red-600">
                                                        {
                                                            fieldErrors[
                                                                `email-${index}`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </section>
                                );
                            })}

                            <p className="text-sm leading-relaxed text-slate-500">
                                Setiap peserta mendapat e-tiket dengan kode QR
                                sendiri. Pastikan alamat email benar supaya
                                tiketnya sampai.
                            </p>
                        </div>

                        <aside className="lg:col-span-1">
                            <div className="lg:sticky lg:top-24">
                                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                                    <h2 className="text-base font-bold text-slate-900">
                                        Ringkasan pesanan
                                    </h2>

                                    <div className="mt-4">
                                        <p className="text-base font-semibold text-slate-900">
                                            {event.nama_event}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {formatShortSchedule(
                                                event.start_at,
                                            )}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {event.lokasi}
                                        </p>
                                    </div>

                                    <div className="my-5 border-t border-slate-100" />

                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-sm text-slate-600">
                                            Jumlah tiket
                                        </span>
                                        <div className="flex items-center gap-4 rounded-xl border border-slate-300 px-4 py-1.5">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateQuantity(quantity - 1)
                                                }
                                                disabled={quantity <= 1}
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
                                                    updateQuantity(quantity + 1)
                                                }
                                                disabled={
                                                    quantity >= maxQuantity
                                                }
                                                className="text-lg leading-none text-slate-600 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                                                aria-label="Tambah jumlah tiket"
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between gap-4 text-sm">
                                        <span className="text-slate-500">
                                            Harga tiket
                                        </span>
                                        <span className="text-slate-700">
                                            {isFree
                                                ? 'Gratis'
                                                : `${formatPrice(event.harga_tiket)} × ${quantity}`}
                                        </span>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                                        <span className="text-base font-semibold text-slate-900">
                                            Total
                                        </span>
                                        <span className="text-xl font-bold text-slate-900">
                                            {formatPrice(totalPrice)}
                                        </span>
                                    </div>

                                    <label className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
                                        <input
                                            type="checkbox"
                                            checked={termsAccepted}
                                            onChange={(event) => {
                                                setTermsAccepted(
                                                    event.target.checked,
                                                );
                                                setFieldErrors(
                                                    (currentErrors) => ({
                                                        ...currentErrors,
                                                        terms: '',
                                                    }),
                                                );
                                                setFormMessage(null);
                                            }}
                                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0070D6]"
                                        />
                                        <span>
                                            Saya setuju dengan{' '}
                                            <a
                                                href="#"
                                                onClick={(event) =>
                                                    event.preventDefault()
                                                }
                                                className="font-semibold text-[#0070D6] hover:underline"
                                            >
                                                Syarat & Ketentuan
                                            </a>{' '}
                                            pembelian tiket.
                                        </span>
                                    </label>
                                    {fieldErrors.terms && (
                                        <p className="mt-1.5 text-xs text-red-600">
                                            {fieldErrors.terms}
                                        </p>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleContinue}
                                        className="mt-4 w-full rounded-lg bg-[#0070D6] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0063BE] focus:ring-2 focus:ring-[#0070D6]/30 focus:ring-offset-2 focus:outline-none"
                                    >
                                        {isFree
                                            ? 'Konfirmasi pesanan'
                                            : 'Lanjut ke pembayaran'}
                                    </button>

                                    <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
                                        {isFree
                                            ? 'Tiket gratis. Pastikan data peserta sudah benar sebelum melanjutkan.'
                                            : 'Pembayaran memakai QRIS. Kamu punya waktu 12 jam untuk membayar.'}
                                    </p>
                                </section>
                            </div>
                        </aside>
                    </div>
                </main>

                <Footer />
            </div>
        </>
    );
}

function CheckoutStepper() {
    return (
        <ol
            className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
            aria-label="Langkah pemesanan"
        >
            <li className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white">
                    <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2.5}
                            d="m4.5 12.75 6 6 9-13.5"
                        />
                    </svg>
                </span>
                <span className="font-medium text-slate-700">Pilih tiket</span>
            </li>
            <li className="h-px w-6 bg-slate-300 sm:w-8" aria-hidden="true" />
            <li className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0070D6] text-xs font-semibold text-white">
                    2
                </span>
                <span className="font-semibold text-[#0070D6]">
                    Data peserta
                </span>
            </li>
            <li className="h-px w-6 bg-slate-300 sm:w-8" aria-hidden="true" />
            <li className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 text-xs font-semibold text-slate-400">
                    3
                </span>
                <span className="text-slate-400">Pembayaran</span>
            </li>
        </ol>
    );
}
