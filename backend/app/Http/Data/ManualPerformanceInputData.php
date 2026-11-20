<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ManualPerformanceInputData extends Data
{
    public function __construct(
        public readonly ?ProviderEntityInputData $artist = null,
        public readonly ?ProviderEntityInputData $venue = null,
        public readonly ?CalendarDateData $date = null,
        public readonly ?string $tourName = null,
    ) {}
}
