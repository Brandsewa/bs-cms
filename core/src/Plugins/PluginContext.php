<?php

declare(strict_types=1);

namespace BsCms\Plugins;

use BsCms\Events\Event;
use BsCms\Events\EventBus;

/**
 * Runtime extension context passed to plugins during boot.
 *
 * Scopes capabilities, config, filter/action hooks, and EventBus listeners to each
 * plugin handle so disabling or uninstalling cleanly tears down registrations.
 */
final class PluginContext
{
    /** @var array<string, list<array{plugin: string, priority: int, seq: int, callback: callable}>> */
    private array $hooks = [];

    /** @var array<string, list<array{type: string, key: string, meta: array<string, mixed>}>> */
    private array $capabilities = [];

    /** @var array<string, array<string, mixed>> */
    private array $pluginConfigs = [];

    /** @var array<string, array<string, list<callable>>> */
    private array $eventListeners = [];

    /** @var array<string, true> */
    private array $attachedBusEvents = [];

    private string $currentPlugin = 'core';
    private int $hookSeq = 0;

    public function __construct(
        private readonly ?EventBus $eventBus = null
    ) {
    }

    /**
     * Execute a plugin boot callback with scoped handle and config context.
     *
     * @param array<string, mixed> $config
     */
    public function runScoped(string $handle, array $config, callable $fn): void
    {
        $prevPlugin = $this->currentPlugin;
        $this->currentPlugin = $handle;
        $this->pluginConfigs[$handle] = $config;

        try {
            $fn();
        } finally {
            $this->currentPlugin = $prevPlugin;
        }
    }

    /**
     * Remove all hooks, capabilities, config cache, and event listeners registered by a plugin.
     */
    public function unregisterPlugin(string $handle): void
    {
        unset($this->capabilities[$handle], $this->pluginConfigs[$handle]);

        foreach ($this->hooks as $hookName => $entries) {
            $remaining = array_values(array_filter(
                $entries,
                static fn (array $entry): bool => $entry['plugin'] !== $handle
            ));
            if ($remaining === []) {
                unset($this->hooks[$hookName]);
            } else {
                $this->hooks[$hookName] = $remaining;
            }
        }

        foreach ($this->eventListeners as $eventName => $byPlugin) {
            unset($this->eventListeners[$eventName][$handle]);
        }
    }

    /**
     * Subscribe the currently booting plugin to an EventBus event.
     */
    public function onEvent(string $eventName, callable $listener): void
    {
        $handle = $this->currentPlugin;
        $this->eventListeners[$eventName][$handle][] = $listener;

        if ($this->eventBus === null || isset($this->attachedBusEvents[$eventName])) {
            return;
        }

        $this->attachedBusEvents[$eventName] = true;
        $this->eventBus->subscribe($eventName, function (Event $event) use ($eventName): void {
            foreach ($this->eventListeners[$eventName] ?? [] as $listeners) {
                foreach ($listeners as $cb) {
                    $cb($event);
                }
            }
        });
    }

    /**
     * Register a filter/action callback for a named extension hook.
     */
    public function addHook(string $hookName, callable $callback, int $priority = 10): void
    {
        $this->hooks[$hookName][] = [
            'plugin' => $this->currentPlugin,
            'priority' => $priority,
            'seq' => $this->hookSeq++,
            'callback' => $callback,
        ];
    }

    public function hasHook(string $hookName): bool
    {
        return !empty($this->hooks[$hookName]);
    }

    /**
     * Pass a value sequentially through all registered callbacks for $hookName.
     */
    public function applyFilters(string $hookName, mixed $value, mixed ...$args): mixed
    {
        foreach ($this->sortedHookCallbacks($hookName) as $callback) {
            $value = $callback($value, ...$args);
        }

        return $value;
    }

    /**
     * Invoke all registered callbacks for $hookName without threading a return value.
     */
    public function doAction(string $hookName, mixed ...$args): void
    {
        foreach ($this->sortedHookCallbacks($hookName) as $callback) {
            $callback(...$args);
        }
    }

    /**
     * Declare a structured capability (block, route, endpoint, tool) provided by the booting plugin.
     *
     * @param array<string, mixed> $meta
     */
    public function registerCapability(string $type, string $key, array $meta = []): void
    {
        $this->capabilities[$this->currentPlugin][] = [
            'type' => $type,
            'key' => $key,
            'meta' => $meta,
        ];
    }

    /**
     * Return declared capabilities for a specific plugin handle.
     *
     * @return list<array{type: string, key: string, meta: array<string, mixed>}>
     */
    public function getCapabilitiesFor(string $pluginHandle): array
    {
        return $this->capabilities[$pluginHandle] ?? [];
    }

    /**
     * Return all declared capabilities indexed by plugin handle.
     *
     * @return array<string, list<array{type: string, key: string, meta: array<string, mixed>}>>
     */
    public function getAllCapabilities(): array
    {
        return $this->capabilities;
    }

    /**
     * Read configuration for the currently booting plugin (or a dot/key inside it).
     */
    public function getConfig(?string $key = null, mixed $default = null): mixed
    {
        return $this->getPluginConfig($this->currentPlugin, $key, $default);
    }

    /**
     * Read persisted configuration for a booted plugin handle.
     */
    public function getPluginConfig(string $handle, ?string $key = null, mixed $default = null): mixed
    {
        $cfg = $this->pluginConfigs[$handle] ?? [];
        if ($key === null || $key === '') {
            return $cfg;
        }

        return array_key_exists($key, $cfg) ? $cfg[$key] : $default;
    }

    /**
     * @return list<callable>
     */
    private function sortedHookCallbacks(string $hookName): array
    {
        $entries = $this->hooks[$hookName] ?? [];
        if ($entries === []) {
            return [];
        }

        usort(
            $entries,
            static fn (array $a, array $b): int => ($a['priority'] <=> $b['priority']) ?: ($a['seq'] <=> $b['seq'])
        );

        return array_map(static fn (array $entry): callable => $entry['callback'], $entries);
    }
}
