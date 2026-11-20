<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class WikidataImageFileData extends Data
{
    public function __construct(
        public readonly ?string $file,
    ) {}
}
