import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import DashboardLayout from '@/components/DashboardLayout';
import home from '@/data/home.json';
import { formatPrice } from '@/lib/event';
import { getIssuedTickets } from '@/lib/order';
import { getEvents } from '@/lib/organizer-events';
import { login } from '@/routes';
import {
    create,
    edit,
    mine,
    store,
    update as updateRoute,
} from '@/routes/events';

const POSTER_MAX_BYTES = 2 * 1024 * 1024; // Supabase `posters` bucket limit
const POSTER_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const primaryClass =
    'w-full rounded-lg bg-[#006FD6] px-4 py-2.5 text-sm font-semibold text-white';

function Section({ title, description, children }) {
    return (
        <section className="space-y-4 rounded-[14px] border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <header>
                <h2 className="font-bold">{title}</h2>
                <p className="text-sm text-slate-600">{description}</p>
            </header>
            {children}
        </section>
    );
}

export default function EventFormPage({ eventId }) {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const target = eventId ? edit(eventId).url : create().url;
    const loginUrl = login({ query: { redirect: target } }).url;

    useEffect(() => {
        if (!user) {
            router.visit(loginUrl);
        }
    }, [user, loginUrl]);

    if (!user) {
        return <p className="p-6">Mengalihkan ke halaman masuk...</p>;
    }

    const event =
        eventId &&
        getEvents().find(
            (item) => item.id === eventId && item.id_user === user.id,
        );
    return (
        <DashboardLayout user={user} search={search} onSearchChange={setSearch}>
            {eventId && !event ? (
                <p role="alert">Event ini tidak tersedia untuk akunmu.</p>
            ) : (
                <EventForm key={event?.id ?? user.id} event={event} />
            )}
        </DashboardLayout>
    );
}

function EventForm({ event }) {
    const title = event ? 'Edit Event' : 'Buat Event';
    const [fields, setFields] = useState({
        nama_event: event?.nama_event ?? '',
        organisasi: event?.organisasi ?? '',
        kategori_event: event?.kategori_event ?? '',
        deskripsi_event: event?.deskripsi_event ?? '',
        img_poster: event?.img_poster ?? '',
        lokasi: event?.lokasi ?? '',
        start_at: event?.start_at.slice(0, 16) ?? '',
        end_at: event?.end_at.slice(0, 16) ?? '',
        registration_close_at: event?.registration_close_at.slice(0, 16) ?? '',
        harga_tiket: event?.harga_tiket ?? '',
        quota_tiket: event?.quota_tiket ?? '',
    });
    const [paid, setPaid] = useState(event ? event.harga_tiket > 0 : true);
    const [error, setError] = useState('');
    const [posterFile, setPosterFile] = useState(null);
    const [saving, setSaving] = useState(false);

    function update(name, value) {
        setFields((current) => ({ ...current, [name]: value }));
    }

    function field(name, label, type = 'text', placeholder = '') {
        return (
            <label className="block space-y-1 text-sm font-medium">
                <span>{label}</span>
                <input
                    className={inputClass}
                    type={type}
                    placeholder={placeholder}
                    min={type === 'number' ? 0 : undefined}
                    value={fields[name]}
                    onChange={(e) => update(name, e.target.value)}
                />
            </label>
        );
    }

    function readPoster(file) {
        if (!file) return;
        if (!POSTER_TYPES.includes(file.type) || file.size > POSTER_MAX_BYTES) {
            setError('Pilih poster JPG, PNG, atau WebP maksimal 2 MB.');
            return;
        }
        setError('');
        setPosterFile(file);
        // Local preview only; the file is uploaded to Supabase Storage on save.
        update('img_poster', URL.createObjectURL(file));
    }

    function submit(e) {
        e.preventDefault();
        const draft = e.nativeEvent.submitter?.value === 'draft';
        const price = paid ? Number(fields.harga_tiket) : 0;
        const quota = Number(fields.quota_tiket);
        // The database needs a name, schedule and quota even for drafts.
        const alwaysRequired = [
            'nama_event',
            'start_at',
            'end_at',
            'registration_close_at',
        ];
        const publishRequired = [
            'organisasi',
            'kategori_event',
            'deskripsi_event',
            'lokasi',
        ];
        if (
            [...alwaysRequired, ...(draft ? [] : publishRequired)].some(
                (name) => !String(fields[name]).trim(),
            )
        ) {
            setError(
                draft
                    ? 'Isi nama event dan jadwalnya (mulai, selesai, registrasi ditutup).'
                    : 'Lengkapi informasi event sebelum mempublikasikan.',
            );
            return;
        }
        if (
            (fields.start_at &&
                fields.end_at &&
                fields.end_at <= fields.start_at) ||
            (fields.start_at &&
                fields.registration_close_at &&
                fields.registration_close_at >= fields.start_at)
        ) {
            setError(
                'Event harus selesai setelah waktu mulai dan registrasi harus ditutup sebelum event dimulai.',
            );
            return;
        }
        if (
            !Number.isSafeInteger(price) ||
            price < 0 ||
            (!draft && paid && price === 0) ||
            !Number.isSafeInteger(quota) ||
            quota < 1 ||
            quota <
                (event
                    ? event.tiket_terjual + getIssuedTickets(event.id).length
                    : 0)
        ) {
            setError(
                'Periksa harga dan kuota tiket. Kuota minimal 1 dan tidak kurang dari jumlah tiket terjual.',
            );
            return;
        }

        const payload = {
            intent: draft ? 'draft' : 'publish',
            nama_event: fields.nama_event.trim(),
            organisasi: fields.organisasi,
            kategori_event: fields.kategori_event,
            deskripsi_event: fields.deskripsi_event,
            lokasi: fields.lokasi,
            start_at: fields.start_at,
            end_at: fields.end_at,
            registration_close_at: fields.registration_close_at,
            harga_tiket: price,
            quota_tiket: quota,
            ...(posterFile ? { poster: posterFile } : {}),
            // PHP only reads multipart bodies on POST, so updates spoof PUT.
            ...(event ? { _method: 'put' } : {}),
        };

        router.post(event ? updateRoute(event.id).url : store().url, payload, {
            forceFormData: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onError: (errors) =>
                setError(
                    Object.values(errors)[0] ??
                        'Event tidak dapat disimpan. Coba lagi.',
                ),
        });
    }

    return (
        <>
            <Head title={title} />
            <p className="mb-5 text-sm">
                <Link href={mine()} className="text-blue-700">
                    Event Saya
                </Link>{' '}
                / {title}
            </p>
            <h1 className="text-[26px] font-bold text-[#101828]">{title}</h1>
            <p className="mt-1 text-sm text-slate-600">
                Isi detail event, lalu publikasikan supaya peserta bisa membeli
                tiket.
            </p>
            <form
                onSubmit={submit}
                className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(250px,29%)]"
            >
                <div className="min-w-0 space-y-5">
                    <Section
                        title="Informasi event"
                        description="Nama dan deskripsi ini tampil di halaman publik event."
                    >
                        {field(
                            'nama_event',
                            'Nama event',
                            'text',
                            'Contoh: Seminar Nasional AI untuk Pendidikan',
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                            {field(
                                'organisasi',
                                'Organisasi penyelenggara',
                                'text',
                                'Contoh: HIMA Teknik Informatika',
                            )}
                            <label className="block space-y-1 text-sm font-medium">
                                <span>Kategori</span>
                                <select
                                    className={inputClass}
                                    value={fields.kategori_event}
                                    onChange={(e) =>
                                        update('kategori_event', e.target.value)
                                    }
                                >
                                    <option value="">Pilih kategori</option>
                                    {home.categories.map(({ name }) => (
                                        <option key={name}>{name}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <label className="block space-y-1 text-sm font-medium">
                            <span>Deskripsi event</span>
                            <textarea
                                className={inputClass}
                                rows={5}
                                maxLength={2000}
                                value={fields.deskripsi_event}
                                onChange={(e) =>
                                    update('deskripsi_event', e.target.value)
                                }
                            />
                            <span className="text-xs text-slate-600">
                                {fields.deskripsi_event.length} / 2.000 karakter
                            </span>
                        </label>
                    </Section>
                    <Section
                        title="Poster"
                        description="JPG, PNG, atau WebP, rasio 4:5, maksimal 2 MB."
                    >
                        <label
                            className="block rounded-lg border-2 border-dashed border-blue-200 bg-blue-50 p-6 text-center text-sm"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                readPoster(e.dataTransfer.files[0]);
                            }}
                        >
                            <img
                                src="/images/event-poster-upload.svg"
                                alt=""
                                className="mx-auto mb-2"
                            />
                            <span className="mb-2 block font-semibold">
                                Seret poster ke sini atau pilih file
                            </span>
                            <input
                                className="max-w-full"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => readPoster(e.target.files[0])}
                            />
                        </label>
                    </Section>
                    <Section
                        title="Waktu & lokasi"
                        description="Registrasi harus ditutup sebelum event dimulai."
                    >
                        <div className="grid gap-4 xl:grid-cols-3">
                            {field('start_at', 'Mulai', 'datetime-local')}
                            {field('end_at', 'Selesai', 'datetime-local')}
                            {field(
                                'registration_close_at',
                                'Registrasi ditutup',
                                'datetime-local',
                            )}
                        </div>
                        {field(
                            'lokasi',
                            'Lokasi',
                            'text',
                            'Contoh: Aula Utama, Gedung Rektorat Lt. 3',
                        )}
                    </Section>
                    <Section
                        title="Tiket"
                        description="Kuota adalah jumlah tiket yang bisa dibeli."
                    >
                        <fieldset className="grid gap-3 sm:grid-cols-2">
                            <legend className="sr-only">Jenis tiket</legend>
                            {[false, true].map((option) => (
                                <label
                                    key={String(option)}
                                    className="flex gap-2 rounded-lg border border-slate-300 p-3 text-sm has-checked:border-blue-600 has-checked:bg-blue-50"
                                >
                                    <input
                                        type="radio"
                                        name="paid"
                                        checked={paid === option}
                                        onChange={() => setPaid(option)}
                                    />
                                    {option ? 'Berbayar' : 'Gratis'}
                                </label>
                            ))}
                        </fieldset>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {paid &&
                                field(
                                    'harga_tiket',
                                    'Harga per tiket (Rp)',
                                    'number',
                                )}
                            {field('quota_tiket', 'Kuota tiket', 'number')}
                        </div>
                    </Section>
                </div>
                <aside className="space-y-4">
                    <Section title="Pratinjau kartu">
                        <div className="overflow-hidden rounded-lg border border-slate-200">
                            <div className="aspect-video bg-slate-100">
                                {fields.img_poster && (
                                    <img
                                        src={fields.img_poster}
                                        alt="Poster event"
                                        className="h-full w-full object-cover"
                                    />
                                )}
                            </div>
                            <div className="space-y-1 p-3 text-sm">
                                <p className="text-slate-600">
                                    {fields.kategori_event || 'Kategori'}
                                </p>
                                <p className="font-semibold">
                                    {fields.nama_event || 'Nama event'}
                                </p>
                                <p>{fields.lokasi || 'Lokasi event'}</p>
                                <p className="font-semibold">
                                    {formatPrice(
                                        paid ? Number(fields.harga_tiket) : 0,
                                    )}
                                </p>
                            </div>
                        </div>
                    </Section>
                    <Section description="Publikasikan agar event muncul di Jelajahi Event, atau simpan sebagai draft.">
                        {error && (
                            <p role="alert" className="text-sm text-red-700">
                                {error}
                            </p>
                        )}
                        <button
                            className={primaryClass + ' disabled:opacity-60'}
                            disabled={saving}
                            type="submit"
                        >
                            {saving
                                ? 'Menyimpan...'
                                : event?.status === 'published'
                                  ? 'Simpan Perubahan'
                                  : 'Publikasikan Event'}
                        </button>
                        {(!event || event.status === 'draft') && (
                            <button
                                className={inputClass}
                                disabled={saving}
                                type="submit"
                                value="draft"
                            >
                                Simpan sebagai Draft
                            </button>
                        )}
                        <Link
                            href={mine()}
                            className="block text-center text-sm text-slate-600"
                        >
                            Batal
                        </Link>
                    </Section>
                </aside>
            </form>
        </>
    );
}
