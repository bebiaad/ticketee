<?php

use App\Services\Doku\DokuSignature;

beforeEach(function () {
    $this->signature = new DokuSignature;
    $this->clientId = 'MCH-0001-10791114622547';
    $this->requestId = 'cc682442-6c22-493e-8121-b9ef6b3fa728';
    $this->timestamp = '2020-08-11T08:45:42Z';
    $this->target = '/checkout/v1/payment';
    $this->secret = 'test-secret-key';
    $this->body = '{"order":{"amount":20000,"invoice_number":"ORD-2612-ABCD"}}';
});

test('digest is base64 sha256 of the raw body', function () {
    expect($this->signature->digest($this->body))
        ->toBe(base64_encode(hash('sha256', $this->body, true)));
});

test('signRequest builds an HMACSHA256 signature header', function () {
    $signed = $this->signature->signRequest(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        $this->target,
        $this->body,
        $this->secret,
    );

    expect($signed['signature'])->toStartWith('HMACSHA256=')
        ->and($signed['digest'])->not->toBeEmpty();

    $expected = $this->signature->sign(
        $this->signature->componentString(
            $this->clientId,
            $this->requestId,
            $this->timestamp,
            $this->target,
            $signed['digest'],
        ),
        $this->secret,
    );

    expect($signed['signature'])->toBe($expected);
});

test('verify accepts a matching signature and client id', function () {
    $signed = $this->signature->signRequest(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        '/webhooks/doku',
        $this->body,
        $this->secret,
    );

    expect($this->signature->verify(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        '/webhooks/doku',
        $this->body,
        $signed['signature'],
        $this->secret,
        $this->clientId,
    ))->toBeTrue();
});

test('verify rejects a wrong client id or tampered signature', function () {
    $signed = $this->signature->signRequest(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        '/webhooks/doku',
        $this->body,
        $this->secret,
    );

    expect($this->signature->verify(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        '/webhooks/doku',
        $this->body,
        $signed['signature'],
        $this->secret,
        'WRONG-CLIENT',
    ))->toBeFalse();

    expect($this->signature->verify(
        $this->clientId,
        $this->requestId,
        $this->timestamp,
        '/webhooks/doku',
        $this->body,
        'HMACSHA256=not-valid',
        $this->secret,
        $this->clientId,
    ))->toBeFalse();
});
