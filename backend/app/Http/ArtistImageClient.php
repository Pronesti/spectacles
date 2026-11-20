<?php

namespace App\Http;

use App\Http\Data\ArtistImageUrlData;
use App\Http\Integrations\AudioDb\AudioDbConnector;
use App\Http\Integrations\AudioDb\Data\AudioDbArtistsPayloadData;
use App\Http\Integrations\AudioDb\Requests\GetAudioDbArtistByMusicBrainzId;
use App\Http\Integrations\ProviderConnector;
use App\Http\Integrations\Wikimedia\Data\WikidataSparqlResponsePayloadData;
use App\Http\Integrations\Wikimedia\Requests\GetWikidataArtistImage;
use App\Http\Integrations\Wikimedia\WikidataSparqlConnector;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Str;
use Saloon\Http\Request;
use Spatie\LaravelData\Data;

class ArtistImageClient
{
    public function __construct(private readonly ProviderReadGate $gate) {}

    public function find(string $musicBrainzId): ?string
    {
        if (! Config::get('services.artist_images.enabled', false) || ! Str::isUuid($musicBrainzId)) {
            return null;
        }
        $mbid = strtolower($musicBrainzId);

        return $this->fromWikidata($mbid) ?? $this->fromAudioDb($mbid);
    }

    private function fromWikidata(string $mbid): ?string
    {
        try {
            return $this->gate->run('wikidata_sparql', $mbid, ArtistImageUrlData::class, function () use ($mbid): ArtistImageUrlData {
                $response = $this->document(WikidataSparqlConnector::class, new GetWikidataArtistImage($mbid), WikidataSparqlResponsePayloadData::class);
                $image = $response->results?->firstImage();

                return new ArtistImageUrlData($image === null ? null : CatalogProviderData::artistImage($image));
            })->url;
        } catch (\Throwable) {
            return null;
        }
    }

    private function fromAudioDb(string $mbid): ?string
    {
        try {
            return $this->gate->run('audiodb', $mbid, ArtistImageUrlData::class, function () use ($mbid): ArtistImageUrlData {
                $response = $this->document(AudioDbConnector::class, new GetAudioDbArtistByMusicBrainzId(Config::string('services.artist_images.audiodb_key', '123'), $mbid), AudioDbArtistsPayloadData::class);
                $thumbnail = $response->artists[0]->strArtistThumb ?? null;

                return new ArtistImageUrlData($thumbnail === null || trim($thumbnail) === '' ? null : CatalogProviderData::artistImage($thumbnail));
            })->url;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @template TPayload of Data
     *
     * @param  class-string<ProviderConnector>  $connector
     * @param  class-string<TPayload>  $payloadClass
     * @return TPayload
     */
    private function document(string $connector, Request $request, string $payloadClass): Data
    {
        $agent = trim(Config::string('services.musicbrainz.user_agent', ''));
        if ($agent === '') {
            throw new CatalogProviderUnavailable;
        }
        $response = (new $connector($agent))->send($request);
        if (! $response->successful() || ProviderConnector::declaresOversizedBody($response)) {
            throw new CatalogProviderUnavailable;
        }
        $body = ProviderConnector::boundedBody($response);

        return UntrustedPayload::parse($payloadClass, $body === null ? null : json_decode($body, true), fn (): CatalogProviderUnavailable => new CatalogProviderUnavailable);
    }
}
