<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Data;

class SetlistFmSetlistPayloadData extends Data
{
    public function __construct(
        public readonly ?string $id = null,
        public readonly ?string $url = null,
        public readonly ?string $eventDate = null,
        public readonly ?SetlistFmArtistPayloadData $artist = null,
        public readonly ?SetlistFmVenuePayloadData $venue = null,
        public readonly ?SetlistFmTourPayloadData $tour = null,
        public readonly ?SetlistFmSetsPayloadData $sets = null,
    ) {}
}
