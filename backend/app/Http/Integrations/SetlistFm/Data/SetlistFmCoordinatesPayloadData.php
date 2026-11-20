<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Data;

class SetlistFmCoordinatesPayloadData extends Data
{
    public function __construct(
        public readonly int|float|null $lat = null,
        public readonly int|float|null $long = null,
    ) {}
}
