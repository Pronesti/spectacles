<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ProviderProofData extends Data
{
    /**
     * @param  array<mixed>|null  $payload
     */
    public function __construct(
        public readonly ?int $v = null,
        public readonly ?string $kind = null,
        public readonly ?array $payload = null,
        public readonly ?int $expiresAt = null,
    ) {}
}
