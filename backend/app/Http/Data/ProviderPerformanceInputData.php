<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderPerformanceInputData extends Data
{
    public function __construct(
        public readonly ?ProviderRefInputData $ref = null,
        public readonly ?string $url = null,
        public readonly ?CalendarDateData $date = null,
        public readonly ?ProviderEntityInputData $artist = null,
        public readonly ?ProviderEntityInputData $tour = null,
        public readonly ?ProviderEntityInputData $venue = null,
        public readonly ?string $time = null,
        public readonly ?string $timezone = null,
        public readonly Optional|string|null $tourName = new Optional,
        public readonly Optional|SetlistOverviewData $setlist = new Optional,
    ) {}
}
