<script setup lang="ts">
  const route = useRoute()
  const id = computed(() => String(route.query.id ?? ''))
  const { data, status, error } = useFetch<Record<string, unknown>>('/api/hub/decision', { query: { id } })

  /** Pretty-print JSON stored as a string; everything renders as escaped text. */
  function display(value: unknown): string {
    if (typeof value !== 'string') return JSON.stringify(value, null, 2)
    if (/^\s*[[{]/.test(value)) {
      try {
        return JSON.stringify(JSON.parse(value), null, 2)
      } catch {
        return value
      }
    }
    return value
  }
</script>

<template>
  <main class="mx-auto max-w-4xl p-4">
    <NuxtLink to="/" class="text-sm underline">← Decisions</NuxtLink>

    <p v-if="error" role="alert" class="mt-3 rounded-md border border-border p-3">
      Could not read this record: {{ error.statusMessage || 'unknown error' }}.
    </p>
    <p v-else-if="status === 'pending' || status === 'idle'" class="mt-3 text-muted-foreground">Loading…</p>
    <p v-else-if="!data || Object.keys(data).length === 0" class="mt-3 text-muted-foreground">
      This record has no fields.
    </p>
    <template v-else>
      <h1 class="mt-3 mb-3 text-lg font-semibold">{{ data.title || data.id }}</h1>
      <dl class="rounded-md border border-border">
        <div
          v-for="(value, key) in data"
          :key="key"
          class="grid grid-cols-1 gap-1 border-b border-border p-3 last:border-b-0 sm:grid-cols-[10rem_1fr]"
        >
          <dt class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{ key }}</dt>
          <dd><pre class="whitespace-pre-wrap break-words text-sm">{{ display(value) }}</pre></dd>
        </div>
      </dl>
      <p class="mt-2 text-xs text-muted-foreground">The hub's get_node response carries no links.</p>
    </template>
  </main>
</template>
