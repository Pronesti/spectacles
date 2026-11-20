<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class SetlistFmCityData extends Data
{
    public function __construct(
        public readonly string $id,
        public readonly string $name,
        public readonly ?string $state,
        public readonly ?string $stateCode,
        public readonly string $countryCode,
    ) {}
}
