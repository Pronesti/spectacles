<?php

namespace Tests\Feature;

use App\Http\Data\ProviderRefData;
use App\Http\Requests\PendingCatalogRules;
use App\Http\SetlistFmSongIdentity;
use App\Models\Artist;
use App\Models\Event;
use App\Models\SetlistEntry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as RecordedRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use Tests\Support\ProviderHttp;
use Tests\TestCase;

class SetlistFmApiDiscoveryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setDate(2026, 11, 2));
        Cache::flush();
        Sleep::fake(syncWithCarbon: true);
        config(['services.setlistfm.enabled' => true, 'services.setlistfm.api_key' => 'test-server-secret', 'services.setlistfm.api_interval_ms' => 0, 'services.setlistfm.api_daily_limit' => 100, 'services.setlistfm.cache_seconds' => 900]);
        $this->actingAs(User::factory()->create());
        $this->withHeaders(['Accept' => 'application/json']);
    }

    protected function tearDown(): void
    {
        Sleep::fake(false);
        parent::tearDown();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function searchUrl(array $filters = []): string
    {
        return '/api/v1/providers/setlistfm/performances?'.http_build_query(['artistMbid' => SetlistFmApiTest::ARTIST_MBID, 'period' => 'past', ...$filters]);
    }

    /**
     * @param  array<array-key, mixed>  $row
     */
    private function previewUrl(array $row): string
    {
        return '/api/v1/providers/setlistfm/performances/'.$this->stringAt($row, 'ref.externalId').'?'.http_build_query(['locator' => $row['locator']]);
    }

    /**
     * @param  list<array<array-key, mixed>>  $rows
     */
    private function fakeSearch(array $rows, int $total = 1): void
    {
        ProviderHttp::fake(['https://api.setlist.fm/rest/1.0/search/setlists*' => ProviderHttp::response(['setlist' => $rows, 'total' => $total, 'page' => 1, 'itemsPerPage' => 20]), 'https://api.setlist.fm/rest/1.0/setlist/*' => ProviderHttp::response($rows[0] ?? [])]);
    }

    public function test_search_and_preview_read_only_the_api(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));
        expect(json_encode($row, JSON_THROW_ON_ERROR))->not->toContain('test-server-secret');
        $this->get($this->previewUrl($row))
            ->assertOk()->assertJsonPath('data.0.artist.values.name', 'The Beatles')->assertJsonPath('data.0.venue.values.name', 'Hollywood Bowl')->assertJsonPath('data.0.date.year', 1964);
        ProviderHttp::assertSentCount(2);
        ProviderHttp::assertNotSent(fn (RecordedRequest $r): bool => parse_url($r->url(), PHP_URL_HOST) !== 'api.setlist.fm');
        $this->assertDatabaseCount('events', 0);
        $this->assertDatabaseCount('tours', 0);
    }

    public function test_preview_keeps_its_field_order_and_identity_keys(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));
        expect(array_keys($row))->toBe(['ref', 'url', 'date', 'artistName', 'venueName', 'city', 'localEventId', 'locator', 'setlist']);
        $preview = $this->arrayAt($this->get($this->previewUrl($row))->assertOk()->json('data.0'));
        expect(array_keys($preview))->toBe(['ref', 'url', 'date', 'artistName', 'venueName', 'city', 'localEventId', 'locator', 'artist', 'tour', 'tourName', 'venue', 'time', 'timezone', 'selection', 'localEvent', 'setlistEntries'])
            ->and(array_keys($this->arrayAt($preview, 'artist')))->toBe(['ref', 'values', 'url', 'selection', 'localId'])
            ->and(array_keys($this->arrayAt($preview, 'venue')))->toBe(['ref', 'values', 'url', 'linkedRefs', 'venueUrl', 'venueSources', 'localId', 'selection'])
            ->and(ProviderRefData::from($preview['ref'])->key())->toBe('{"provider":"setlist_fm","resourceType":"setlist","externalId":"63de4613"}');
    }

    public function test_upcoming_only_offers_api_rows_with_future_dates(): void
    {
        $future = SetlistFmApiTest::performance(['eventDate' => '12-12-2026', 'id' => 'future', 'url' => 'https://www.setlist.fm/setlist/the-beatles/2026/hollywood-bowl-hollywood-ca-future.html']);
        $this->fakeSearch([SetlistFmApiTest::performance(), $future], 2);
        $this->get($this->searchUrl(['period' => 'upcoming']))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ref.externalId', 'future');
        ProviderHttp::assertSentCount(1);
    }

    public function test_search_translates_documented_api_filters_and_checks_each_result(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $this->get($this->searchUrl(['date' => '1964-08-23', 'year' => 1964, 'countryCode' => 'US', 'venueId' => '6bd6ca6e']))->assertOk()->assertJsonCount(1, 'data');
        ProviderHttp::assertSent(fn (RecordedRequest $r): bool => $r['date'] === '23-08-1964' && $r['year'] == 1964 && $r['countryCode'] === 'US' && $r['venueId'] === '6bd6ca6e');
    }

    public function test_unidentified_artist_searches_by_name_and_venue_name_and_keeps_only_that_artist(): void
    {
        $tribute = SetlistFmApiTest::performance(['id' => 'tribute', 'url' => 'https://www.setlist.fm/setlist/the-beatles-revival/1964/hollywood-bowl-hollywood-ca-tribute.html', 'artist' => ['mbid' => '11111111-2222-4333-8444-555555555555', 'name' => 'The Beatles Revival']]);
        $this->fakeSearch([SetlistFmApiTest::performance(), $tribute], 2);
        $this->get('/api/v1/providers/setlistfm/performances?'.http_build_query(['period' => 'past', 'artistName' => 'the beatles', 'venueName' => 'Hollywood Bowl']))
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ref.externalId', '63de4613');
        ProviderHttp::assertSent(fn (RecordedRequest $r): bool => $r['artistName'] === 'the beatles' && $r['venueName'] === 'Hollywood Bowl' && ! isset($r['artistMbid']));
    }

    public function test_saved_artist_without_musicbrainz_identity_falls_back_to_its_name(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $artist = Artist::factory()->create(['name' => 'The Beatles']);
        $this->get('/api/v1/providers/setlistfm/performances?'.http_build_query(['period' => 'past', 'artistUuid' => $artist->external_id]))->assertUnprocessable()->assertJsonValidationErrors('artistUuid');
        $this->get('/api/v1/providers/setlistfm/performances?'.http_build_query(['period' => 'past', 'artistUuid' => $artist->external_id, 'artistName' => 'The Beatles']))->assertOk()->assertJsonCount(1, 'data');
        ProviderHttp::assertSent(fn (RecordedRequest $r): bool => $r['artistName'] === 'The Beatles' && ! isset($r['artistMbid']));
    }

    public function test_identified_artist_ignores_the_artist_name_and_a_venue_id_ignores_the_venue_name(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $this->get($this->searchUrl(['artistName' => 'Someone else', 'venueId' => '6bd6ca6e', 'venueName' => 'Other venue']))->assertOk()->assertJsonCount(1, 'data');
        ProviderHttp::assertSent(fn (RecordedRequest $r): bool => $r['artistMbid'] === SetlistFmApiTest::ARTIST_MBID && ! isset($r['artistName']) && ! isset($r['venueName']));
    }

    public function test_search_rows_summarize_the_played_songs_without_tapes(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance(['sets' => ['set' => [
            ['song' => [['name' => 'Intro', 'tape' => true], ['name' => 'Twist and Shout'], ['name' => '']]],
            ['encore' => 1, 'song' => [['name' => 'Long Tall Sally']]],
        ]]])]);
        $this->get($this->searchUrl())->assertOk()
            ->assertJsonPath('data.0.setlist', ['songCount' => 3, 'openingSong' => 'Twist and Shout', 'closingSong' => 'Long Tall Sally']);
    }

    public function test_search_rows_report_an_empty_setlist_when_none_is_posted(): void
    {
        $empty = SetlistFmApiTest::performance();
        unset($empty['sets']);
        $this->fakeSearch([$empty]);
        $this->get($this->searchUrl())->assertOk()
            ->assertJsonPath('data.0.setlist', ['songCount' => 0, 'openingSong' => null, 'closingSong' => null]);
    }

    public function test_search_drops_rows_outside_the_requested_year(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $this->get($this->searchUrl(['year' => '1965']))->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_cursor_cannot_be_reused_with_another_search_scope(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()], 40);
        $cursor = $this->get($this->searchUrl())->assertOk()->json('meta.next_cursor');
        expect($cursor)->not->toBeNull();
        $this->get($this->searchUrl(['cursor' => $cursor, 'period' => 'upcoming']))->assertUnprocessable();
        ProviderHttp::assertSentCount(1);
    }

    public function test_api_auth_failure_is_reported_without_another_request(): void
    {
        ProviderHttp::fake(['https://api.setlist.fm/*' => ProviderHttp::response('', 403)]);
        $this->get($this->searchUrl())->assertStatus(503)->assertJsonPath('reason', 'setlistfm_api_auth');
        ProviderHttp::assertSentCount(1);
    }

    public function test_venue_lookup_uses_api_without_website_url_or_musicbrainz(): void
    {
        ProviderHttp::fake(['https://api.setlist.fm/rest/1.0/venue/6bd6ca6e' => ProviderHttp::response($this->arrayAt(SetlistFmApiTest::performance(), 'venue'))]);
        $this->get('/api/v1/providers/setlistfm/venues/6bd6ca6e')->assertOk()->assertJsonPath('data.0.ref.externalId', '6bd6ca6e');
        ProviderHttp::assertSentCount(1);
    }

    public function test_preview_is_unavailable_once_the_api_key_is_removed(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));
        config(['services.setlistfm.api_key' => '']);
        $this->get($this->previewUrl($row))->assertStatus(503);
        ProviderHttp::assertSentCount(1);
    }

    public function test_tours_offer_only_manual_names_without_fabricated_provider_identities(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance(), SetlistFmApiTest::performance(['id' => 'other', 'url' => 'https://www.setlist.fm/setlist/the-beatles/1964/other-other.html'])], 2);
        $this->get('/api/v1/providers/setlistfm/tours?'.http_build_query(['artistMbid' => SetlistFmApiTest::ARTIST_MBID, 'q' => 'north american']))
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.manual', true)->assertJsonPath('data.0.ref', null)->assertJsonPath('data.0.selection', null)->assertJsonPath('data.0.values.name', 'North American Tour 1964');
        ProviderHttp::assertSentCount(1);
        $this->assertDatabaseCount('tours', 0);
        $this->assertDatabaseCount('tour_provider_ids', 0);
    }

    public function test_tour_name_filter_does_not_require_or_invent_a_tour_id(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $this->get($this->searchUrl(['tourName' => 'North American Tour 1964']))->assertOk()->assertJsonCount(1, 'data');
        ProviderHttp::assertSent(fn (RecordedRequest $r): bool => $r['tourName'] === 'North American Tour 1964' && ! isset($r['tourId']));
        $this->get($this->searchUrl(['tourName' => 'North American Tour 1964', 'tourId' => 'old-website-tour']))->assertUnprocessable();
        ProviderHttp::assertSentCount(1);
    }

    public function test_api_preview_saves_a_manual_tour_without_a_tour_provider_identity(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));
        $preview = $this->arrayAt($this->get($this->previewUrl($row))->assertOk()->json('data.0'));
        expect($preview['tourName'])->toBe('North American Tour 1964');
        $artistKey = (string) Str::uuid();
        $venueKey = (string) Str::uuid();
        $body = [
            'concert' => ['id' => (string) Str::uuid(), 'title' => $this->stringAt($preview, 'artist.values.name'), 'artists' => [$this->stringAt($preview, 'artist.values.name')], 'venueId' => $venueKey, 'date' => $preview['date'], 'time' => '', 'timezone' => null, 'interested' => true, 'ticketsBought' => false, 'notes' => 'Keep this note', 'catalog' => ['artistIds' => [null], 'tours' => [['name' => $preview['tourName'], 'catalogId' => null]]], 'setlist' => []],
            'venue' => ['id' => $venueKey, 'name' => $this->stringAt($preview, 'venue.values.name'), 'city' => $this->stringAt($preview, 'venue.values.city'), 'neighborhood' => '', 'lat' => null, 'lng' => null, 'address' => null, 'aliases' => [], 'image' => null],
            'pendingCatalog' => ['artists' => [$artistKey => [...$this->arrayAt($preview, 'artist.values'), 'selection' => $this->stringAt($preview, 'artist.selection')]], 'songs' => [], 'lineup' => ['0' => $artistKey], 'entries' => [], 'tours' => [], 'tourChoices' => [], 'venue' => ['selection' => $this->stringAt($preview, 'venue.selection')], 'event' => ['selection' => $this->stringAt($preview, 'selection')]],
        ];
        $changed = $body;
        $changed['concert']['catalog']['tours'][0]['name'] = 'Different Tour';
        $this->postJson('/api/v1/attendances', $changed)->assertUnprocessable()->assertJsonValidationErrors('pendingCatalog.event.selection');
        $this->assertDatabaseCount('events', 0);
        $this->postJson('/api/v1/attendances', $body)->assertOk()->assertJsonPath('data.concerts.0.notes', 'Keep this note');
        $this->assertDatabaseHas('event_provider_references', ['provider' => 'setlist_fm', 'provider_resource_id' => '63de4613']);
        $this->assertDatabaseHas('tours', ['name' => 'North American Tour 1964']);
        $this->assertDatabaseCount('tour_provider_ids', 0);
        ProviderHttp::assertSentCount(2);
    }

    /**
     * @param  list<array<string, mixed>>  $sets
     * @return array<array-key, mixed>
     */
    private function previewWithSets(array $sets): array
    {
        $this->fakeSearch([SetlistFmApiTest::performance(['sets' => ['set' => $sets]])]);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));

        return $this->arrayAt($this->get($this->previewUrl($row))->assertOk()->json('data.0'));
    }

    public function test_preview_imports_the_setlist_with_sections_tapes_notes_covers_and_guests(): void
    {
        $guest = '0383dadf-2a4e-4d10-a46a-e9e041da8eb3';
        $preview = $this->previewWithSets([
            ['song' => [['name' => 'Intro', 'tape' => true], ['name' => 'Twist and Shout', 'info' => 'acoustic'], ['name' => 'Roll Over Beethoven', 'cover' => ['mbid' => '7f8b8f3c-1d2b-4a5d-9e1a-2b3c4d5e6f70', 'name' => 'Chuck Berry']], ['name' => '']]],
            ['encore' => 1, 'song' => [['name' => 'twist  and shout', 'with' => ['mbid' => $guest, 'name' => 'Queen']], ['name' => 'Help!', 'with' => ['mbid' => $guest, 'name' => 'Queen']]]],
        ]);
        $entries = $this->arrayAt($preview, 'setlistEntries');
        expect(array_map(fn (mixed $entry): array => [$this->arrayAt($entry)['type'], $this->arrayAt($entry)['title'], $this->arrayAt($entry)['tape']], $entries))->toBe([
            ['song', 'Intro', true], ['song', 'Twist and Shout (acoustic)', false], ['song', 'Roll Over Beethoven', false], ['song', 'Unknown song', false], ['note', 'Encore', false], ['song', 'Twist and Shout', false], ['song', 'Help!', false],
        ])
            ->and($this->arrayAt($entries, '1.song')['title'])->toBe('Twist and Shout')
            ->and($this->arrayAt($entries, '1.song')['disambiguation'])->toBe('The Beatles')
            ->and($this->arrayAt($entries, '2.song')['disambiguation'])->toBe('Chuck Berry')
            ->and($this->arrayAt($entries, '3')['song'])->toBeNull()
            ->and($this->arrayAt($entries, '5.song')['selection'])->toBe($this->arrayAt($entries, '1.song')['selection'])
            ->and($this->arrayAt($entries, '5.performer')['name'])->toBe('Queen')
            ->and($this->arrayAt($entries, '5.performer')['mbid'])->toBe($guest)
            ->and($this->arrayAt($entries, '5.song')['title'])->toBe('Twist and Shout')
            ->and($this->arrayAt($entries, '6.performer')['selection'])->toBe($this->arrayAt($entries, '5.performer')['selection']);
        ProviderHttp::assertSentCount(2);
    }

    public function test_the_same_setlist_song_resolves_to_one_catalog_song_across_saves(): void
    {
        $songIds = [];
        $titles = ['63de4613' => 'Twist and Shout', '73de4613' => 'TWIST and Shout'];
        $rows = array_map(fn (string $id): array => SetlistFmApiTest::performance(['id' => $id, 'url' => 'https://www.setlist.fm/setlist/the-beatles/1964/hollywood-bowl-hollywood-ca-'.$id.'.html', 'sets' => ['set' => [['song' => [['name' => $titles[$id], 'info' => 'live']]]]]]), array_keys($titles));
        ProviderHttp::fake(['https://api.setlist.fm/rest/1.0/search/setlists*' => ProviderHttp::response(['setlist' => $rows, 'total' => 2, 'page' => 1, 'itemsPerPage' => 20]), 'https://api.setlist.fm/rest/1.0/setlist/63de4613' => ProviderHttp::response($rows[0]), 'https://api.setlist.fm/rest/1.0/setlist/73de4613' => ProviderHttp::response($rows[1])]);
        $found = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data'));
        foreach (array_values($titles) as $index => $title) {
            $preview = $this->arrayAt($this->get($this->previewUrl($this->arrayAt($found, $index)))->assertOk()->json('data.0'));
            $song = $this->arrayAt($preview, 'setlistEntries.0.song');
            $entryId = (string) Str::uuid();
            $songKey = (string) Str::uuid();
            $body = [
                'concert' => ['id' => (string) Str::uuid(), 'title' => 'Concert', 'artists' => ['The Beatles'], 'venueId' => null, 'date' => ['year' => 1964, 'month' => 8, 'day' => 23], 'time' => '', 'timezone' => null, 'interested' => false, 'ticketsBought' => true, 'notes' => '', 'catalog' => ['artistIds' => [null], 'tours' => []], 'setlist' => [['id' => $entryId, 'type' => 'song', 'title' => $title.' (live)', 'artist' => '', 'tape' => false]]],
                'pendingCatalog' => ['artists' => [], 'songs' => [$songKey => ['title' => $song['title'], 'disambiguation' => $song['disambiguation'], 'selection' => $song['selection']]], 'lineup' => [], 'entries' => [$entryId => ['song' => $songKey]]],
            ];
            if ($songIds !== []) {
                expect($song['localId'])->toBe($songIds[0]);
            }
            $this->postJson('/api/v1/attendances', $body)->assertOk();
            $songIds[] = SetlistEntry::query()->where('external_id', $entryId)->firstOrFail()->song?->external_id;
        }
        expect($songIds[0])->not->toBeNull()->and($songIds[1])->toBe($songIds[0]);
        $this->assertDatabaseCount('songs', 1);
        $this->assertDatabaseHas('setlist_entries', ['display_text' => 'TWIST and Shout (live)']);
    }

    public function test_a_song_row_must_show_its_song_title_or_the_title_with_a_note(): void
    {
        expect(PendingCatalogRules::showsSong('Yesterday', 'Yesterday'))->toBeTrue()
            ->and(PendingCatalogRules::showsSong('Yesterday (acoustic)', 'Yesterday'))->toBeTrue()
            ->and(PendingCatalogRules::showsSong('Yesterday acoustic', 'Yesterday'))->toBeFalse()
            ->and(PendingCatalogRules::showsSong('Let It Be', 'Yesterday'))->toBeFalse();
    }

    public function test_a_saved_event_imports_its_linked_setlist_and_an_unlinked_one_has_none(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $linked = Event::factory()->create();
        $linked->providerReferences()->create(['provider' => 'setlist_fm', 'resource_type' => 'setlist', 'provider_resource_id' => '63de4613']);
        $this->get('/api/v1/providers/setlistfm/events/'.$linked->external_id.'/setlist')->assertOk()->assertJsonPath('data.0.title', 'Yesterday')->assertJsonPath('data.0.song.title', 'Yesterday');
        $this->get('/api/v1/providers/setlistfm/events/'.Event::factory()->create()->external_id.'/setlist')->assertOk()->assertJsonCount(0, 'data');
        ProviderHttp::assertSentCount(1);
    }

    public function test_setlist_song_identity_ignores_case_and_spacing_but_not_the_original_artist(): void
    {
        $artist = SetlistFmApiTest::ARTIST_MBID;
        expect(SetlistFmSongIdentity::key($artist, 'The Beatles', 'Twist  and SHOUT'))->toBe(SetlistFmSongIdentity::key(strtoupper($artist), 'Other name', 'twist and shout'))
            ->and(SetlistFmSongIdentity::key($artist, 'The Beatles', 'Twist and Shout'))->not->toBe(SetlistFmSongIdentity::key(null, 'The Beatles', 'Twist and Shout'))
            ->and(SetlistFmSongIdentity::key(null, 'Chuck  Berry', 'Song'))->toBe(SetlistFmSongIdentity::key(null, 'chuck berry', 'Song'));
    }

    public function test_existing_api_event_uses_saved_details_without_another_provider_read(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $event = Event::factory()->create(['title' => 'Saved title']);
        $event->providerReferences()->create(['provider' => 'setlist_fm', 'resource_type' => 'setlist', 'provider_resource_id' => '63de4613']);
        $row = $this->arrayAt($this->get($this->searchUrl())->assertOk()->json('data.0'));
        $this->get($this->previewUrl($row))
            ->assertOk()->assertJsonPath('data.0.localEvent.title', 'Saved title');
        ProviderHttp::assertSentCount(1);
    }

    public function test_performance_search_narrows_by_city_and_state(): void
    {
        $this->fakeSearch([SetlistFmApiTest::performance()]);
        $this->get($this->searchUrl(['cityId' => '5368361', 'cityName' => 'ignored', 'stateCode' => 'CA', 'countryCode' => 'US']))->assertOk()->assertJsonCount(1, 'data');
        ProviderHttp::assertSent(fn (RecordedRequest $request): bool => str_contains($request->url(), 'search/setlists') && $request['cityId'] === '5368361' && $request['stateCode'] === 'CA' && ! isset($request['cityName']));
        ProviderHttp::assertNotSent(fn (RecordedRequest $request): bool => isset($request['state']));
        $this->get($this->searchUrl(['cityName' => 'La Plata', 'state' => 'Buenos Aires', 'countryCode' => 'AR']))->assertOk();
        ProviderHttp::assertSent(fn (RecordedRequest $request): bool => str_contains($request->url(), 'search/setlists') && ($request['cityName'] ?? null) === 'La Plata' && ($request['state'] ?? null) === 'Buenos Aires');
        foreach ([['cityId' => 'abc'], ['stateCode' => 'C A'], ['cityName' => str_repeat('x', 256)], ['state' => str_repeat('x', 256)]] as $invalid) {
            $this->get($this->searchUrl($invalid))->assertUnprocessable();
        }
    }

    public function test_city_search_returns_valid_cities_with_their_state(): void
    {
        ProviderHttp::fake(['https://api.setlist.fm/rest/1.0/search/cities*' => ProviderHttp::response(['cities' => [
            ['id' => '3435910', 'name' => 'Buenos Aires', 'state' => 'Buenos Aires F.D.', 'stateCode' => '07', 'country' => ['code' => 'AR']],
            ['id' => '3435910', 'name' => 'Duplicate', 'country' => ['code' => 'AR']],
            ['id' => 'bad', 'name' => 'Broken', 'country' => ['code' => 'AR']],
            ['id' => '3429652', 'name' => 'La Plata', 'state' => 'Buenos Aires', 'country' => ['code' => 'AR']],
        ], 'total' => 4])]);
        $this->get('/api/v1/providers/setlistfm/cities?'.http_build_query(['name' => 'Buenos', 'countryCode' => 'AR']))->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonPath('data.0.id', '3435910')->assertJsonPath('data.0.stateCode', '07')->assertJsonPath('data.1.state', 'Buenos Aires')->assertJsonPath('data.1.stateCode', null);
        ProviderHttp::assertSent(fn (RecordedRequest $request): bool => str_contains($request->url(), 'search/cities') && $request['name'] === 'Buenos' && $request['country'] === 'AR');
        $this->get('/api/v1/providers/setlistfm/cities?'.http_build_query(['name' => 'La Plata', 'state' => 'Buenos Aires']))->assertOk();
        ProviderHttp::assertSent(fn (RecordedRequest $request): bool => str_contains($request->url(), 'search/cities') && $request['name'] === 'La Plata' && ($request['state'] ?? null) === 'Buenos Aires');
        $this->get('/api/v1/providers/setlistfm/cities?name=Bu')->assertUnprocessable();
        $this->get('/api/v1/providers/setlistfm/cities?'.http_build_query(['name' => 'Buenos', 'q' => 'x']))->assertUnprocessable();
    }

    public function test_first_date_reads_the_last_page_for_the_earliest_matching_show(): void
    {
        $show = fn (string $id, string $date, string $tour = 'North American Tour 1964'): array => SetlistFmApiTest::performance(['id' => $id, 'url' => 'https://www.setlist.fm/setlist/the-beatles/1964/hollywood-bowl-hollywood-ca-'.$id.'.html', 'eventDate' => $date, 'tour' => ['name' => $tour]]);
        ProviderHttp::fake([
            'https://api.setlist.fm/rest/1.0/search/setlists?*p=1*' => ProviderHttp::response(['setlist' => [$show('1a', '30-08-1964'), $show('1b', '29-08-1964')], 'total' => 3, 'page' => 1, 'itemsPerPage' => 2]),
            'https://api.setlist.fm/rest/1.0/search/setlists?*p=2*' => ProviderHttp::response(['setlist' => [$show('1c', '23-08-1964'), $show('1d', '01-01-1964', 'Other tour')], 'total' => 3, 'page' => 2, 'itemsPerPage' => 2]),
        ]);
        $this->get('/api/v1/providers/setlistfm/first-date?'.http_build_query(['artistMbid' => SetlistFmApiTest::ARTIST_MBID, 'period' => 'past', 'tourName' => 'North American Tour 1964', 'cityId' => '5368361']))->assertOk()
            ->assertJsonPath('data.0.date', '1964-08-23')->assertJsonPath('data.0.performances', 3);
        ProviderHttp::assertSentCount(2);
    }

    public function test_first_date_of_a_single_page_costs_one_read_and_no_match_is_null(): void
    {
        $this->fakeSearch([], 0);
        $this->get('/api/v1/providers/setlistfm/first-date?'.http_build_query(['artistMbid' => SetlistFmApiTest::ARTIST_MBID, 'period' => 'past', 'tourName' => 'Unknown']))->assertOk()->assertJsonPath('data.0.date', null);
        ProviderHttp::assertSentCount(1);
    }
}
