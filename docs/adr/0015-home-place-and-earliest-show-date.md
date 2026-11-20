# 0015. The wizard narrows events by a home place and starts at the earliest matching show

- Status: Accepted
- Date: 2026-11-20

## Context

Finding a concert in the wizard needs a date and a venue. setlist.fm's setlist search filters by city, state and country, and returns results newest first, 20 a page. Most people go to concerts in one area. Each setlist.fm read counts against a daily quota.

## Decision

- A user's profile stores an optional home place: `country_code` (ISO 3166-1 alpha-2), `region` and `city` on `users`. They appear only in the private current-user response, never in the public user resource.
- A new wizard starts with that place in the event step. Country and state are selects and city is a searchable field. The user changes them to narrow the event list, so manual search is done by changing the place rather than with a separate form. A restored draft keeps its own place. The place never overrides a chosen venue or event.
- State and city options come from the user's saved venues and from setlist.fm's city search, which needs 3 characters and is debounced. A city picked from setlist.fm carries its setlist.fm city ID and state code, and searches use that ID. A city typed by hand, and the saved home city, search by name, because the profile does not keep setlist.fm IDs. A state without a state code is sent by name as setlist.fm's `state` parameter, which matches loosely: "Buenos Aires" also matches the Autonomous City of Buenos Aires.
- Once the artist, tour or place changes, the wizard looks up the earliest matching show after a 500 ms debounce, so changing several selects costs one lookup. The lookup reads the first results page, plus the last page when there are more. The date fills only when it is empty, or when the wizard filled it before. The user can change it to pick another night.
- Saved events are narrowed by place on the client, because the local events search has no city filter. A saved venue whose city, region or country is unknown is not excluded by that field.

## Consequences

- With a home place set, the event step usually opens with a date and suggestions already showing.
- An earliest-date lookup costs one or two setlist.fm reads; a city search costs one.
- The earliest date is taken from the oldest results page and filtered on the returned rows by tour, country and artist name. A tour whose setlist.fm name differs from the chosen tour name finds no date.
- The city search's `name`, `country` and `state` parameters and the setlist search's `state`, `stateCode` and `countryCode` were checked once against the live API on 2026-11-20. The last-page read relies on `total` and `itemsPerPage`, which the live response carries.
