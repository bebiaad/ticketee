import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { home } from '@/routes';

export default function Navbar() {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    return (
        <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-10">
                <Link
                    href={home()}
                    className="flex shrink-0 items-center gap-3"
                >
                    <img
                        src="/favicon.svg"
                        alt="Ticketee logo"
                        className="h-9 w-auto"
                        loading="eager"
                    />
                    <span className="font-sans text-xl font-semibold text-blue-900">
                        Ticketee
                    </span>
                </Link>

                {/* untuk desktop */}
                <nav
                    className="hidden items-center gap-8 lg:flex"
                    aria-label="navigasi_utama"
                >
                    <details className="group relative">
                        <summary className="cursor-pointer list-none font-sans text-base font-medium text-black hover:text-blue-700">
                            Explore Events
                        </summary>
                        <div className="absolute left-0 z-10 mt-2 min-w-44 rounded-lg border border-slate-200 bg-white py-2 shadow-lg">
                            <a
                                href="#"
                                className="block px-4 py-2 text-sm text-slate-800 hover:bg-slate-100"
                            >
                                Games
                            </a>
                            <a
                                href="#"
                                className="block px-4 py-2 text-sm text-slate-800 hover:bg-slate-100"
                            >
                                Seminar
                            </a>
                            <a
                                href="#"
                                className="block px-4 py-2 text-sm text-slate-800 hover:bg-slate-100"
                            >
                                Concerts
                            </a>
                            <a
                                href="#"
                                className="block px-4 py-2 text-sm text-slate-800 hover:bg-slate-100"
                            >
                                Others
                            </a>
                        </div>
                    </details>

                    <a
                        href="#"
                        className="font-sans text-base font-medium text-black hover:text-blue-700"
                    >
                        How It Works
                    </a>

                    <a
                        href="#"
                        className="font-sans text-base font-medium text-black hover:text-blue-700"
                    >
                        About
                    </a>
                </nav>

                <div className="hidden items-center gap-4 lg:flex">
                    <a
                        href="#"
                        className="rounded-xl bg-blue-600 px-6 py-3 font-sans text-base font-semibold text-white shadow-lg hover:bg-blue-700"
                    >
                        Create Event
                    </a>
                    <a
                        href="#"
                        className="font-sans text-base font-semibold text-blue-900 hover:underline"
                    >
                        Sign In
                    </a>
                </div>

                <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    aria-expanded={isMobileMenuOpen}
                    aria-controls="mobile-nav"
                    className="inline-flex items-center justify-center rounded-lg p-2 text-slate-800 lg:hidden"
                >
                    <span className="sr-only">Buka menu navigasi</span>
                    {isMobileMenuOpen ? (
                        <svg
                            className="h-6 w-6"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="h-6 w-6"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M4 6h16M4 12h16M4 18h16"
                            />
                        </svg>
                    )}
                </button>
            </div>

            {/* untuk mobile */}
            <nav
                id="mobile-nav"
                className={`${isMobileMenuOpen ? 'flex' : 'hidden'} flex-col gap-1 border-t border-slate-200 bg-white px-4 pt-2 pb-6 lg:hidden`}
                aria-label="Navigasi mobile"
            >
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Explore Events
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Explore — Games
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Explore — Seminar
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Explore — Concerts
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Explore — Others
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    How It Works
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Trust &amp; Safety
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    Resources
                </a>
                <a
                    href="#"
                    className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100"
                >
                    About
                </a>

                <div className="mt-3 flex flex-col gap-3 border-t border-slate-200 pt-4">
                    <a
                        href="#"
                        className="text-center text-base font-semibold text-blue-900"
                    >
                        Sign In
                    </a>
                    <a
                        href="#"
                        className="rounded-xl bg-blue-600 px-6 py-3 text-center font-semibold text-white hover:bg-blue-700"
                    >
                        Create Event
                    </a>
                </div>
            </nav>
        </header>
    );
}
