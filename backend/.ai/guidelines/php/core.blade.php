# PHP

@php
/** @var \Laravel\Boost\Install\GuidelineAssist $assist */
@endphp
- Always use curly braces for control structures, even for single-line bodies.
- Use PHP 8 constructor property promotion: `public function __construct(public GitHub $github) { }`. Do not leave empty zero-parameter `__construct()` methods unless the constructor is private.
- Use explicit return type declarations and type hints for all method parameters: `function isAccessible(User $user, ?string $path = null): bool`
@if(empty($assist->enums()) || !preg_match('/^\s*case\s+[A-Z][A-Z0-9_]{2,}/m', $assist->enumContents()))
- Use TitleCase for Enum keys: `FavoritePerson`, `BestLake`, `Monthly`.
@else
- Follow existing application Enum naming conventions.
@endif
- Write no code comments (`docs/adr/0001-no-code-comments.md`): carry intent in names, types and tests, record a non-obvious decision as an ADR in `docs/adr/`, and file a known workaround as a GitHub issue. PHPStan's `spectacles.codeComment` rule enforces this.
- Put types in type-only PHPDoc blocks with array shape definitions, holding tags and no prose.
