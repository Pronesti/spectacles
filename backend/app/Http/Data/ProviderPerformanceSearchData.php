<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderPerformanceSearchData extends Data
{
    public function __construct(
        public readonly string $period,
        public readonly Optional|string|null $q = new Optional,
        public readonly Optional|string $artistUuid = new Optional,
        public readonly Optional|string $artistMbid = new Optional,
        public readonly Optional|string $artistName = new Optional,
        public readonly Optional|string $cursor = new Optional,
        public readonly Optional|string $venueUrl = new Optional,
        public readonly Optional|string $venueId = new Optional,
        public readonly Optional|string $venueName = new Optional,
        public readonly Optional|string $tourId = new Optional,
        public readonly Optional|string $tourName = new Optional,
        public readonly Optional|string $date = new Optional,
        public readonly Optional|int $year = new Optional,
        public readonly Optional|string $countryCode = new Optional,
        public readonly Optional|string $cityId = new Optional,
        public readonly Optional|string $cityName = new Optional,
        public readonly Optional|string $stateCode = new Optional,
        public readonly Optional|string $state = new Optional,
    ) {}

    public function cursorScope(): string
    {
        $filters = $this->except('cursor')->toArray();
        if (is_int($this->year)) {
            $filters['year'] = (string) $this->year;
        }
        ksort($filters);

        return hash('sha256', json_encode($filters) ?: '');
    }
}
