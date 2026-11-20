<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class MusicBrainzProofData extends Data
{
    public function __construct(
        public readonly ?int $v = null,
        public readonly ?string $kind = null,
        public readonly ?string $mbid = null,
        public readonly ?int $expiresAt = null,
    ) {}
}
