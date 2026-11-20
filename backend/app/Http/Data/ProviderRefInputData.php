<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ProviderRefInputData extends Data
{
    public function __construct(
        public readonly ?string $provider = null,
        public readonly ?string $resourceType = null,
        public readonly ?string $externalId = null,
    ) {}
}
