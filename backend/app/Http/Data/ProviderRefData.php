<?php

declare(strict_types=1);

namespace App\Http\Data;

use Spatie\LaravelData\Data;

class ProviderRefData extends Data
{
    public function __construct(
        public readonly string $provider,
        public readonly string $resourceType,
        public readonly string $externalId,
    ) {}

    public function key(): string
    {
        return json_encode($this->toArray(), JSON_THROW_ON_ERROR);
    }

    public function is(self $other): bool
    {
        return $this->key() === $other->key();
    }

    /**
     * @return array<string, string>
     */
    public function tuple(string $idColumn = 'provider_resource_id'): array
    {
        return ['provider' => $this->provider, 'resource_type' => $this->resourceType, $idColumn => $this->externalId];
    }
}
