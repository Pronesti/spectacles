<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class CommonsImageData extends Data
{
    public function __construct(
        public readonly ?VenueImageData $image,
    ) {}
}
