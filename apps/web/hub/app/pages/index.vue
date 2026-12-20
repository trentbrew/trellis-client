<script setup lang="ts">
  import {
    FlexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getSortedRowModel,
    useVueTable,
    type ColumnDef,
    type SortingState,
  } from '@tanstack/vue-table'
  import type { DecisionRow } from '../../server/utils/decisions'

  const { data, status, error, refresh } = useFetch<{ rows: DecisionRow[]; total: number; truncated: boolean }>(
    '/api/hub/decisions',
  )

  const sorting = ref<SortingState>([])
  const filter = ref('')

  const columns: ColumnDef<DecisionRow>[] = [
    { accessorKey: 'title', header: 'Title' },
    { accessorKey: 'toolName', header: 'Tool' },
    { accessorKey: 'createdBy', header: 'By' },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: (c) => {
        const at = new Date(c.getValue<string>())
        return Number.isNaN(at.getTime()) ? '—' : at.toLocaleString()
      },
    },
  ]

  const table = useVueTable({
    get data() {
      return data.value?.rows ?? []
    },
    columns,
    state: {
      get sorting() {
        return sorting.value
      },
      get globalFilter() {
        return filter.value
      },
    },
    onSortingChange: (next) => {
      sorting.value = typeof next === 'function' ? next(sorting.value) : next
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const sortMark = (dir: false | 'asc' | 'desc') => (dir === 'asc' ? ' ↑' : dir === 'desc' ? ' ↓' : '')
</script>

<template>
  <main class="mx-auto max-w-6xl p-4">
    <header class="mb-3 flex flex-wrap items-center gap-3">
      <h1 class="text-lg font-semibold">Decisions</h1>
      <span v-if="data" class="text-sm text-muted-foreground">
        {{ data.rows.length }} loaded · {{ data.total }} in hub
        <template v-if="data.truncated">· list is truncated</template>
      </span>
      <input
        v-model="filter"
        type="search"
        placeholder="Filter"
        aria-label="Filter decisions"
        class="ml-auto rounded-md border border-border bg-card px-2 py-1 text-sm"
      />
      <button class="rounded-md border border-border px-2 py-1 text-sm" @click="refresh()">Refresh</button>
    </header>

    <p v-if="error" role="alert" class="rounded-md border border-border p-3">
      Could not read the hub: {{ error.statusMessage || 'unknown error' }}. Nothing is cached or substituted.
    </p>
    <p v-else-if="status === 'pending' || status === 'idle'" class="text-muted-foreground">Loading…</p>
    <div v-else class="overflow-x-auto rounded-md border border-border">
      <table class="w-full text-sm">
        <thead class="bg-muted/50 text-left">
          <tr v-for="group in table.getHeaderGroups()" :key="group.id">
            <th v-for="header in group.headers" :key="header.id" class="px-3 py-2 font-medium">
              <button @click="header.column.toggleSorting()">
                <FlexRender :render="header.column.columnDef.header" :props="header.getContext()" />{{
                  sortMark(header.column.getIsSorted())
                }}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in table.getRowModel().rows" :key="row.id" class="border-t border-border hover:bg-muted/50">
            <td v-for="(cell, i) in row.getVisibleCells()" :key="cell.id" class="px-3 py-1.5 align-top">
              <NuxtLink v-if="i === 0" :to="{ path: '/decision', query: { id: row.original.id } }" class="underline">
                {{ row.original.title || row.original.id }}
              </NuxtLink>
              <FlexRender v-else :render="cell.column.columnDef.cell" :props="cell.getContext()" />
            </td>
          </tr>
          <tr v-if="table.getRowModel().rows.length === 0">
            <td :colspan="columns.length" class="px-3 py-6 text-center text-muted-foreground">No decisions to show.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</template>
