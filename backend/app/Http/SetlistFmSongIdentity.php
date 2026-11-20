<?php

declare(strict_types=1);

namespace App\Http;

class SetlistFmSongIdentity
{
    public static function key(?string $artistMbid, string $artistName, string $title): string
    {
        $artist = $artistMbid !== null ? 'mbid:'.strtolower($artistMbid) : 'name:'.self::normalized($artistName);

        return hash('sha256', $artist."\n".self::normalized($title));
    }

    public static function normalized(string $value): string
    {
        $composed = \Normalizer::normalize($value, \Normalizer::FORM_KC);
        $folded = mb_strtolower(is_string($composed) ? $composed : $value);

        return trim((string) preg_replace('/\s+/u', ' ', $folded));
    }
}
