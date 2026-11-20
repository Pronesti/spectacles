<?php

declare(strict_types=1);

namespace App\Http\Integrations\AudioDb\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class AudioDbArtistsPayloadData extends Data
{
    /**
     * @param  array<int, AudioDbArtistPayloadData>|null  $artists
     */
    public function __construct(
        #[DataCollectionOf(AudioDbArtistPayloadData::class)]
        public readonly ?array $artists = null,
    ) {}
}
