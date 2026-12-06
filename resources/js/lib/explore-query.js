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

export function parseExploreQuery(urlOrSearch) {
    const queryString = String(urlOrSearch).includes('?')
        ? String(urlOrSearch).split('?')[1] ?? ''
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

export function syncExploreUrl(filters) {
    if (typeof window === 'undefined') {
        return;
    }

    const nextUrl = exploreUrl(filters);
    const current = `${window.location.pathname}${window.location.search}`;

    if (current === nextUrl) {
        return;
    }

    window.history.replaceState(window.history.state, '', nextUrl);
}
