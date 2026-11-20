<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderLocatorData extends Data
{
    public function __construct(
        public readonly ProviderRefData $ref,
        public readonly string $url,
        public readonly string $period,
        public readonly Optional|string $source = new Optional,
        public readonly Optional|ManualPerformanceData $manual = new Optional,
    ) {}
}
