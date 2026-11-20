<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ManualTourOptionData extends Data
{
    public function __construct(
        public readonly bool $manual,
        public readonly ?ProviderRefData $ref,
        public readonly TourValuesData $values,
        public readonly string $url,
        public readonly string $artistMbid,
        public readonly ?string $selection,
        public readonly ?string $localId,
    ) {}
}
