<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the tickets page', function () {
    $this->get(route('tickets.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('TiketSayaPage'));
});

test('the ticket detail route renders the ticket detail page', function () {
    expect(route('tickets.show', 'TKT-7Q2M-91XA', false))->toBe('/tiket-saya/TKT-7Q2M-91XA');

    $this->get(route('tickets.show', 'TKT-7Q2M-91XA'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('TicketDetailPage')
            ->where('ticketCode', 'TKT-7Q2M-91XA'));
});

test('the ticket code and "Lihat tiket" both link to the ticket detail page', function () {
    // There is no JS test runner, so check the page source: every ticket row
    // link must go to tickets.show for the ticket code, never to the event page.
    $source = file_get_contents(resource_path('js/pages/TiketSayaPage.jsx'));

    preg_match_all('/<Link\s+href=\{(\w+)\(\s*([\w.]+),?\s*\)\}[^>]*>\s*(.*?)\s*<\/Link>/s', $source, $links, PREG_SET_ORDER);
    $rowLinks = collect($links)->mapWithKeys(fn (array $link) => [trim($link[3]) => [$link[1], $link[2]]]);

    expect($rowLinks->get('Lihat tiket'))->toBe(['ticketShow', 'ticket.kode_tiket'])
        ->and($rowLinks->get('{ticket.kode_tiket}'))->toBe(['ticketShow', 'ticket.kode_tiket'])
        ->and($source)->toContain("show as ticketShow } from '@/routes/tickets'")
        ->not->toContain('eventShow');
});
