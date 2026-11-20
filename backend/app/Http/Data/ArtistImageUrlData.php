<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ArtistImageUrlData extends Data
{
    public function __construct(
        public readonly ?string $url,
    ) {}
}
