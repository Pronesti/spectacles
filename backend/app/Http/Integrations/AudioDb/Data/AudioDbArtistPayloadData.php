<?php

declare(strict_types=1);

namespace App\Http\Integrations\AudioDb\Data;

use Spatie\LaravelData\Data;

class AudioDbArtistPayloadData extends Data
{
    public function __construct(
        public readonly ?string $strArtistThumb = null,
    ) {}
}
