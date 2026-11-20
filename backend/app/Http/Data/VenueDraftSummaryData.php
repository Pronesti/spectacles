<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class VenueDraftSummaryData extends Data
{
    public function __construct(
        public readonly ?float $lat = null,
        public readonly ?float $lng = null,
        public readonly Optional|string $catalogId = new Optional,
    ) {}

    public function isSaved(): bool
    {
        return is_string($this->catalogId);
    }

    public function hasOneCoordinate(): bool
    {
        return ($this->lat === null) !== ($this->lng === null);
    }
}
