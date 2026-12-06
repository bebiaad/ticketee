<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\DokuWebhookNotification;
use App\Models\Order;
use App\Services\Doku\DokuSignature;
use App\Services\Orders\MarkOrderPaid;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class DokuWebhookController extends Controller
{
    public function __invoke(
        Request $request,
        DokuSignature $signature,
        MarkOrderPaid $markOrderPaid,
    ): Response {
        $rawBody = $request->getContent();
        $clientId = (string) $request->header('Client-Id', '');
        $requestId = (string) $request->header('Request-Id', '');
        $timestamp = (string) $request->header('Request-Timestamp', '');
        $providedSignature = (string) $request->header('Signature', '');
        $requestTarget = '/'.$request->path();

        if ($requestId === '' || $clientId === '' || $timestamp === '' || $providedSignature === '') {
            return response('Missing DOKU headers', 400);
        }

        $valid = $signature->verify(
            $clientId,
            $requestId,
            $timestamp,
            $requestTarget,
            $rawBody,
            $providedSignature,
            (string) config('doku.secret_key'),
            (string) config('doku.client_id'),
        );

        if (! $valid) {
            Log::warning('Rejected DOKU webhook with invalid signature.', [
                'request_id' => $requestId,
            ]);

            return response('Invalid signature', 401);
        }

        /** @var array<string, mixed> $payload */
        $payload = json_decode($rawBody, true) ?? [];
        $invoiceNumber = (string) data_get($payload, 'order.invoice_number', '');
        $transactionStatus = strtoupper((string) data_get($payload, 'transaction.status', ''));

        try {
            DB::transaction(function () use (
                $requestId,
                $invoiceNumber,
                $transactionStatus,
                $payload,
                $markOrderPaid,
            ) {
                $existing = DokuWebhookNotification::query()
                    ->where('request_id', $requestId)
                    ->lockForUpdate()
                    ->first();

                if ($existing !== null) {
                    return;
                }

                DokuWebhookNotification::create([
                    'request_id' => $requestId,
                    'invoice_number' => $invoiceNumber !== '' ? $invoiceNumber : null,
                    'transaction_status' => $transactionStatus !== '' ? $transactionStatus : null,
                    'payload' => $payload,
                    'processed_at' => now(),
                ]);

                // Checkout may emit FAILED while the buyer retries another method.
                if ($transactionStatus !== 'SUCCESS' || $invoiceNumber === '') {
                    return;
                }

                $order = Order::query()
                    ->where('invoice_number', $invoiceNumber)
                    ->first();

                if ($order === null || $order->status === OrderStatus::Paid) {
                    return;
                }

                $channel = (string) data_get($payload, 'channel.id', data_get($payload, 'channel.name', 'QRIS'));
                // MarkOrderPaid locks the order; DOKU SUCCESS remains source of truth
                // even after local cancel when quota still allows fulfillment.
                $markOrderPaid->handle($order, $channel !== '' ? $channel : 'QRIS');
            });
        } catch (Throwable $exception) {
            Log::error('DOKU webhook processing failed.', [
                'request_id' => $requestId,
                'message' => $exception->getMessage(),
            ]);

            return response('Processing error', 500);
        }

        return response('OK', 200);
    }
}
