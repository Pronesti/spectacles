<?php

namespace Tests\Feature;

use App\Http\ArtistImageClient;
use App\Http\MusicBrainzSelection;
use App\Models\Artist;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as RecordedRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Tests\Support\ProviderHttp;
use Tests\TestCase;

class ArtistImageTest extends TestCase
{
    use RefreshDatabase;

    private const MBID = 'a74b1b7f-71a5-4011-9441-d0b5e4122711';

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        ProviderHttp::reset();
        config([
            'services.musicbrainz.user_agent' => 'SpectaclesOfflineTests/1.0',
            'services.artist_images.enabled' => true,
            'services.artist_images.wikidata_sparql_daily_limit' => 10,
            'services.artist_images.audiodb_daily_limit' => 10,
        ]);
    }

    /**
     * @param  list<string>  $images
     * @return array<mixed>
     */
    private function sparql(array $images): array
    {
        return ['results' => ['bindings' => array_map(fn (string $image): array => ['image' => ['type' => 'uri', 'value' => $image]], $images)]];
    }

    public function test_wikidata_image_is_saved_as_a_https_thumbnail_url(): void
    {
        ProviderHttp::fake(['https://query.wikidata.org/sparql*' => ProviderHttp::response($this->sparql(['http://commons.wikimedia.org/wiki/Special:FilePath/Radiohead%20composite.jpg']))]);

        $this->assertSame('https://commons.wikimedia.org/wiki/Special:FilePath/Radiohead%20composite.jpg?width=960', app(ArtistImageClient::class)->find(strtoupper(self::MBID)));
        ProviderHttp::assertSent(fn (RecordedRequest $request): bool => str_contains(urldecode($request->url()), 'wdt:P434 "'.self::MBID.'"'));
        ProviderHttp::assertSentCount(1);
    }

    public function test_audiodb_is_used_when_wikidata_has_no_image(): void
    {
        ProviderHttp::fake([
            'https://query.wikidata.org/sparql*' => ProviderHttp::response($this->sparql([])),
            'https://www.theaudiodb.com/api/v1/json/123/artist-mb.php?i='.self::MBID => ProviderHttp::response(['artists' => [['strArtistThumb' => 'https://r2.theaudiodb.com/images/media/artist/thumb/abc.jpg']]]),
        ]);

        $this->assertSame('https://r2.theaudiodb.com/images/media/artist/thumb/abc.jpg', app(ArtistImageClient::class)->find(self::MBID));
        ProviderHttp::assertSentCount(2);
    }

    public function test_audiodb_is_used_when_wikidata_fails(): void
    {
        ProviderHttp::fake([
            'https://query.wikidata.org/sparql*' => ProviderHttp::response([], 429),
            'https://www.theaudiodb.com/*' => ProviderHttp::response(['artists' => [['strArtistThumb' => 'https://r2.theaudiodb.com/images/media/artist/thumb/abc.jpg']]]),
        ]);

        $this->assertSame('https://r2.theaudiodb.com/images/media/artist/thumb/abc.jpg', app(ArtistImageClient::class)->find(self::MBID));
    }

    public function test_no_image_anywhere_yields_null(): void
    {
        ProviderHttp::fake([
            'https://query.wikidata.org/sparql*' => ProviderHttp::response($this->sparql([])),
            'https://www.theaudiodb.com/*' => ProviderHttp::response(['artists' => null]),
        ]);

        $this->assertNull(app(ArtistImageClient::class)->find(self::MBID));
    }

    public function test_images_from_untrusted_hosts_are_ignored(): void
    {
        ProviderHttp::fake([
            'https://query.wikidata.org/sparql*' => ProviderHttp::response($this->sparql(['https://evil.example/wiki/Special:FilePath/a.jpg'])),
            'https://www.theaudiodb.com/*' => ProviderHttp::response(['artists' => [['strArtistThumb' => 'http://r2.theaudiodb.com/images/a.jpg']]]),
        ]);

        $this->assertNull(app(ArtistImageClient::class)->find(self::MBID));
    }

    public function test_nothing_is_requested_when_disabled_or_without_a_quota(): void
    {
        ProviderHttp::fake();
        config(['services.artist_images.enabled' => false]);
        $this->assertNull(app(ArtistImageClient::class)->find(self::MBID));
        config(['services.artist_images.enabled' => true, 'services.artist_images.wikidata_sparql_daily_limit' => 0, 'services.artist_images.audiodb_daily_limit' => 0]);
        $this->assertNull(app(ArtistImageClient::class)->find(self::MBID));
        $this->assertNull(app(ArtistImageClient::class)->find('not-a-uuid'));
        ProviderHttp::assertNothingSent();
    }

    public function test_a_new_musicbrainz_artist_is_saved_with_its_image_and_an_existing_one_is_not_looked_up_again(): void
    {
        ProviderHttp::fake(['https://query.wikidata.org/sparql*' => ProviderHttp::response($this->sparql(['http://commons.wikimedia.org/wiki/Special:FilePath/Soda.jpg']))]);
        $this->actingAs(User::factory()->create());

        $this->postJson('/api/v1/attendances', $this->body(self::MBID))->assertOk();
        $this->assertSame('https://commons.wikimedia.org/wiki/Special:FilePath/Soda.jpg?width=960', Artist::query()->sole()->image_url);
        $this->postJson('/api/v1/attendances', $this->body(self::MBID))->assertOk();

        $this->assertDatabaseCount('artists', 1);
        ProviderHttp::assertSentCount(1);
    }

    public function test_an_artist_is_still_saved_when_the_image_lookup_fails(): void
    {
        ProviderHttp::fake(fn () => ProviderHttp::response([], 503));
        $this->actingAs(User::factory()->create());

        $this->postJson('/api/v1/attendances', $this->body(self::MBID))->assertOk();

        $this->assertNull(Artist::query()->sole()->image_url);
    }

    public function test_the_artist_resource_exposes_the_image_url(): void
    {
        $artist = Artist::factory()->create(['image_url' => 'https://r2.theaudiodb.com/images/a.jpg']);
        $this->actingAs(User::factory()->create());

        $this->get('/api/v1/artists', ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.0.attributes.image_url', 'https://r2.theaudiodb.com/images/a.jpg');
    }

    /**
     * @return array<string, mixed>
     */
    private function body(string $mbid): array
    {
        $artist = (string) Str::uuid();

        return [
            'concert' => [
                'id' => (string) Str::uuid(), 'title' => 'Noche', 'artists' => ['Soda Stereo'], 'venueId' => null,
                'date' => ['year' => 2024, 'month' => null, 'day' => null], 'time' => '00:00:07', 'timezone' => null,
                'interested' => false, 'ticketsBought' => true, 'notes' => '',
                'catalog' => ['artistIds' => [null], 'tours' => []], 'setlist' => [],
            ],
            'pendingCatalog' => [
                'artists' => [$artist => ['name' => 'Soda Stereo', 'type' => 'group', 'disambiguation' => null, 'selection' => app(MusicBrainzSelection::class)->issue('artist', $mbid)]],
                'songs' => [], 'lineup' => ['0' => $artist], 'entries' => [],
            ],
        ];
    }
}
