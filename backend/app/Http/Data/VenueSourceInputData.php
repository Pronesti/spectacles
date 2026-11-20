<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class VenueSourceInputData extends Data
{
    public function __construct(
        public readonly ?string $externalId = null,
        public readonly ?string $url = null,
    ) {}
}
