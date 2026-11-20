<?php

declare(strict_types=1);

namespace App\Http\Integrations\AudioDb;

use App\Http\Integrations\ProviderConnector;
use Saloon\Traits\Plugins\AcceptsJson;

class AudioDbConnector extends ProviderConnector
{
    use AcceptsJson;

    public function resolveBaseUrl(): string
    {
        return 'https://www.theaudiodb.com';
    }
}
