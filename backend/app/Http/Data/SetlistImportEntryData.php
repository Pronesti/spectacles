<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class SetlistImportEntryData extends Data
{
    public function __construct(
        public readonly string $type,
        public readonly string $title,
        public readonly bool $tape,
        public readonly ?SetlistImportSongData $song,
        public readonly ?SetlistImportPerformerData $performer,
    ) {}
}
