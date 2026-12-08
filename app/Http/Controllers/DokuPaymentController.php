<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Orders\CancelOrder;
use App\Services\Orders\SyncDokuPaymentStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

class DokuPaymentController extends Controller
{
    public function returning(Request $request, SyncDokuPaymentStatus $syncPayment): Response|RedirectResponse
    {
        // The return URL is authorized by its token, so a guest may trigger the
        // status check too; it only ever fulfills an order DOKU reports as paid.
        $order = $syncPayment->handle($this->resolveSignedOrder($request));

        if ($order->status === OrderStatus::Paid) {
            if ($this->ownsOrder($request, $order)) {
                return redirect()->route('events.success', [
                    'event' => $order->event_id,
                    'order' => $order->invoice_number,
                ]);
            }

            return redirect()->route('login', [
                'redirect' => route('events.success', [
                    'event' => $order->event_id,
                    'order' => $order->invoice_number,
                ]),
            ]);
        }

        if ($this->ownsOrder($request, $order)) {
            return Inertia::render('PaymentPage', [
                'eventId' => $order->event_id,
                'orderId' => $order->invoice_number,
                'order' => $order->loadMissing('tickets')->toFrontend(),
                'dashboard' => false,
                'pendingPayment' => true,
                'pollUrl' => route('orders.status', $order),
            ]);
        }

        return Inertia::render('PaymentPage', [
            'eventId' => $order->event_id,
            'orderId' => $order->invoice_number,
            'order' => $order->toPublicFrontend(),
            'dashboard' => false,
            'pendingPayment' => true,
            'pollUrl' => null,
            'requiresLogin' => true,
        ]);
    }

    /**
     * DOKU redirects buyers here with GET. Do not change order state.
     */
    public function cancelLanding(Request $request): Response
    {
        $order = $this->resolveSignedOrder($request);

        return Inertia::render('DokuCancelConfirmPage', [
            'eventId' => $order->event_id,
            'orderId' => $order->invoice_number,
            'cancelAction' => URL::temporarySignedRoute(
                'payments.doku.cancel.store',
                $this->signatureExpiry($order),
                $this->signedParams($order),
            ),
            'order' => $order->toPublicFrontend(),
        ]);
    }

    public function cancel(Request $request, CancelOrder $cancelOrder): RedirectResponse
    {
        $order = $this->resolveSignedOrder($request);
        $cancelOrder->handle($order);

        return redirect()->route('events.show', $order->event_id)
            ->with('status', 'Pembayaran dibatalkan. Kamu bisa memesan lagi kapan saja.');
    }

    /**
     * Authorize a DOKU callback by invoice + return_token. These URLs are not signed
     * because DOKU caps callback URLs at 255 characters.
     */
    private function resolveSignedOrder(Request $request): Order
    {
        $invoice = (string) $request->query('invoice', '');

        $order = $invoice === ''
            ? null
            : Order::query()->where('invoice_number', $invoice)->first();

        $expected = (string) $order?->return_token;

        if ($order === null || $expected === '' || ! hash_equals($expected, (string) $request->query('token'))) {
            abort(403);
        }

        return $order;
    }

    private function ownsOrder(Request $request, Order $order): bool
    {
        return $request->user()?->getAuthIdentifier() === $order->user_id;
    }

    /**
     * @return array{invoice: string, token: string}
     */
    private function signedParams(Order $order): array
    {
        return [
            'invoice' => $order->invoice_number,
            'token' => (string) $order->return_token,
        ];
    }

    private function signatureExpiry(Order $order): \DateTimeInterface
    {
        $fallback = now()->addMinutes((int) config('doku.payment_due_minutes', 720) + 60);

        return $order->paymentDueAt()?->addHour() ?? $fallback;
    }
}
