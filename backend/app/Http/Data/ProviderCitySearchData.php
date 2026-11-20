<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderCitySearchData extends Data
{
    public function __construct(
        public readonly string $name,
        public readonly Optional|string $countryCode = new Optional,
        public readonly Optional|string $stateCode = new Optional,
        public readonly Optional|string $state = new Optional,
    ) {}
}
