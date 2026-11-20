<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Data;

class SetlistFmSongPayloadData extends Data
{
    public function __construct(
        public readonly ?string $name = null,
        public readonly ?bool $tape = null,
        public readonly ?string $info = null,
        public readonly ?SetlistFmArtistPayloadData $cover = null,
        public readonly ?SetlistFmArtistPayloadData $with = null,
    ) {}
}
