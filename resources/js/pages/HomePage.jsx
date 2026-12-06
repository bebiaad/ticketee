import { create as createEvent } from '@/routes/events';
import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import EventCard from '@/components/EventCard';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import homeData from '@/data/home.json';
import { getPublishedEvents } from '@/lib/event';
import { exploreUrl } from '@/lib/explore-query';
import { index as eventsIndex } from '@/routes/events';

const steps = [
    {
        number: '1',
        color: '#2F6FED',
        eyebrow: 'Untuk peserta',
        title: 'Cari event dan pesan tiket',
        description:
            'Pilih event, tentukan jumlah tiket, lalu isi nama dan email tiap peserta. Bisa sekaligus untuk temanmu.',
    },
    {
        number: '2',
        color: '#0F2747',
        eyebrow: 'Untuk panitia',
        title: 'Buat event dan jual tiket',
        description:
            'Isi detail acara, atur harga dan kuota, lalu publikasikan. Penjualan dan peserta terpantau di dashboard.',
    },
    {
        number: '3',
        color: '#16A34A',
        eyebrow: 'Di hari acara',
        title: 'Masuk pakai kode QR',
        description:
            'E-tiket dikirim ke email setiap peserta. Panitia cukup memindai kode QR untuk check-in.',
    },
];

const categoryNames = homeData.categories.map((category) => category.name);

export default function Home() {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');

    function goToExplore({
        nextSearch = search,
        nextCategory = category,
    } = {}) {
        router.get(
            exploreUrl({
                search: nextSearch,
                category: nextCategory || 'Semua',
            }),
        );
    }

    function handleSearchSubmit(event) {
        event.preventDefault();
        goToExplore();
    }

    function handleCategoryClick(name) {
        setCategory(name);
        goToExplore({ nextCategory: name });
    }

    return (
        <>
            <Head title="Beranda" />
            <Navbar />

            <main>
                {/* Hero */}
                <section className="relative overflow-hidden bg-[#F5F8FC] pt-14 pb-16 sm:pt-20">
                    <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
                        <div>
                            <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-600">
                                Platform ticket event kampus
                            </span>

                            <h1 className="mt-6 max-w-xl text-4xl leading-[1.08] font-bold tracking-tight text-slate-900 sm:text-5xl">
                                Temukan event kampus, amankan tiketnya dalam
                                hitungan menit.
                            </h1>

                            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                                Seminar, workshop, konser, sampai bazar dari
                                organisasi di kampusmu. Beli tiket untuk dirimu
                                dan teman, lalu tunjukkan kode QR saat masuk.
                            </p>

                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link
                                    href={eventsIndex()}
                                    className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                                >
                                    Jelajahi Event
                                </Link>
                                <Link
                                    href={createEvent()}
                                    className="rounded-lg border border-blue-200 bg-white px-6 py-3 text-sm font-semibold text-blue-600 transition hover:border-blue-300 hover:bg-blue-50"
                                >
                                    Buat Event Kamu
                                </Link>
                            </div>
                        </div>

                        <div className="flex justify-center lg:justify-end">
                            <img
                                src="/images/LandingPageHero.webp"
                                alt="Pratinjau tiket event Ticketee"
                                className="w-full max-w-md object-contain sm:max-w-lg"
                                loading="eager"
                            />
                        </div>
                    </div>
                </section>

                {/* Search */}
                <div className="relative z-10 mx-auto -mt-4 max-w-7xl px-4 sm:px-6 lg:px-8">
                    <form
                        onSubmit={handleSearchSubmit}
                        className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_20px_45px_-25px_rgba(15,39,71,0.55)] lg:flex-row lg:items-center"
                    >
                        <label className="flex flex-1 items-center gap-3 px-3 py-2">
                            <span className="sr-only">Cari event</span>
                            <svg
                                className="h-5 w-5 shrink-0 text-slate-400"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={1.8}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m21 21-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z"
                                />
                            </svg>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Cari event, organisasi, atau lokasi"
                                className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                            />
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                            {categoryNames.map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => handleCategoryClick(name)}
                                    aria-pressed={category === name}
                                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                                        category === name
                                            ? 'border-[#0F2747] bg-[#0F2747] text-white'
                                            : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                    }`}
                                >
                                    {name}
                                </button>
                            ))}
                            <button
                                type="submit"
                                className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                            >
                                Cari
                            </button>
                        </div>
                    </form>
                </div>

                {/* Events */}
                <section
                    id="event"
                    className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-10 pb-16 sm:px-6 lg:px-8"
                >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                                Event yang sedang dibuka
                            </h2>
                            <p className="mt-2 text-sm text-slate-500 sm:text-base">
                                Registrasi masih dibuka. Pesan tiket sebelum
                                kuotanya habis.
                            </p>
                        </div>

                        <Link
                            href={eventsIndex()}
                            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
                        >
                            Lihat semua event
                            <svg
                                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                                />
                            </svg>
                        </Link>
                    </div>

                    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {getPublishedEvents()
                            .slice(0, 6)
                            .map((event) => (
                                <EventCard key={event.id} event={event} />
                            ))}
                    </div>
                </section>

                {/* How it works */}
                <section
                    id="cara-kerja"
                    className="scroll-mt-24 bg-[#F5F7FA] py-16"
                >
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                            Cara kerja Ticketee
                        </h2>
                        <p className="mt-2 max-w-2xl text-sm text-slate-500 sm:text-base">
                            Satu akun untuk dua peran: ikut event sebagai
                            peserta, atau buat event sebagai panitia.
                        </p>

                        <div className="mt-8 grid gap-6 lg:grid-cols-3">
                            {steps.map((step) => (
                                <div
                                    key={step.number}
                                    className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100"
                                >
                                    <span
                                        className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                                        style={{ backgroundColor: step.color }}
                                    >
                                        {step.number}
                                    </span>
                                    <p className="mt-5 text-xs font-medium text-slate-500">
                                        {step.eyebrow}
                                    </p>
                                    <h3 className="mt-1 text-lg font-semibold text-slate-900">
                                        {step.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                                        {step.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section
                    id="buat-event"
                    className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8"
                >
                    <div className="flex flex-col gap-6 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-10">
                        <div>
                            <h2 className="text-2xl font-bold text-white sm:text-3xl">
                                Punya acara di organisasimu?
                            </h2>
                            <p className="mt-2 text-sm text-blue-100 sm:text-base">
                                Buat halaman event, buka penjualan tiket, dan
                                pantau check-in peserta dari satu dashboard.
                            </p>
                        </div>

                        <Link
                            href={createEvent()}
                            className="inline-flex shrink-0 self-start rounded-lg bg-white px-6 py-3 text-sm font-semibold text-blue-600 shadow-sm transition hover:bg-blue-50 sm:self-auto"
                        >
                            Buat Event
                        </Link>
                    </div>
                </section>
            </main>

            <Footer />
        </>
    );
}
