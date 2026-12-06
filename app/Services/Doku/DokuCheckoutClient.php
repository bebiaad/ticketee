<?php

namespace App\Services\Doku;

use App\Models\Order;
use App\Models\Profile;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use RuntimeException;

class DokuCheckoutClient
{
    public function __construct(private readonly DokuSignature $signature) {}

    /**
     * Create a DOKU Checkout payment session for the order.
     *
     * @return array{payment_url: string, token_id: string|null, expired_date: string|null, request_id: string, raw: array<string, mixed>}
     */
    public function createPayment(Order $order, Profile $customer, string $eventName): array
    {
        $clientId = (string) config('doku.client_id');
        $secretKey = (string) config('doku.secret_key');
        $baseUrl = (string) config('doku.api_base_url');
        $path = (string) config('doku.checkout_path');

        if ($clientId === '' || $secretKey === '') {
            throw new RuntimeException('DOKU credentials are not configured.');
        }

        $requestId = (string) Str::uuid();
        $timestamp = now()->utc()->format('Y-m-d\TH:i:s\Z');
        $payload = $this->payload($order, $customer, $eventName);
        $rawBody = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        if ($rawBody === false) {
            throw new RuntimeException('Unable to encode DOKU checkout payload.');
        }

        $signed = $this->signature->signRequest(
            $clientId,
            $requestId,
            $timestamp,
            $path,
            $rawBody,
            $secretKey,
        );

        try {
            $response = Http::baseUrl($baseUrl)
                ->connectTimeout(5)
                ->timeout(20)
                ->retry(2, 200, fn (\Throwable $exception): bool => $exception instanceof ConnectionException)
                ->withBody($rawBody, 'application/json')
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signed['signature'],
                    'Content-Type' => 'application/json',
                ])
                ->post($path)
                ->throw();
        } catch (ConnectionException $exception) {
            throw new RuntimeException(
                'DOKU Checkout connection failed.',
                previous: $exception,
            );
        } catch (RequestException $exception) {
            throw new RuntimeException(
                'DOKU Checkout request failed: '.$exception->response->body(),
                previous: $exception,
            );
        }

        /** @var array<string, mixed> $json */
        $json = $response->json() ?? [];
        $payment = data_get($json, 'response.payment', []);
        $paymentUrl = data_get($payment, 'url');

        if (! is_string($paymentUrl) || $paymentUrl === '') {
            throw new RuntimeException('DOKU Checkout response did not include payment.url.');
        }

        return [
            'payment_url' => $paymentUrl,
            'token_id' => data_get($payment, 'token_id'),
            'expired_date' => data_get($payment, 'expired_date'),
            'request_id' => $requestId,
            'raw' => $json,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Order $order, Profile $customer, string $eventName): array
    {
        $body = [
            'order' => [
                'amount' => $order->amount,
                'invoice_number' => $order->invoice_number,
                'currency' => 'IDR',
                'callback_url' => $this->returnUrl($order),
                'callback_url_result' => $this->returnUrl($order),
                'callback_url_cancel' => $this->cancelUrl($order),
                'auto_redirect' => (bool) config('doku.auto_redirect'),
                'line_items' => [
                    [
                        'name' => Str::limit($eventName !== '' ? $eventName : 'Tiket event', 255),
                        'price' => (int) ($order->amount / max(1, $order->quantity)),
                        'quantity' => $order->quantity,
                    ],
                ],
            ],
            'payment' => [
                'payment_due_date' => (int) config('doku.payment_due_minutes', 720),
            ],
            'customer' => [
                'id' => $customer->id,
                'name' => $customer->nama() !== '' ? $customer->nama() : 'Ticketee User',
                'email' => $customer->email,
            ],
        ];

        $methods = config('doku.payment_method_types', []);
        if (is_array($methods) && $methods !== []) {
            $body['payment']['payment_method_types'] = array_values($methods);
        }

        $notificationUrl = (string) config('doku.notification_url');
        if ($notificationUrl !== '') {
            $body['additional_info'] = [
                'override_notification_url' => $notificationUrl,
            ];
        }

        return $body;
    }

    private function returnUrl(Order $order): string
    {
        return URL::temporarySignedRoute(
            'payments.doku.return',
            $this->callbackExpiry($order),
            $this->callbackParams($order),
        );
    }

    private function cancelUrl(Order $order): string
    {
        return URL::temporarySignedRoute(
            'payments.doku.cancel',
            $this->callbackExpiry($order),
            $this->callbackParams($order),
        );
    }

    /**
     * @return array{invoice: string, token: string, event: string}
     */
    private function callbackParams(Order $order): array
    {
        $token = (string) $order->return_token;

        if ($token === '') {
            throw new RuntimeException('Order is missing a return token for DOKU callbacks.');
        }

        return [
            'invoice' => $order->invoice_number,
            'token' => $token,
            'event' => $order->event_id,
        ];
    }

    private function callbackExpiry(Order $order): \DateTimeInterface
    {
        $fallback = now()->addMinutes((int) config('doku.payment_due_minutes', 720) + 60);

        return $order->payment_due_at?->copy()->addHour() ?? $fallback;
    }
}
