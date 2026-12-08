<?php
namespace App\Services\Doku;

use App\Models\Order;
use App\Models\Profile;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class DokuCheckoutClient
{
    public function __construct(private readonly DokuSignature $signature)
    {}

    /**
     * Create a DOKU Checkout payment session for the order.
     *
     * @return array{payment_url: string, token_id: string|null, expired_date: string|null, request_id: string, raw: array<string, mixed>}
     */
    public function createPayment(Order $order, Profile $customer, string $eventName): array
    {
        [$clientId, $secretKey, $baseUrl] = $this->credentials();
        $path = (string) config('doku.checkout_path');

        $requestId = (string) Str::uuid();
        $timestamp = now()->utc()->format('Y-m-d\TH:i:s\Z');
        $payload   = $this->payload($order, $customer, $eventName);
        $rawBody   = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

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
            $response = $this->http($baseUrl, $clientId, $requestId, $timestamp, $signed['signature'])
                ->withBody($rawBody, 'application/json')
                ->post($path)
                ->throw();
        } catch (ConnectionException $exception) {
            throw new RuntimeException(
                'DOKU Checkout connection failed.',
                previous: $exception,
            );
        } catch (RequestException $exception) {
            throw new RuntimeException(
                'DOKU Checkout request failed: ' . $exception->response->body(),
                previous: $exception,
            );
        }

        /** @var array<string, mixed> $json */
        $json       = $response->json() ?? [];
        $payment    = data_get($json, 'response.payment', []);
        $paymentUrl = data_get($payment, 'url');

        if (! is_string($paymentUrl) || $paymentUrl === '') {
            throw new RuntimeException('DOKU Checkout response did not include payment.url.');
        }

        return [
            'payment_url'  => $paymentUrl,
            'token_id'     => data_get($payment, 'token_id'),
            'expired_date' => data_get($payment, 'expired_date'),
            'request_id'   => $requestId,
            'raw'          => $json,
        ];
    }

    /**
     * Ask DOKU for the latest transaction status of an invoice (Check Status API).
     * GET request: signed like the checkout call, but without a Digest component.
     *
     * @return array{status: string|null, amount: int|null, raw: array<string, mixed>}
     */
    public function checkStatus(string $invoiceNumber): array
    {
        [$clientId, $secretKey, $baseUrl] = $this->credentials();

        $path      = str_replace('{invoice}', rawurlencode($invoiceNumber), (string) config('doku.status_path'));
        $requestId = (string) Str::uuid();
        $timestamp = now()->utc()->format('Y-m-d\TH:i:s\Z');
        $signature = $this->signature->sign(
            $this->signature->componentString($clientId, $requestId, $timestamp, $path),
            $secretKey,
        );

        try {
            $response = $this->http($baseUrl, $clientId, $requestId, $timestamp, $signature)->get($path);
        } catch (ConnectionException $exception) {
            throw new RuntimeException('DOKU Check Status connection failed.', previous: $exception);
        }

        /** @var array<string, mixed> $json */
        $json = $response->json() ?? [];

        // DOKU answers 404 when the buyer has not started a transaction yet.
        if ($response->status() === 404) {
            return ['status' => null, 'amount' => null, 'raw' => $json];
        }

        if ($response->failed()) {
            throw new RuntimeException('DOKU Check Status request failed: ' . $response->body());
        }

        $status = data_get($json, 'transaction.status');
        $amount = data_get($json, 'order.amount');

        return [
            'status' => is_string($status) && $status !== '' ? strtoupper($status) : null,
            'amount' => is_numeric($amount) ? (int) $amount : null,
            'raw'    => $json,
        ];
    }

    /**
     * @return array{0: string, 1: string, 2: string}
     */
    private function credentials(): array
    {
        $clientId  = (string) config('doku.client_id');
        $secretKey = (string) config('doku.secret_key');

        if ($clientId === '' || $secretKey === '') {
            throw new RuntimeException('DOKU credentials are not configured.');
        }

        return [$clientId, $secretKey, (string) config('doku.api_base_url')];
    }

    private function http(string $baseUrl, string $clientId, string $requestId, string $timestamp, string $signature): PendingRequest
    {
        return Http::baseUrl($baseUrl)
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->retry(2, 200, fn(\Throwable $exception): bool => $exception instanceof ConnectionException, throw: false)
            ->withHeaders([
                'Client-Id'         => $clientId,
                'Request-Id'        => $requestId,
                'Request-Timestamp' => $timestamp,
                'Signature'         => $signature,
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Order $order, Profile $customer, string $eventName): array
    {
        $body = [
            'order'    => [
                'amount'              => $order->total_harga,
                'invoice_number'      => $order->invoice_number,
                'currency'            => 'IDR',
                'callback_url'        => $this->returnUrl($order),
                'callback_url_result' => $this->returnUrl($order),
                'callback_url_cancel' => $this->cancelUrl($order),
                'auto_redirect'       => (bool) config('doku.auto_redirect'),
                'line_items'          => [
                    [
                        'name'     => Str::limit($eventName !== '' ? $eventName : 'Tiket event', 255),
                        'price'    => (int) ($order->total_harga / max(1, $order->jumlah_tiket)),
                        'quantity' => $order->jumlah_tiket,
                    ],
                ],
            ],
            'payment'  => [
                'payment_due_date' => (int) config('doku.payment_due_minutes', 720),
            ],
            'customer' => [
                'id'    => $customer->id,
                'name'  => $customer->nama() !== '' ? $customer->nama() : 'Ticketee User',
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
        return route('payments.doku.return', $this->callbackParams($order));
    }

    private function cancelUrl(Order $order): string
    {
        return route('payments.doku.cancel', $this->callbackParams($order));
    }

    /**
     * Plain (unsigned) callback query: DOKU rejects callback URLs longer than 255 characters.
     * The random return_token is what authorizes the callback.
     *
     * @return array{invoice: string, token: string}
     */
    private function callbackParams(Order $order): array
    {
        $token = (string) $order->return_token;

        if ($token === '') {
            throw new RuntimeException('Order is missing a return token for DOKU callbacks.');
        }

        return [
            'invoice' => $order->invoice_number,
            'token'   => $token,
        ];
    }
}
