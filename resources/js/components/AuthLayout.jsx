import { Link } from '@inertiajs/react';
import { home } from '@/routes';

export default function AuthLayout({ children }) {
    return (
        <div className="flex min-h-screen bg-white">
            <aside className="sticky top-0 hidden h-screen w-[44%] shrink-0 flex-col overflow-hidden bg-[#0070D6] p-12 text-white lg:flex xl:p-14">
                <Link href={home()} className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5">
                        <img
                            src="/favicon.svg"
                            alt=""
                            className="h-full w-full"
                            loading="eager"
                        />
                    </span>
                    <span className="text-xl font-bold">Ticketee</span>
                </Link>

                <div className="mt-20 max-w-[480px] xl:mt-32">
                    <h1 className="text-3xl leading-[1.15] font-bold tracking-tight xl:text-[40px]">
                        Satu akun untuk ikut event dan bikin event di kampusmu.
                    </h1>
                    <p className="mt-6 text-base leading-relaxed text-blue-50/90">
                        Beli tiket seminar, workshop, dan konser kampus, atau
                        buka penjualan tiket untuk acara organisasimu. Semua
                        dari dashboard yang sama.
                    </p>
                    <div className="mt-16 h-[210px] w-[600px] overflow-hidden xl:mt-20">
                        <img
                            src="/images/LogPageHero.webp"
                            alt=""
                            aria-hidden="true"
                            className="w-full"
                        />
                    </div>
                </div>

                <p className="mt-auto pt-12 text-sm text-blue-100/80">
                    © 2026 Ticketee. Platform ticket event kampus.
                </p>
            </aside>

            <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10 lg:px-12">
                <div className="w-full max-w-[400px]">
                    <Link
                        href={home()}
                        className="mb-10 flex items-center gap-3 lg:hidden"
                    >
                        <img
                            src="/favicon.svg"
                            alt="Ticketee logo"
                            className="h-9 w-9"
                            loading="eager"
                        />
                        <span className="text-xl font-bold text-[#0070D6]">
                            Ticketee
                        </span>
                    </Link>
                    {children}
                </div>
            </main>
        </div>
    );
}
