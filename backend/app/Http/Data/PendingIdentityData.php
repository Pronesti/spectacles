<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class PendingIdentityData extends Data
{
    /**
     * @param  'artists'|'songs'|'tours'  $map
     * @param  'artist'|'work'|'series'  $kind
     */
    public function __construct(
        public readonly string $map,
        public readonly int|string $key,
        public readonly string $kind,
        public readonly ?ProviderRefData $ref,
        public readonly PendingArtistData|PendingSongData|PendingTourData $draft,
    ) {}

    public function sortKey(): string
    {
        return $this->ref?->key() ?? json_encode($this->key, JSON_THROW_ON_ERROR);
    }
}
