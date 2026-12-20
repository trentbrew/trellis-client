# Trellis Monorepo
# Run `just` to see available commands

set dotenv-load

run:
  @just dev

# Default: show help
default:
    @just --list

# One-command bootstrap for new contributors (installs just/bun/pnpm if missing, then pnpm install)
setup:
    ./scripts/bootstrap.sh

# Install all dependencies
install:
    pnpm install
    @just native-deps

# Rebuild better-sqlite3 for the pinned Node runtime (after install or Node upgrades)
native-deps:
    #!/usr/bin/env bash
    set -euo pipefail
    export PATH="$(mise where node@24)/bin:$PATH"
    pnpm rebuild better-sqlite3

# Start Trellis web app dev server (sidecar + Nuxt concurrently; see apps/web/justfile)
dev:
    @just -f apps/web/justfile -d apps/web run

# Start desktop app (auto-starts web dev server in background)
desktop:
    #!/usr/bin/env bash
    set -euo pipefail
    PORT="${TRELLIS_PORT:-1414}"
    echo "🚀 Starting Trellis web server on :$PORT..."
    # Kill any stale process holding the port so dev-safe.mjs can write fresh artifacts
    lsof -ti:"$PORT" | xargs kill -9 2>/dev/null || true
    pnpm --filter ./apps/web dev &
    WEB_PID=$!
    trap "kill $WEB_PID 2>/dev/null || true" EXIT
    echo "⏳ Waiting for web server on :$PORT..."
    until curl -s "http://localhost:$PORT/api/graph/health" > /dev/null 2>&1; do sleep 1; done
    echo "✅ Web server ready — launching desktop..."
    pnpm --filter ./apps/desktop dev

# Build all packages
build:
    pnpm -r build

# Build Trellis web app only
build-web:
    pnpm --filter ./apps/web build

# Run linting across all packages
lint:
    pnpm -r lint

# Fix lint issues across all packages
lint-fix:
    pnpm -r lint:fix

# Format all files
format:
    pnpm -r format

# Run tests across all packages
test:
    pnpm -r test

# Run typechecking
typecheck:
    pnpm -r typecheck

# Fail on disallowed @turtle.tech/tql imports (ADR-001 Phase 6)
check-kernel-imports:
    node scripts/check-kernel-imports.mjs

# Clean all node_modules and build artifacts
clean:
    rm -rf node_modules
    rm -rf apps/v1/node_modules apps/v1/dist
    rm -rf apps/v2/node_modules apps/v2/.nuxt apps/v2/dist
    rm -rf packages/*/node_modules

# Reset everything and reinstall
reset: clean install

# Update dependencies
update:
    pnpm update -r --latest

# Generate Nix flake lock
nix-lock:
    nix flake update

# Enter Nix dev shell
nix-shell:
    nix develop

# Auto-commit changes every minute (useful for backup)
auto-commit interval="60":
    ./.scripts/auto-commit.sh {{interval}}

# ── Machine graph (read-only trial, see apps/web/hub/README.md) ──────────

# Build and start the read-only machine-graph UI at http://127.0.0.1:1415
hub: hub-build
    cd apps/web && mise exec node@24 -- node hub/start.mjs

# Build the read-only machine-graph UI without starting it
hub-build:
    cd apps/web && mise exec node@24 -- node node_modules/nuxt/bin/nuxt.mjs build hub

# ── Trellis CLI ──────────────────────────────────────────────────────────

# Setup MCP for AI assistants (claude, windsurf, cursor, continue, or --all)
setup-mcp assistant="--help":
    node scripts/setup-mcp.mjs {{assistant}}

# Run the trellis CLI (pass arguments after --)
trellis *ARGS:
    node packages/trellis-cli/bin/trellis.mjs {{ARGS}}

# Quick: query the graph
trellis-query *EQLS:
    node packages/trellis-cli/bin/trellis.mjs query {{EQLS}}

# Quick: watch for realtime mutations
trellis-watch:
    node packages/trellis-cli/bin/trellis.mjs watch --pretty

# Quick: health check
trellis-health:
    node packages/trellis-cli/bin/trellis.mjs health --pretty

# E2E smoke test (requires running dev server on $TRELLIS_PORT)
trellis-test:
    node packages/trellis-cli/test/e2e.mjs

# ── InstantDB CLI ──────────────────────────────────────────────────────

# Run any instant-cli command (pass arguments after --)
instant *ARGS:
    cd apps/web && pnpm exec instant-cli {{ARGS}} --app "$INSTANTDB_APP_ID"

# Push schema to InstantDB cloud
instant-push-schema:
    cd apps/web && pnpm exec instant-cli push schema --app "$INSTANTDB_APP_ID"

# Push permissions to InstantDB cloud
instant-push-perms:
    cd apps/web && pnpm exec instant-cli push perms --app "$INSTANTDB_APP_ID"

# Push both schema and permissions
instant-push: instant-push-schema instant-push-perms
