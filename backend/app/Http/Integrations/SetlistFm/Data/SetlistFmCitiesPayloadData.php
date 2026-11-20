<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class SetlistFmCitiesPayloadData extends Data
{
    /**
     * @param  array<SetlistFmCityPayloadData>|null  $cities
     */
    public function __construct(
        #[DataCollectionOf(SetlistFmCityPayloadData::class)]
        public readonly ?array $cities = null,
        public readonly ?int $total = null,
    ) {}
}
