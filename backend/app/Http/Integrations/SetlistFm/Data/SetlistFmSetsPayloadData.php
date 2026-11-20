<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class SetlistFmSetsPayloadData extends Data
{
    /**
     * @param  array<SetlistFmSetPayloadData>|null  $set
     */
    public function __construct(
        #[DataCollectionOf(SetlistFmSetPayloadData::class)]
        public readonly ?array $set = null,
    ) {}
}
