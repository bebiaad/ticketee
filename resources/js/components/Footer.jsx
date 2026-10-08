import { Link } from '@inertiajs/react';
import { home } from '@/routes';

export default function Footer() {
    return (
        <footer className="bg-blue-950 text-white">
            <div className="mx-auto max-w-7xl px-6 py-12">
                {/* Top section */}
                <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
                    {/* Brand */}
                    <div>
                        <Link
                            href={home()}
                            className="font-sans text-2xl font-bold text-white"
                        >
                            Ticketee
                        </Link>
                        <p className="mt-2 text-sm text-blue-200">
                            Platform for your ticket
                        </p>
                    </div>

                    {/* Navigation */}
                    <nav
                        className="flex flex-wrap gap-6 lg:gap-10"
                        aria-label="navigasi_footer"
                    >
                        <a
                            href="#"
                            className="text-sm text-blue-100 transition hover:text-white"
                        >
                            Explore Events
                        </a>
                        <a
                            href="#"
                            className="text-sm text-blue-100 transition hover:text-white"
                        >
                            How it works
                        </a>
                        <a
                            href="#"
                            className="text-sm text-blue-100 transition hover:text-white"
                        >
                            Host your event
                        </a>
                        <a
                            href="#"
                            className="text-sm text-blue-100 transition hover:text-white"
                        >
                            Help Center
                        </a>
                    </nav>
                </div>

                {/* Divider */}
                <hr className="my-8 border-gray-500" />

                {/* Bottom links */}
                <div className="flex flex-wrap gap-6">
                    <a
                        href="#"
                        className="text-xs text-blue-200 transition hover:text-white"
                    >
                        Privacy Policy
                    </a>
                    <a
                        href="#"
                        className="text-xs text-blue-200 transition hover:text-white"
                    >
                        Terms of Use
                    </a>
                    <a
                        href="#"
                        className="text-xs text-blue-200 transition hover:text-white"
                    >
                        Cookie Policy
                    </a>
                    <a
                        href="#"
                        className="text-xs text-blue-200 transition hover:text-white"
                    >
                        Accessibility
                    </a>
                </div>
            </div>
        </footer>
    );
}
