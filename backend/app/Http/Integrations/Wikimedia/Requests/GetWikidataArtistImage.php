<?php

declare(strict_types=1);

namespace App\Http\Integrations\Wikimedia\Requests;

use Saloon\Enums\Method;
use Saloon\Http\Request;

class GetWikidataArtistImage extends Request
{
    protected Method $method = Method::GET;

    public function __construct(protected string $musicBrainzId) {}

    public function resolveEndpoint(): string
    {
        return '/sparql';
    }

    /**
     * @return array<string, mixed>
     */
    protected function defaultQuery(): array
    {
        return ['format' => 'json', 'query' => 'SELECT ?image WHERE { ?item wdt:P434 "'.$this->musicBrainzId.'" ; wdt:P18 ?image } LIMIT 1'];
    }
}
