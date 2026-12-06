import { router } from '@inertiajs/react';
import homeData from '@/data/home.json';
import { index as eventsIndex } from '@/routes/events';

export const EXPLORE_CATEGORIES = [
    'Semua',
    ...homeData.categories.map((category) => category.name),
];

export const EXPLORE_PERIODS = [
    'Kapan saja',
    'Hari ini',
    'Minggu ini',
    'Bulan ini',
];

export const EXPLORE_PRICES = ['Semua harga', 'Gratis', 'Berbayar'];

export const EXPLORE_SORTS = [
    'Tanggal terdekat',
    'Tanggal terjauh',
    'Harga terendah',
    'Harga tertinggi',
];

export const EXPLORE_DEFAULTS = {
    search: '',
    category: 'Semua',
    period: 'Kapan saja',
    price: 'Semua harga',
    sort: 'Tanggal terdekat',
};

function pickAllowed(value, allowed, fallback) {
    return allowed.includes(value) ? value : fallback;
}

export function browserExplorePath() {
    if (typeof window === 'undefined') {
        return null;
    }

    return `${window.location.pathname}${window.location.search}`;
}

export function parseExploreQuery(urlOrSearch) {
    const queryString = String(urlOrSearch).includes('?')
        ? (String(urlOrSearch).split('?')[1] ?? '')
        : String(urlOrSearch).replace(/^\?/, '');
    const params = new URLSearchParams(queryString);

    return {
        search: (params.get('q') ?? '').trimStart(),
        category: pickAllowed(
            params.get('category') ?? EXPLORE_DEFAULTS.category,
            EXPLORE_CATEGORIES,
            EXPLORE_DEFAULTS.category,
        ),
        period: pickAllowed(
            params.get('period') ?? EXPLORE_DEFAULTS.period,
            EXPLORE_PERIODS,
            EXPLORE_DEFAULTS.period,
        ),
        price: pickAllowed(
            params.get('price') ?? EXPLORE_DEFAULTS.price,
            EXPLORE_PRICES,
            EXPLORE_DEFAULTS.price,
        ),
        sort: pickAllowed(
            params.get('sort') ?? EXPLORE_DEFAULTS.sort,
            EXPLORE_SORTS,
            EXPLORE_DEFAULTS.sort,
        ),
    };
}

export function exploreFiltersEqual(left, right) {
    return (
        left.search.trim() === right.search.trim() &&
        left.category === right.category &&
        left.period === right.period &&
        left.price === right.price &&
        left.sort === right.sort
    );
}

export function buildExploreQuery({
    search = EXPLORE_DEFAULTS.search,
    category = EXPLORE_DEFAULTS.category,
    period = EXPLORE_DEFAULTS.period,
    price = EXPLORE_DEFAULTS.price,
    sort = EXPLORE_DEFAULTS.sort,
} = {}) {
    const query = {};
    const trimmed = search.trim();

    if (trimmed) {
        query.q = trimmed;
    }

    if (category !== EXPLORE_DEFAULTS.category) {
        query.category = category;
    }

    if (period !== EXPLORE_DEFAULTS.period) {
        query.period = period;
    }

    if (price !== EXPLORE_DEFAULTS.price) {
        query.price = price;
    }

    if (sort !== EXPLORE_DEFAULTS.sort) {
        query.sort = sort;
    }

    return query;
}

export function exploreUrl(filters = {}) {
    return eventsIndex.url({ query: buildExploreQuery(filters) });
}

/**
 * Keep the address bar and Inertia's saved page URL aligned without a
 * server round-trip. Bare history.replaceState leaves Inertia's page.url
 * stale and can wipe filters on back/restore.
 */
export function syncExploreUrl(filters) {
    const nextUrl = exploreUrl(filters);
    const current = browserExplorePath();

    if (current === nextUrl) {
        return;
    }

    router.replace({
        url: nextUrl,
        preserveState: true,
        preserveScroll: true,
    });
}
