<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class SetlistFmSearchResultData extends Data
{
    /**
     * @param  list<ProviderPerformanceData>  $items
     */
    public function __construct(
        #[DataCollectionOf(ProviderPerformanceData::class)]
        public readonly array $items,
        public readonly bool $more,
        public readonly int $total = 0,
        public readonly int $itemsPerPage = 20,
    ) {}
}
