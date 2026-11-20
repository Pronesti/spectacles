<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class SetlistImportPerformerData extends Data
{
    public function __construct(
        public readonly string $name,
        public readonly ?string $mbid,
        public readonly ?string $selection,
        public readonly ?string $localId,
    ) {}
}
