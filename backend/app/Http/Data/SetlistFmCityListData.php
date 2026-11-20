<?php

namespace App\Http\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class SetlistFmCityListData extends Data
{
    /**
     * @param  list<SetlistFmCityData>  $items
     */
    public function __construct(
        #[DataCollectionOf(SetlistFmCityData::class)]
        public readonly array $items,
    ) {}
}
