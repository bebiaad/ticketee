import { Head } from '@inertiajs/react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export default function Home() {
    return (
        <>
            <Head title="Home" />
            <Navbar />
            <section className="py-16 md:py-24">

                <div className="mx-auto max-w-7xl px-6">
                    <div className="grid items-center gap-12 lg:grid-cols-12">
                        {/* kiri */}
                        <div className="lg:col-span-6">
                            <h1 className="mt-12 text-3xl leading-[1.15] font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                                Discover & Experience Events Near You, or Host Your
                                Own
                            </h1>

                            <p className="mt-6 text-lg leading-relaxed text-slate-600">
                                Buy tickets instantly, browse a vibrant community,
                                or manage your organization's events and sales
                                effortlessly.
                            </p>

                            <div className="flex-start mt-8 flex items-start gap-4">
                                <a
                                    href="#"
                                    className="item-center inline-flex gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                                >
                                    Explore Events
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke-width="1.5"
                                        stroke="currentColor"
                                        className="size-6"
                                    >
                                        <path
                                            stroke-linecap="round"
                                            stroke-linejoin="round"
                                            d="M17.25 8.25 21 12m0 0-3.75 3.75M21 12H3"
                                        />
                                    </svg>
                                </a>
                                <a
                                    href="#"
                                    className="rounded-xl border-2 border-blue-500 px-6 py-3.5 text-sm font-semibold text-blue-600 transition hover:bg-blue-50"
                                >
                                    Create Your Events
                                </a>
                            </div>

                            <div className="mt-8 flex items-center gap-2 text-sm text-slate-500">
                                <span>Make your event merrier with us.</span>
                            </div>
                        </div>

                        {/* kanan */}
                        <div className="relative flex justify-center lg:col-span-6">
                            <img
                                src="/images/HomePage_LandingHero.jpg"
                                alt="Landing Hero"
                                className="h-auto w-full max-w-3xl object-contain"
                                loading="eager"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Featured events */}
            <section className="bg-slate-100/80 py-16 md:py-24">
                <div className="mx-auto max-w-7xl px-6">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 sm:items-center sm:gap-x-6">
                        <h2 className="text-2xl leading-[1.15] font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                            Featured Events
                        </h2>

                        <p className="col-span-2 text-base leading-relaxed text-slate-600 sm:col-span-1 sm:col-start-1 sm:row-start-2 sm:text-lg">
                            See active events you can join right now
                        </p>

                        <a href="#" className="group col-start-2 row-start-1 inline-flex min-h-11 items-center justify-self-end whitespace-nowrap text-sm font-semibold text-blue-600 transition hover:text-blue-700 sm:row-span-2 sm:self-center">
                            See More
                            <svg className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                            </svg>
                        </a>
                    </div>

                    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {[1, 2, 3].map((eventId) => (
                            <article
                                key={eventId}
                                className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-md"
                            >
                                <div className="relative aspect-3/2 w-full overflow-hidden bg-blue-500">
                                    <img
                                        src="/images/TemplateThumbnailImage.jpg"
                                        alt=""
                                        className="absolute inset-0 h-full w-full object-cover"
                                        loading="lazy"
                                    />
                                </div>
                                <div className="flex flex-1 flex-col p-4">
                                    <h3 className="text-base font-bold text-slate-900">
                                        Lorem ipsum
                                    </h3>
                                    <p className="mt-1 text-sm leading-snug text-slate-700">
                                        Lorem ipsum dolor sit amet, tensei shitara
                                        slime datta ken
                                    </p>
                                    <div className="mt-auto flex items-center justify-between pt-3 text-xs text-slate-600">
                                        <p>YYYY/MM/DD</p>
                                        <p>$100</p>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section className="bg-blue-50 py-16 md:py-24">
                <div className="mx-auto max-w-7xl px-6">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 sm:items-center sm:gap-x-6">
                        <h2 className="text-2xl leading-[1.15] font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                            How It Works
                        </h2>

                        <p className="col-span-2 text-base leading-relaxed text-slate-600 sm:col-span-1 sm:col-start-1 sm:row-start-2 sm:text-lg">
                            See what you are—attendees or organizer?
                        </p>
                    </div>

                    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                            {
                                title: 'For Attendees:',
                                subtitle: 'Find & Buy Tickets',
                            },
                            {
                                title: 'For Organizers:',
                                subtitle: 'Create & Sell Events',
                            },
                            {
                                title: 'Easy Ticket',
                                subtitle: 'Management',
                            },
                        ].map((item, index) => (
                            <div
                                key={index}
                                className="flex flex-col items-center text-center"
                            >
                                <div className="aspect-square w-full max-w-48 overflow-hidden rounded-sm bg-blue-500">
                                    <img
                                        src="/images/TemplateSquareImage.jpg"
                                        alt=""
                                        className="h-full w-full object-cover"
                                        loading="lazy"
                                    />
                                </div>
                                <h3 className="mt-4 text-base font-bold text-slate-900">
                                    {item.title}
                                    <br />
                                    {item.subtitle}
                                </h3>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <Footer />
        </>
    );
}
