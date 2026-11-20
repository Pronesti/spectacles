<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class PendingEntryData extends Data
{
    public function __construct(
        public readonly Optional|string $song = new Optional,
        public readonly Optional|string $artist = new Optional,
    ) {}
}
