<?php

namespace App\Http\Data;

use App\Models\Artist;
use Spatie\LaravelData\Data;

class CollectionArtistData extends Data
{
    public function __construct(
        public string $id,
        public ?string $imageUrl,
    ) {}

    public static function fromArtist(Artist $artist): self
    {
        return new self($artist->external_id, $artist->image_url);
    }
}
