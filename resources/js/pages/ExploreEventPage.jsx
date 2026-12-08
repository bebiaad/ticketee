import { Head, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import EventCard from '@/components/EventCard';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { getPublishedEvents } from '@/lib/event';
import {
    EXPLORE_CATEGORIES,
    EXPLORE_DEFAULTS,
    EXPLORE_PERIODS,
    EXPLORE_PRICES,
    EXPLORE_SORTS,
    browserExplorePath,
    exploreFiltersEqual,
    exploreUrl,
    parseExploreQuery,
    syncExploreUrl,
} from '@/lib/explore-query';

export default function ExploreEventPage() {
    const { url } = usePage();
    // Prefer the live browser location so a stale Inertia page.url cannot
    // wipe filters after back/restore.
    const initialFilters = parseExploreQuery(browserExplorePath() ?? url);

    const [search, setSearch] = useState(initialFilters.search);
    const [category, setCategory] = useState(initialFilters.category);
    const [period, setPeriod] = useState(initialFilters.period);
    const [price, setPrice] = useState(initialFilters.price);
    const [sort, setSort] = useState(initialFilters.sort);

    const filtersRef = useRef({
        search,
        category,
        period,
        price,
        sort,
    });
    filtersRef.current = { search, category, period, price, sort };

    // URLs we wrote via syncExploreUrl — ignore those as external hydrations.
    const lastSyncedUrlRef = useRef(null);

    useEffect(() => {
        const location = browserExplorePath() ?? url;

        if (lastSyncedUrlRef.current === location) {
            return;
        }

        const fromUrl = parseExploreQuery(location);

        // Trimmed URL `q` matching live input (incl. trailing spaces) must not
        // clobber in-progress typing after our own router.replace.
        if (exploreFiltersEqual(filtersRef.current, fromUrl)) {
            return;
        }

        setSearch(fromUrl.search);
        setCategory(fromUrl.category);
        setPeriod(fromUrl.period);
        setPrice(fromUrl.price);
        setSort(fromUrl.sort);
    }, [url]);

    useEffect(() => {
        const filters = { search, category, period, price, sort };
        const timeoutId = window.setTimeout(() => {
            lastSyncedUrlRef.current = exploreUrl(filters);
            syncExploreUrl(filters);
        }, 200);

        return () => window.clearTimeout(timeoutId);
    }, [search, category, period, price, sort]);

    const filteredEvents = useMemo(() => {
        const query = search.trim().toLowerCase();
        const now = new Date();
        const todayStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate(),
        );
        const todayEnd = new Date(todayStart);
        todayEnd.setDate(todayStart.getDate() + 1);

        const mondayOffset = (now.getDay() + 6) % 7;
        const weekStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() - mondayOffset,
        );
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 7);

        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

        return getPublishedEvents()
            .filter((event) => {
                if (category !== 'Semua' && event.kategori_event !== category) {
                    return false;
                }

                if (query) {
                    const haystack = [
                        event.nama_event,
                        event.organisasi,
                        event.lokasi,
                        event.kategori_event,
                        event.deskripsi_event,
                    ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();

                    // Every word must appear somewhere, in any order.
                    if (
                        !query
                            .split(/\s+/)
                            .every((word) => haystack.includes(word))
                    ) {
                        return false;
                    }
                }

                if (price === 'Gratis' && event.harga_tiket !== 0) {
                    return false;
                }

                if (price === 'Berbayar' && event.harga_tiket === 0) {
                    return false;
                }

                const eventDate = new Date(event.start_at);

                if (period === 'Hari ini') {
                    return eventDate >= todayStart && eventDate < todayEnd;
                }

                if (period === 'Minggu ini') {
                    return eventDate >= weekStart && eventDate < weekEnd;
                }

                if (period === 'Bulan ini') {
                    return eventDate >= monthStart && eventDate < monthEnd;
                }

                return true;
            })
            .sort((first, second) => {
                if (sort === 'Tanggal terjauh') {
                    return new Date(second.start_at) - new Date(first.start_at);
                }

                if (sort === 'Harga terendah') {
                    return first.harga_tiket - second.harga_tiket;
                }

                if (sort === 'Harga tertinggi') {
                    return second.harga_tiket - first.harga_tiket;
                }

                return new Date(first.start_at) - new Date(second.start_at);
            });
    }, [search, category, period, price, sort]);

    function resetFilters() {
        setSearch(EXPLORE_DEFAULTS.search);
        setCategory(EXPLORE_DEFAULTS.category);
        setPeriod(EXPLORE_DEFAULTS.period);
        setPrice(EXPLORE_DEFAULTS.price);
        setSort(EXPLORE_DEFAULTS.sort);
    }

    return (
        <>
            <Head title="Jelajahi Event" />
            <Navbar />

            <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                        Jelajahi Event
                    </h1>
                    <p className="mt-2 text-sm text-slate-500 sm:text-base">
                        Semua event yang registrasinya masih dibuka.
                    </p>
                </div>

                <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
                    <label className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition focus-within:border-blue-500">
                        <span className="sr-only">Cari event</span>
                        <SearchIcon />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari event, organisasi, atau lokasi"
                            className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                        />
                    </label>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:shrink-0">
                        <FilterSelect
                            ariaLabel="Filter waktu"
                            value={period}
                            onChange={setPeriod}
                            options={EXPLORE_PERIODS}
                        />
                        <FilterSelect
                            ariaLabel="Filter harga"
                            value={price}
                            onChange={setPrice}
                            options={EXPLORE_PRICES}
                        />
                        <FilterSelect
                            ariaLabel="Urutkan event"
                            value={sort}
                            onChange={setSort}
                            options={EXPLORE_SORTS}
                        />
                    </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-2.5">
                    {EXPLORE_CATEGORIES.map((item) => (
                        <button
                            key={item}
                            type="button"
                            onClick={() => setCategory(item)}
                            className={`rounded-full border px-5 py-2 text-sm font-medium transition ${
                                category === item
                                    ? 'border-[#0F2747] bg-[#0F2747] text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            {item}
                        </button>
                    ))}
                </div>

                <p className="mt-6 text-sm text-slate-500">
                    {filteredEvents.length} event ditemukan
                </p>

                {filteredEvents.length > 0 ? (
                    <div className="mt-6 grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredEvents.map((event) => (
                            <EventCard
                                key={event.id}
                                event={event}
                                truncateTitle={false}
                                freeUnit="tiket"
                            />
                        ))}
                    </div>
                ) : (
                    <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-16 text-center">
                        <p className="text-base font-semibold text-slate-900">
                            Tidak ada event yang cocok
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                            Coba ubah kata kunci atau filter yang kamu pilih.
                        </p>
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                            Reset filter
                        </button>
                    </div>
                )}
            </main>

            <Footer />
        </>
    );
}

function FilterSelect({ ariaLabel, value, onChange, options }) {
    return (
        <div className="relative">
            <select
                aria-label={ariaLabel}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pr-9 pl-4 text-sm font-medium text-slate-700 transition hover:border-slate-300 focus:border-blue-500 focus:outline-none lg:w-[170px]"
            >
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>

            <svg
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m19.5 8.25-7.5 7.5-7.5-7.5"
                />
            </svg>
        </div>
    );
}

function SearchIcon() {
    return (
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
    );
}
