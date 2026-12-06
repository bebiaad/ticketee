<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Http\Requests\StoreCheckoutOrderRequest;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Services\Orders\CancelOrder;
use App\Services\Orders\CreateCheckoutOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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

    public function payment(Request $request, string $event): Response
    {
        $order = $this->findOwnedOrder($request, $event, (string) $request->query('order'));

        return Inertia::render('PaymentPage', [
            'eventId' => $event,
            'orderId' => $order !== null ? $order->invoice_number : $request->query('order'),
            'order' => $order?->loadMissing('tickets')->toFrontend(),
            'dashboard' => $request->boolean('dashboard'),
            'pendingPayment' => $order?->status === OrderStatus::PendingPayment,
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

    public function status(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()?->getAuthIdentifier(), 404);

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
