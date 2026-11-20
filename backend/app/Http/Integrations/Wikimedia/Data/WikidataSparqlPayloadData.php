<?php

declare(strict_types=1);

namespace App\Http\Integrations\Wikimedia\Data;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class WikidataSparqlPayloadData extends Data
{
    /**
     * @param  array<int, WikidataSparqlBindingPayloadData>|null  $bindings
     */
    public function __construct(
        #[DataCollectionOf(WikidataSparqlBindingPayloadData::class)]
        public readonly ?array $bindings = null,
    ) {}

    public function firstImage(): ?string
    {
        foreach ($this->bindings ?? [] as $binding) {
            if ($binding->image?->value !== null) {
                return $binding->image->value;
            }
        }

        return null;
    }
}
