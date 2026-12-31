# Changelog — @mongez/react-router

## [2.9.0] — 2026-12-31

### Added

- **Navigation guards:** `onBeforeNavigate(({ to, from, mode }) => …)` asks before the user leaves a page and returns the unsubscribe function. Returning `false`, or a promise of `false`, cancels. It covers `router.goTo`, `navigateTo`, `navigateBack`, `<Link>`, silent navigation, `changeLocaleCode` and the browser's Back/Forward. A newer navigation replaces one that still waits for an answer, and a guard that throws cancels. Closing the tab still needs the browser's `beforeunload`.
- **Replace navigation:** `<Link replace>`, `router.goTo(path, mode, { replace: true })` and `navigateTo(path, localeCode, appName, { replace: true })` replace the current history entry instead of adding one.
- **`refreshSamePathOnBackForward` configuration** (default `true`, today's behavior). Set it to `false` to re-render in place when Back/Forward changes only the query string or the hash: the page keeps its state and the router does not scroll to top.
- `RouterHistory` has an optional `go(delta)`, used to finish an allowed Back/Forward. Without it the router pushes the target.
- New types: `NavigationGuard`, `NavigationGuardInput`, `NavigateOptions`.

### Changed

- **The query-string parser converts a value to a number only when the number writes back as the same text**, the same rule as `@mongez/query-string` 1.3.0. `?zip=007`, `?price=1.50`, `?n=1e3` and long ids stay strings.
- **`<Link>` does nothing when your `onClick` calls `event.preventDefault()`.** It used to navigate anyway.

### Fixed

- `changeLocaleCode(code, "soft")` keeps the query string and the hash, as `"hard"` does.
- `router.goTo` no longer rewrites the query string: `?next=https://example.com/a/../b` lost a slash and its dot segments.

### Upgrading

- Query values such as `007`, `1.50`, `+5` and `1e3` used to be numbers. Wrap them with `Number(value)` where your code needs the number.
- Check `<Link onClick>` handlers that call `event.preventDefault()`: the link no longer navigates after them. Remove the call if the link should still navigate.

## [2.8.2] — 2026-11-16

### Fixed

- The query-string parser no longer throws on malformed percent-encoding (`%`, `%ZZ`, truncated UTF-8) or on a scalar mixed with an array or object under one key; same rules as `@mongez/query-string` 1.2.6.
- `?toString[]=1` (or any other inherited `Object.prototype` name used as an array key) no longer puts the built-in function into the parsed array; only own entries count as an earlier value.

## [2.8.1] — 2026-09-25

### Changed
- Added a grouped Agent Kit skills index for topic-based discovery.

## [Unreleased]

### Added

- **`exports` map, pointing at TypeScript source** (`package.json`). The package previously declared only `main: "src/index.ts"` and no `exports`, so subpath imports were impossible and the entry shape depended on the consumer's resolver. `main` / `module` / `types` now all point at `./src/index.ts`, and an `exports` map declares `.`, `./navigation` and `./package.json`. The root entry's resolution and its exported surface are unchanged. Note that adding `exports` also *closes* the package: deep paths such as `@mongez/react-router/src/utilities` no longer resolve. Nothing in the documented API ever required one.
- **`@mongez/react-router/navigation` subpath — the client navigation seam** (`src/navigation.ts`). Exposes `setHistory`, `getHistory`, `resetHistory`, `browserHistory` and the `RouterHistory` type; `setHistory` was previously marked internal and unannounced. This is for hosts that own routing and mounting themselves (an SSR framework whose server router already picked the page and mounts `#root`) and need `<Link>` clicks and `router.goTo` to route through their navigation rather than `window.history`. The entry re-exports `src/history.ts`, which imports nothing, so the module graph reachable from it contains neither the router singleton, the matcher, the renderer, nor React — verified by bundling a consumer and inspecting the resolved inputs. Everything else stays on the root entry on purpose: `<Link>`, `navigateTo`, `router` and friends all reach `src/router.tsx`, which statically imports `./matcher` and `./renderer`, and `./renderer` mounts `#root` itself.

## [2.8.0] — 2026-08-17

Security release. The two fixes below are both reachable from attacker-controlled URLs — a link a user clicks is enough — so they apply to every browser consumer.

### Security

- **Prototype pollution through bracket-notation query keys** (`src/query-string-parsers.ts`). The object parser walked `key[sub][deep]` segments by assigning into a plain `{}` accumulator, so `?__proto__[isAdmin]=1` or `?constructor[prototype][isAdmin]=1` wrote through to `Object.prototype` — after which *every* object in the page reads `isAdmin` as `"1"`, including ones used for authorization decisions in consuming apps. `__proto__`, `constructor` and `prototype` are now rejected as key segments, and every accumulator the parser builds is created with `Object.create(null)`, so a nesting level can never resolve to a prototype in the first place. Legitimate keys are unaffected.
- **Open redirect in `<Link>`** (`src/helpers.tsx`, `src/components/Link/Link.tsx`). Internal-vs-external routing was decided by "does the path start with `/`", which is not sufficient: browsers treat `\` as equivalent to `/` for special schemes, so `/\evil.com` and the protocol-relative `//evil.com` both start with `/` yet resolve to a *foreign origin*. Such a path was routed through the client-side router as if it were a local route. `isInternalPath()` now additionally rejects protocol-relative (`//…`) targets and any path containing a backslash; those values fall through to normal anchor behaviour instead of being treated as internal routes. If you were relying on `<Link>` to navigate to `//cdn.example.com/…`, pass an explicit absolute URL (`https://cdn.example.com/…`).

### Changed

- **`react` / `react-dom` peer range capped at `>=18 <20`** (`package.json`). Was `>=18`, which advertised support for majors that do not exist yet and cannot have been tested. The upper bound is lifted deliberately, per major, after the matrix runs green.

## [2.7.4] — 2026-05-26

### Fixed

- **`RouterWrapper` event-subscription leak (BIG)**: the previous implementation called `routerEvents.onRendering(...)` inside the render body via an IIFE, which created a *new* event subscription on every React render and only cleaned up the most recent one — leaking subscriptions under React 18 concurrent rendering and `StrictMode`'s double-render pass. Rebuilt the component on `useSyncExternalStore` with a single module-level store. `subscribe` opens at most one `router.rendering` subscription (refcounted by listener count) and cleans up when the last subscriber detaches; `getSnapshot` returns the current `{ Layout, content, isLoading }` triple. All original side effects (route key generation, `router.activeRoute` mutation, `"rendered"` event firing on `setTimeout(0)`, content caching, middleware execution) are preserved on the store's mutation path. (`src/components/RouterWrapper.tsx`)
- **Matcher pattern-cache invalidation**: the module-level `cache: any = {}` in `src/matcher.ts` was never cleared when `router.setMatcher(...)` replaced the matcher, so swapping matchers would silently keep using regexps compiled by the previous matcher. The cache is now scoped per matcher reference via a `WeakMap<UrlMatcher, ...>`, so a new matcher implicitly starts with a fresh cache and old caches become garbage-collectable along with the matcher they belong to. (`src/matcher.ts`)
- **`Math.random().toString(36).substring(7)` can return an empty string**: occurred at `src/router.tsx` (`refreshActiveRouteKey`) and `src/components/RouterWrapper.tsx` (`updatePage`) when the base-36 representation of the random value had fewer than 7 characters. An empty React `key` defeats the reconciler's mount/unmount. Replaced with `generateRouteKey()`, which composes two padded base-36 chunks and is guaranteed non-empty (6–12 chars). (`src/router.tsx`, `src/components/RouterWrapper.tsx`)
- **`Link` `forwardRef` generic order**: `forwardRef<LinkProps>(InnerLink) as React.FC<LinkProps>` typed the first generic as the ref element (it's actually the props slot) and the cast hid the mismatch — consumers got an incorrectly typed ref. Now `forwardRef<HTMLAnchorElement, LinkProps>(InnerLink)`; the inner ref-forwarding callback also now handles both object refs and callback refs, where it previously assumed an object ref. (`src/components/Link/Link.tsx`)
- **Router constructor SSR crash**: the singleton was instantiated at module load and called `window.addEventListener("popstate", ...)` plus `routerEvents.onNavigating(...)` (via `setScrollToTop("smooth")`) unconditionally, making `import "@mongez/react-router"` throw under SSR/Node where `window` is undefined. The constructor now guards both with `typeof window !== "undefined"`. Browser behaviour is unchanged — consumers that rely on listeners-being-active-on-import still get that. (`src/router.tsx`)

### Added

- **AI kit**: `llms.txt`, `llms-full.txt`, and `skills/` folder (`README`, `overview`, `routes`, `navigation`, `params`, `lazy-loading`, `localization`, `recipes`) for tool-assisted development against the public API.
- **README rewrite**: technical reference covering every export, with the configuration table generated from the actual `RouterConfigurations` type. Removed examples that referenced non-exported helpers (e.g. `getCurrentLocaleCode`, `getApps`).
- **Test suite**: vitest + happy-dom + `@testing-library/react`. Covers route registration, dynamic segment parsing (`:id`, `:id?`, `:id+`, `:id*`), groups and `partOf`, programmatic navigation (`navigateTo` / `navigateBack` / `silentNavigation` / `refresh`), `<Link>` rendering and click interception (incl. modifier keys, `target="_blank"`, `email` / `tel` / external URL passthrough), the query-string parser/serializer, the URL pattern matcher, router events, base path, and not-found handling.
- **CHANGELOG**: this file.
- **CI**: GitHub Actions workflow `Test` running Node 18/20/22 on Ubuntu, Node 20 on Windows, plus a React 19 cross-matrix entry on Node 20 / Ubuntu.
- **`vitest.config.ts`**: happy-dom environment, React plugin, self-detecting sibling-alias resolver. The aliases for `@mongez/concat-route` and `@mongez/events` short-circuit `node_modules` when their source folders exist locally (monorepo dev), and silently fall back to the published packages in CI.
- **`package.json` metadata**:
  - `description` updated from "A powerful react router system with lazy loading" to a feature-list-shaped one-liner.
  - `keywords` expanded with `routing`, `lazy-loading`, `code-splitting`, `middleware`, `i18n`, `localization`, `prefetch`, `chunk-error`, `react-router`.
  - `sideEffects: false` (enables tree-shaking; the package source has no top-level side effects beyond the singleton instantiation in `router.tsx`, which consumers must opt into by importing the default export anyway).
  - `scripts.test` and `scripts.test:watch` for vitest.
  - `devDependencies` for the vitest stack (`vitest`, `happy-dom`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/dom`, `react`, `react-dom`, `@types/react`, `@types/react-dom`, `typescript`).
- **`router-wrapper.test.tsx`**: new test file covering the rebuilt `RouterWrapper` — subscription-lifecycle assertions (at most one `router.rendering` subscription regardless of render count, single subscription shared across multiple wrapper instances, tear-down on unmount) and rendering-behavior assertions (initial render of the matched route, re-render in response to a `"rendering"` event, `"rendered"` event firing).
- **`generateRouteKey` tests in `router.test.ts`**: explicit coverage of the random-key replacement — non-empty for all `Math.random()` corner cases (0, tiny, near-1), stable length bounds, and `refreshActiveRouteKey` always assigning a non-empty key.
- **Link `forwardRef` tests in `link.test.tsx`**: object refs and callback refs both receive the underlying `HTMLAnchorElement`.
- **Matcher cache-invalidation test in `router.test.ts`**: swapping the matcher via `setMatcher` produces results from the new matcher, not from the prior matcher's compiled cache.
