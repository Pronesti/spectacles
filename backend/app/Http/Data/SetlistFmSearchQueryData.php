<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class SetlistFmSearchQueryData extends Data
{
    public function __construct(
        public readonly int $p,
        public readonly Optional|string $artistMbid = new Optional,
        public readonly Optional|string $artistName = new Optional,
        public readonly Optional|string $venueId = new Optional,
        public readonly Optional|string $venueName = new Optional,
        public readonly Optional|string $tourName = new Optional,
        public readonly Optional|int $year = new Optional,
        public readonly Optional|string $countryCode = new Optional,
        public readonly Optional|string $date = new Optional,
        public readonly Optional|string $cityId = new Optional,
        public readonly Optional|string $cityName = new Optional,
        public readonly Optional|string $stateCode = new Optional,
        public readonly Optional|string $state = new Optional,
    ) {}

    /**
     * @return array<string, int|string>
     */
    public function parameters(): array
    {
        $parameters = array_filter([
            'p' => $this->p,
            'artistMbid' => $this->artistMbid,
            'artistName' => $this->artistName,
            'venueId' => $this->venueId,
            'venueName' => $this->venueName,
            'tourName' => $this->tourName,
            'year' => $this->year,
            'countryCode' => $this->countryCode,
            'date' => $this->date,
            'cityId' => $this->cityId,
            'cityName' => $this->cityName,
            'stateCode' => $this->stateCode,
            'state' => $this->state,
        ], fn (Optional|int|string $value): bool => ! $value instanceof Optional);
        ksort($parameters);

        return $parameters;
    }
}
