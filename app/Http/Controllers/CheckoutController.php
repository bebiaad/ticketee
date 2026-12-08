<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Http\Requests\StoreCheckoutOrderRequest;
use App\Jobs\SendOrderETickets;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Services\Orders\CancelOrder;
use App\Services\Orders\CreateCheckoutOrder;
use App\Services\Orders\SyncDokuPaymentStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class CheckoutController extends Controller
{
    public function show(Request $request, string $event): Response
    {
        return Inertia::render('EventCheckoutPage', [
            'event' => $event,
            'quantity' => max(1, (int) $request->query('quantity', 1)),
        ]);
    }

    public function store(
        StoreCheckoutOrderRequest $request,
        Event $event,
        CreateCheckoutOrder $createCheckoutOrder,
    ): RedirectResponse|SymfonyResponse {
        /** @var Profile $user */
        $user = $request->user();

        abort_unless($event->status === 'published', 404);

        /** @var list<array{name: string, email: string}> $tickets */
        $tickets = $request->validated('tickets');

        $result = $createCheckoutOrder->handle($user, $event, $tickets);
        $order = $result['order'];

        if ($result['payment_url']) {
            return Inertia::location($result['payment_url']);
        }

        return redirect()->route('events.success', [
            'event' => $event->id,
            'order' => $order->invoice_number,
        ]);
    }

    public function payment(Request $request, string $event, SyncDokuPaymentStatus $syncPayment): Response|RedirectResponse
    {
        $order = $this->findOwnedOrder($request, $event, (string) $request->query('order'));

        if ($order !== null) {
            // Webhooks cannot reach localhost: ask DOKU directly when still pending.
            $order = $syncPayment->handle($order);

            if ($order->status === OrderStatus::Paid) {
                return redirect()->route('events.success', [
                    'event' => $order->event_id,
                    'order' => $order->invoice_number,
                ]);
            }
        }

        return Inertia::render('PaymentPage', [
            'eventId' => $event,
            'orderId' => $order !== null ? $order->invoice_number : $request->query('order'),
            'order' => $order?->loadMissing('tickets')->toFrontend(),
            'dashboard' => $request->boolean('dashboard'),
            'pendingPayment' => $order?->status === OrderStatus::Pending,
            'pollUrl' => $order !== null ? route('orders.status', $order) : null,
        ]);
    }

    public function success(Request $request, string $event): Response
    {
        $order = $this->findOwnedOrder($request, $event, (string) $request->query('order'));

        return Inertia::render('PaymentSuccessPage', [
            'event' => $event,
            'orderId' => $order !== null ? $order->invoice_number : $request->query('order'),
            'order' => $order?->loadMissing('tickets')->toFrontend(),
            'dashboard' => $request->boolean('dashboard'),
        ]);
    }

    public function cancel(Request $request, Event $event, CancelOrder $cancelOrder): RedirectResponse
    {
        $order = $this->findOwnedOrder($request, $event->id, (string) $request->query('order'));

        if ($order !== null) {
            $cancelOrder->handle($order);
        }

        return redirect()->route('events.show', $event)
            ->with('status', 'Pesanan dibatalkan.');
    }

    /** "Kirim ulang e-tiket": emails every ticket of the buyer's paid order again. */
    public function resendTickets(Request $request, Order $order): RedirectResponse
    {
        abort_unless($order->user_id === $request->user()?->getAuthIdentifier(), 404);

        if ($order->status !== OrderStatus::Paid) {
            throw ValidationException::withMessages([
                'order' => 'E-tiket hanya bisa dikirim untuk pesanan yang sudah lunas.',
            ]);
        }

        SendOrderETickets::dispatch($order->id, resend: true);

        $sent = $order->tickets()->get()
            ->filter(fn ($ticket) => $ticket->email_status['is_sent'] ?? false)
            ->count();

        return back()->with('status', $sent === $order->jumlah_tiket
            ? 'E-tiket sudah dikirim ulang ke email peserta.'
            : 'Sebagian e-tiket gagal dikirim. Coba lagi beberapa saat lagi.');
    }

    public function status(Request $request, Order $order, SyncDokuPaymentStatus $syncPayment): JsonResponse
    {
        abort_unless($order->user_id === $request->user()?->getAuthIdentifier(), 404);

        $order = $syncPayment->handle($order);
        $order->loadMissing('tickets');

        return response()->json([
            'order' => $order->toFrontend(),
        ]);
    }

    private function findOwnedOrder(Request $request, string $eventId, string $invoiceNumber): ?Order
    {
        if ($invoiceNumber === '' || $request->user() === null) {
            return null;
        }

        return Order::query()
            ->with('tickets')
            ->where('invoice_number', $invoiceNumber)
            ->where('event_id', $eventId)
            ->where('user_id', $request->user()->getAuthIdentifier())
            ->first();
    }
}
