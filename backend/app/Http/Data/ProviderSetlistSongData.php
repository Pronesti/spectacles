<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ProviderSetlistSongData extends Data
{
    public function __construct(
        public readonly ?string $title,
        public readonly bool $tape,
        public readonly ?string $info,
        public readonly ?string $setName,
        public readonly bool $encore,
        public readonly ?string $originalArtistMbid,
        public readonly string $originalArtistName,
        public readonly ?string $guestMbid,
        public readonly ?string $guestName,
    ) {}
}
