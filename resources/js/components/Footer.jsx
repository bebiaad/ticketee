import { Link } from '@inertiajs/react';
import { dashboard, home } from '@/routes';
import { index as eventsIndex } from '@/routes/events';

const footerColumns = [
    {
        title: 'Jelajahi',
        links: [
            { label: 'Semua event', href: eventsIndex().url },
            { label: 'Cara kerja', href: '/#cara-kerja' },
        ],
    },
    {
        title: 'Panitia',
        links: [
            { label: 'Buat event', href: '/#buat-event' },
            { label: 'Dashboard', href: dashboard().url },
        ],
    },
    {
        title: 'Bantuan',
        links: [
            { label: 'Pusat bantuan', href: '#' },
            { label: 'Hubungi kami', href: '#' },
        ],
    },
];

const legalLinks = [
    { label: 'Kebijakan Privasi', href: '#' },
    { label: 'Syarat Penggunaan', href: '#' },
    { label: 'Kebijakan Cookie', href: '#' },
    { label: 'Aksesibilitas', href: '#' },
];

export default function Footer() {
    return (
        <footer className="bg-[#0B1B3E] text-white">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-10 lg:flex-row lg:justify-between">
                    <div className="max-w-xs">
                        <Link
                            href={home()}
                            className="flex items-center gap-2.5"
                        >
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white p-1.5">
                                <img
                                    src="/favicon.svg"
                                    alt=""
                                    className="h-full w-full"
                                    loading="lazy"
                                />
                            </span>
                            <span className="text-lg font-bold">Ticketee</span>
                        </Link>

                        <p className="mt-4 text-sm leading-relaxed text-blue-100/70">
                            Platform tiket untuk event kampus dan sekolah. Satu
                            akun untuk ikut event dan membuat event.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:gap-16">
                        {footerColumns.map((column) => (
                            <div key={column.title}>
                                <h3 className="text-sm font-semibold text-white">
                                    {column.title}
                                </h3>
                                <ul className="mt-3 space-y-2.5">
                                    {column.links.map((link) => (
                                        <li key={link.label}>
                                            <a
                                                href={link.href}
                                                className="text-sm text-blue-100/70 transition hover:text-white"
                                            >
                                                {link.label}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-blue-100/60">© 2026 Ticketee</p>

                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                        {legalLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                className="text-xs text-blue-100/60 transition hover:text-white"
                            >
                                {link.label}
                            </a>
                        ))}
                    </div>
                </div>
            </div>
        </footer>
    );
}
