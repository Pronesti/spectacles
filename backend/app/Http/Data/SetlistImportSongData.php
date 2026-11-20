<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class SetlistImportSongData extends Data
{
    public function __construct(
        public readonly string $title,
        public readonly ?string $disambiguation,
        public readonly string $selection,
        public readonly ?string $localId,
    ) {}
}
