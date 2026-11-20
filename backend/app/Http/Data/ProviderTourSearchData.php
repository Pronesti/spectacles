<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class ProviderTourSearchData extends Data
{
    public function __construct(
        public readonly Optional|string|null $q = new Optional,
        public readonly Optional|string $artistUuid = new Optional,
        public readonly Optional|string $artistMbid = new Optional,
        public readonly Optional|string $cursor = new Optional,
    ) {}
}
