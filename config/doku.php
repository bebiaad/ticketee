<?php

$env = strtolower((string) env('DOKU_ENV', 'sandbox'));
$defaultBaseUrl = $env === 'production'
    ? 'https://api.doku.com'
    : 'https://api-sandbox.doku.com';

$paymentMethodTypes = array_values(array_filter(array_map(
    static fn (string $type): string => trim($type),
    explode(',', (string) env('DOKU_PAYMENT_METHOD_TYPES', '')),
)));

return [

    /*
    |--------------------------------------------------------------------------
    | DOKU Checkout
    |--------------------------------------------------------------------------
    |
    | Sandbox vs production is selected with DOKU_ENV. DOKU_API_BASE_URL may
    | override the default host for that environment. Never put secrets in
    | frontend / VITE_* variables.
    |
    */

    'env' => $env,

    'client_id' => env('DOKU_CLIENT_ID'),

    'secret_key' => env('DOKU_SECRET_KEY'),

    'api_base_url' => rtrim((string) env('DOKU_API_BASE_URL', $defaultBaseUrl), '/'),

    'checkout_path' => '/'.ltrim((string) env('DOKU_CHECKOUT_PATH', '/checkout/v1/payment'), '/'),

    // Check Status API, used as a fallback when the webhook cannot reach the app.
    'status_path' => '/'.ltrim((string) env('DOKU_STATUS_PATH', '/orders/v1/status/{invoice}'), '/'),

    'notification_url' => env('DOKU_NOTIFICATION_URL', env('APP_URL').'/webhooks/doku'),

    'return_url' => env('DOKU_RETURN_URL', env('APP_URL').'/payments/doku/return'),

    'cancel_url' => env('DOKU_CANCEL_URL', env('APP_URL').'/payments/doku/cancel'),

    'payment_due_minutes' => (int) env('DOKU_PAYMENT_DUE_MINUTES', 720),

    'auto_redirect' => filter_var(env('DOKU_AUTO_REDIRECT', true), FILTER_VALIDATE_BOOL),

    'payment_method_types' => $paymentMethodTypes,

];
