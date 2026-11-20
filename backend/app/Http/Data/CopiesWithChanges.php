<?php

namespace App\Http\Data;

trait CopiesWithChanges
{
    public function copyWith(mixed ...$changes): static
    {
        $arguments = [];
        foreach ((new \ReflectionMethod(static::class, '__construct'))->getParameters() as $parameter) {
            $arguments[$parameter->getName()] = $this->{$parameter->getName()};
        }

        return (new \ReflectionClass(static::class))->newInstanceArgs([...$arguments, ...$changes]);
    }
}
