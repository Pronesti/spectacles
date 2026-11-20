<?php

namespace Tests\PHPStan;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\PhpDocParser\Ast\PhpDoc\GenericTagValueNode;
use PHPStan\PhpDocParser\Ast\PhpDoc\InvalidTagValueNode;
use PHPStan\PhpDocParser\Ast\PhpDoc\PhpDocTagNode;
use PHPStan\PhpDocParser\Ast\PhpDoc\PhpDocTextNode;
use PHPStan\PhpDocParser\Lexer\Lexer;
use PHPStan\PhpDocParser\Parser\PhpDocParser;
use PHPStan\PhpDocParser\Parser\TokenIterator;
use PHPStan\Rules\IdentifierRuleError;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleErrorBuilder;

/**
 * @implements Rule<FileNode>
 */
final class NoCodeCommentsRule implements Rule
{
    public const string MESSAGE = 'Code comments are banned. Delete it; record a non-obvious decision in docs/adr/ and a known hack in a GitHub issue.';

    private const string DIRECTIVE = '~^(//|#|/\*+)\s*(@phpstan-|@psalm-|phpcs:|@codeCoverageIgnore)~';

    public function __construct(
        private readonly Lexer $lexer,
        private readonly PhpDocParser $phpDocParser,
    ) {}

    public function getNodeType(): string
    {
        return FileNode::class;
    }

    /**
     * @return list<IdentifierRuleError>
     */
    public function processNode(Node $node, Scope $scope): array
    {
        $source = file_get_contents($scope->getFile());
        if ($source === false) {
            return [];
        }

        $errors = [];
        foreach (token_get_all($source) as $token) {
            if (! is_array($token) || ! $this->isBanned($token)) {
                continue;
            }
            $errors[] = RuleErrorBuilder::message(self::MESSAGE)
                ->identifier('spectacles.codeComment')
                ->line($token[2])
                ->build();
        }

        return $errors;
    }

    /**
     * @param  array{0: int, 1: string, 2: int}  $token
     */
    private function isBanned(array $token): bool
    {
        return match ($token[0]) {
            T_COMMENT => preg_match(self::DIRECTIVE, $token[1]) !== 1,
            T_DOC_COMMENT => $this->hasProse($token[1]),
            default => false,
        };
    }

    private function hasProse(string $docComment): bool
    {
        $phpDoc = $this->phpDocParser->parse(new TokenIterator($this->lexer->tokenize($docComment)));

        foreach ($phpDoc->children as $child) {
            if ($child instanceof PhpDocTextNode && trim($child->text) !== '') {
                return true;
            }
            if (! $child instanceof PhpDocTagNode) {
                continue;
            }
            if ($child->value instanceof InvalidTagValueNode) {
                return true;
            }
            if ($child->value instanceof GenericTagValueNode && trim($child->value->value) !== '') {
                return true;
            }
            if (property_exists($child->value, 'description') && is_string($child->value->description) && trim($child->value->description) !== '') {
                return true;
            }
        }

        return false;
    }
}
