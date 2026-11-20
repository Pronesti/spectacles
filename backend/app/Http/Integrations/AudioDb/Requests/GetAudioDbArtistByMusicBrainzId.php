<?php

declare(strict_types=1);

namespace App\Http\Integrations\AudioDb\Requests;

use Saloon\Enums\Method;
use Saloon\Http\Request;

class GetAudioDbArtistByMusicBrainzId extends Request
{
    protected Method $method = Method::GET;

    public function __construct(protected string $apiKey, protected string $musicBrainzId) {}

    public function resolveEndpoint(): string
    {
        return '/api/v1/json/'.rawurlencode($this->apiKey).'/artist-mb.php';
    }

    /**
     * @return array<string, mixed>
     */
    protected function defaultQuery(): array
    {
        return ['i' => $this->musicBrainzId];
    }
}
