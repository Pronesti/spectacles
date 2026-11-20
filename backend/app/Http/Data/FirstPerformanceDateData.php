<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class FirstPerformanceDateData extends Data
{
    public function __construct(
        public readonly ?string $date,
        public readonly int $performances,
    ) {}
}
