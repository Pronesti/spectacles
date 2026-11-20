<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class SetlistOverviewData extends Data
{
    public function __construct(
        public readonly int $songCount,
        public readonly ?string $openingSong,
        public readonly ?string $closingSong,
    ) {}
}
