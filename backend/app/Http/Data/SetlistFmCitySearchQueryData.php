<?php

namespace App\Http\Data;

use Spatie\LaravelData\Data;
use Spatie\LaravelData\Optional;

class SetlistFmCitySearchQueryData extends Data
{
    public function __construct(
        public readonly string $name,
        public readonly Optional|string $country = new Optional,
        public readonly Optional|string $stateCode = new Optional,
        public readonly Optional|string $state = new Optional,
        public readonly int $p = 1,
    ) {}

    /**
     * @return array<string, int|string>
     */
    public function parameters(): array
    {
        $parameters = array_filter(['name' => $this->name, 'country' => $this->country, 'stateCode' => $this->stateCode, 'state' => $this->state, 'p' => $this->p], fn (Optional|int|string $value): bool => ! $value instanceof Optional);
        ksort($parameters);

        return $parameters;
    }
}
