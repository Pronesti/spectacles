<?php

namespace App\Http;

use Spatie\LaravelData\Data;

final class CachedData
{
    /**
     * @param  Data|list<Data>  $value
     * @return array<mixed>
     */
    public static function toCache(Data|array $value): array
    {
        return $value instanceof Data ? $value->toArray() : array_map(fn (Data $item): array => $item->toArray(), $value);
    }

    /**
     * @template TData of Data
     *
     * @param  class-string<TData>  $class
     * @param  array<mixed>  $cached
     * @return TData
     */
    public static function fromCache(string $class, array $cached): Data
    {
        return $class::from($cached);
    }

    /**
     * @template TData of Data
     *
     * @param  class-string<TData>  $class
     * @param  array<mixed>  $cached
     * @return list<TData>
     */
    public static function listFromCache(string $class, array $cached): array
    {
        return array_values($class::collect($cached));
    }
}
