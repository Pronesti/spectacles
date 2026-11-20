<?php

declare(strict_types=1);

$musicBrainzContact = trim((string) env('MUSICBRAINZ_CONTACT', ''));
$musicBrainzUserAgent = trim((string) env('MUSICBRAINZ_USER_AGENT', ''));

if ($musicBrainzUserAgent === '' && $musicBrainzContact !== '') {
    $musicBrainzUserAgent = 'Spectacles/1.0 ('.$musicBrainzContact.')';
}

return [
    'setlistfm' => [
        'enabled' => env('SETLISTFM_ENABLED', false),
        'api_key' => env('SETLIST_FM_API_KEY', ''),
        'api_interval_ms' => (int) env('SETLISTFM_API_INTERVAL_MS', 1000),
        'api_daily_limit' => (int) env('SETLISTFM_API_DAILY_LIMIT', 100),
        'user_agent' => env('SETLISTFM_USER_AGENT', '') ?: $musicBrainzUserAgent,
        'cache_seconds' => (int) env('SETLISTFM_CACHE_SECONDS', 0),
    ],
    'venue_images' => [
        'enabled' => env('VENUE_IMAGES_ENABLED', false),
        'wikidata_interval_ms' => (int) env('VENUE_IMAGES_WIKIDATA_INTERVAL_MS', 1000),
        'wikidata_daily_limit' => (int) env('VENUE_IMAGES_WIKIDATA_DAILY_LIMIT', 0),
        'commons_interval_ms' => (int) env('VENUE_IMAGES_COMMONS_INTERVAL_MS', 1000),
        'commons_daily_limit' => (int) env('VENUE_IMAGES_COMMONS_DAILY_LIMIT', 0),
        'cache_seconds' => (int) env('VENUE_IMAGES_CACHE_SECONDS', 0),
    ],
    'artist_images' => [
        'enabled' => env('ARTIST_IMAGES_ENABLED', false),
        'wikidata_sparql_interval_ms' => (int) env('ARTIST_IMAGES_WIKIDATA_INTERVAL_MS', 1000),
        'wikidata_sparql_daily_limit' => (int) env('ARTIST_IMAGES_WIKIDATA_DAILY_LIMIT', 0),
        'audiodb_interval_ms' => (int) env('ARTIST_IMAGES_AUDIODB_INTERVAL_MS', 2000),
        'audiodb_daily_limit' => (int) env('ARTIST_IMAGES_AUDIODB_DAILY_LIMIT', 0),
        'audiodb_key' => env('ARTIST_IMAGES_AUDIODB_KEY', '123'),
        'cache_seconds' => (int) env('ARTIST_IMAGES_CACHE_SECONDS', 0),
    ],
    'musicbrainz' => ['enabled' => env('MUSICBRAINZ_ENABLED', false), 'user_agent' => $musicBrainzUserAgent],

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
