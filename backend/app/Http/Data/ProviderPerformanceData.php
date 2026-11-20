<?php

namespace App\Http\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderPerformanceData extends Data
{
    use CopiesWithChanges;

    /**
     * @param  Optional|list<ProviderSetlistSongData>  $songs
     */
    public function __construct(
        public readonly ProviderRefData $ref,
        public readonly string $url,
        public readonly CalendarDateData $date,
        public readonly ProviderArtistData $artist,
        public readonly ?ProviderTourData $tour,
        public readonly ProviderVenueData $venue,
        public readonly ?string $time,
        public readonly ?string $timezone,
        public readonly Optional|string|null $tourName = new Optional,
        public readonly Optional|SetlistOverviewData $setlist = new Optional,
        #[DataCollectionOf(ProviderSetlistSongData::class)]
        public readonly Optional|array $songs = new Optional,
    ) {}

    public function namedTour(): ?string
    {
        return $this->tourName instanceof Optional ? null : $this->tourName;
    }
}
