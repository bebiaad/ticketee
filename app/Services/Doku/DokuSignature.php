<?php

namespace App\Services\Doku;

class DokuSignature
{
    /**
     * Build the Digest header value: Base64(SHA-256(raw JSON body)).
     */
    public function digest(string $rawBody): string
    {
        return base64_encode(hash('sha256', $rawBody, true));
    }

    /**
     * Build the component string DOKU signs for non-SNAP request headers.
     */
    public function componentString(
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        ?string $digest = null,
    ): string {
        $lines = [
            'Client-Id:'.$clientId,
            'Request-Id:'.$requestId,
            'Request-Timestamp:'.$requestTimestamp,
            'Request-Target:'.$requestTarget,
        ];

        if ($digest !== null && $digest !== '') {
            $lines[] = 'Digest:'.$digest;
        }

        return implode("\n", $lines);
    }

    /**
     * Create a Signature header value: HMACSHA256=<base64>.
     */
    public function sign(string $componentString, string $secretKey): string
    {
        $hmac = base64_encode(hash_hmac('sha256', $componentString, $secretKey, true));

        return 'HMACSHA256='.$hmac;
    }

    /**
     * @return array{digest: string, signature: string}
     */
    public function signRequest(
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        string $rawBody,
        string $secretKey,
    ): array {
        $digest = $this->digest($rawBody);
        $signature = $this->sign(
            $this->componentString($clientId, $requestId, $requestTimestamp, $requestTarget, $digest),
            $secretKey,
        );

        return [
            'digest' => $digest,
            'signature' => $signature,
        ];
    }

    /**
     * Verify an inbound DOKU notification Signature using constant-time compare.
     */
    public function verify(
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        string $rawBody,
        string $providedSignature,
        string $secretKey,
        string $expectedClientId,
    ): bool {
        if (! hash_equals($expectedClientId, $clientId)) {
            return false;
        }

        $expected = $this->signRequest(
            $clientId,
            $requestId,
            $requestTimestamp,
            $requestTarget,
            $rawBody,
            $secretKey,
        )['signature'];

        return hash_equals($expected, trim($providedSignature));
    }
}
