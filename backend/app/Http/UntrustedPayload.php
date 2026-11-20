<?php

namespace App\Http;

use Spatie\LaravelData\Data;

final class UntrustedPayload
{
    /**
     * @template TData of Data
     *
     * @param  class-string<TData>  $class
     * @param  callable(): \Throwable  $unavailable
     * @return TData
     */
    public static function parse(string $class, mixed $document, callable $unavailable): Data
    {
        if (! is_array($document) && ! $document instanceof Data) {
            throw $unavailable();
        }
        try {
            return $class::from($document);
        } catch (\Throwable) {
            throw $unavailable();
        }
    }
}
