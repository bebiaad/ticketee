<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DokuPaymentController extends Controller
{
    public function returning(Request $request): Response|RedirectResponse
    {
        $order = $this->resolveOrder($request);

        if ($order === null) {
            return Inertia::render('PaymentSuccessPage', [
                'event' => (string) $request->query('event', ''),
                'orderId' => (string) $request->query('invoice', ''),
                'order' => null,
                'dashboard' => false,
                'pendingPayment' => false,
            ]);
        }

        if ($order->status === OrderStatus::Paid) {
            return redirect()->route('events.success', [
                'event' => $order->event_id,
                'order' => $order->invoice_number,
            ]);
        }

        return Inertia::render('PaymentPage', [
            'eventId' => $order->event_id,
            'orderId' => $order->invoice_number,
            'order' => $order->loadMissing('tickets')->toFrontend(),
            'dashboard' => false,
            'pendingPayment' => true,
            'pollUrl' => route('orders.status', $order),
        ]);
    }

    public function cancel(Request $request): RedirectResponse
    {
        $order = $this->resolveOrder($request);

        if ($order?->status->isOpen()) {
            $order->update([
                'status' => OrderStatus::Cancelled,
                'cancelled_at' => now(),
            ]);
        }

        if ($order !== null) {
            return redirect()->route('events.show', $order->event_id)
                ->with('status', 'Pembayaran dibatalkan. Kamu bisa memesan lagi kapan saja.');
        }

        return redirect()->route('events.index')
            ->with('status', 'Pembayaran dibatalkan.');
    }

    private function resolveOrder(Request $request): ?Order
    {
        $invoice = (string) $request->query('invoice', $request->query('order', ''));

        if ($invoice === '') {
            return null;
        }

        $query = Order::query()->with('tickets')->where('invoice_number', $invoice);

        if ($request->user() !== null) {
            $query->where('user_id', $request->user()->getAuthIdentifier());
        }

        return $query->first();
    }
}
