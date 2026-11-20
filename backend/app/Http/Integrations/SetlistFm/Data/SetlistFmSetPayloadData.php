<?php

declare(strict_types=1);

namespace App\Http\Integrations\SetlistFm\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class SetlistFmSetPayloadData extends Data
{
    /**
     * @param  array<SetlistFmSongPayloadData>|null  $song
     */
    public function __construct(
        #[DataCollectionOf(SetlistFmSongPayloadData::class)]
        public readonly ?array $song = null,
    ) {}
}
