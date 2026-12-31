import type {
  NavigationGuard,
  NavigationGuardInput,
  NavigationMode,
} from "./types";

/**
 * Navigation guards, and the bookkeeping Back/Forward needs.
 *
 * This module imports types only. It never touches the router, so the router,
 * the wrapper and the query-string helpers can all use it without a cycle.
 */

// Each subscription is its own object, so registering one callback twice
// gives two registrations that unsubscribe independently.
let guards: { callback: NavigationGuard }[] = [];

// Number of the newest navigation. A guard that answers late compares its own
// number with this one: when they differ, a newer navigation took over.
let currentAttempt = 0;

let unguardedDepth = 0;

let trackedUrl = "";

/**
 * Ask before every navigation. Returning `false`, or a promise of `false`,
 * cancels it; any other answer lets it continue.
 *
 * Returns the unsubscribe function.
 */
export function onBeforeNavigate(callback: NavigationGuard): () => void {
  const guard = { callback };

  guards = [...guards, guard];

  return () => {
    guards = guards.filter(current => current !== guard);
  };
}

export function hasNavigationGuards() {
  return guards.length > 0;
}

/**
 * Drop any guard answer that is still pending.
 */
export function supersedePendingNavigation() {
  return ++currentAttempt;
}

/**
 * Run the callback without asking the guards. Used for navigations that
 * continue one the guards already allowed, such as a middleware redirect.
 */
export function withoutNavigationGuards<T>(callback: () => T): T {
  unguardedDepth++;

  try {
    return callback();
  } finally {
    unguardedDepth--;
  }
}

function reportGuardError(error: unknown) {
  console.error("Navigation guard failed, the navigation was cancelled:", error);
}

function isPromise(value: unknown): value is PromiseLike<boolean | void> {
  return typeof (value as PromiseLike<unknown> | undefined)?.then === "function";
}

/**
 * Ask the guards in order and stop at the first refusal. The answer stays
 * synchronous for as long as the guards answer synchronously.
 */
function askGuards(
  callbacks: NavigationGuard[],
  navigation: NavigationGuardInput,
  isCurrent: () => boolean,
): boolean | Promise<boolean> {
  for (let i = 0; i < callbacks.length; i++) {
    const answer = callbacks[i](navigation);

    if (isPromise(answer)) {
      return Promise.resolve(answer).then(allowed => {
        if (allowed === false || !isCurrent()) return false;

        return askGuards(callbacks.slice(i + 1), navigation, isCurrent);
      });
    }

    // A guard may have started another navigation itself.
    if (answer === false || !isCurrent()) return false;
  }

  return true;
}

/**
 * Run `proceed` when every guard allows the navigation and no newer one has
 * started meanwhile. Without guards it runs immediately.
 *
 * A guard that throws synchronously cancels the navigation and rethrows to
 * the caller. A rejected promise has no caller left, so it is logged, and so
 * is a synchronous error when `logErrors` is set.
 */
export function guardNavigation(
  to: string,
  mode: NavigationMode,
  proceed: () => void,
  { from = readUrl(), logErrors = false } = {},
) {
  const attempt = supersedePendingNavigation();

  if (guards.length === 0 || unguardedDepth > 0) {
    proceed();
    return;
  }

  const isCurrent = () => attempt === currentAttempt;

  let answer: boolean | Promise<boolean>;

  try {
    answer = askGuards(
      guards.map(guard => guard.callback),
      { to, from, mode },
      isCurrent,
    );
  } catch (error) {
    if (!logErrors) throw error;

    reportGuardError(error);
    return;
  }

  if (typeof answer === "boolean") {
    if (answer) proceed();
    return;
  }

  answer.then(allowed => {
    if (allowed && isCurrent()) proceed();
  }, reportGuardError);
}

/**
 * The browser's current path, query string and hash.
 */
export function readUrl() {
  // Also safe on a server, where `<Link>` is imported but nothing navigates.
  if (typeof window === "undefined") return "";

  const { pathname, search, hash } = window.location;

  return pathname + search + hash;
}

/**
 * Remember the current URL. By the time `popstate` fires the browser already
 * shows the new URL, so the one being left has to be known beforehand.
 */
export function trackUrl() {
  trackedUrl = readUrl();
}

export function getTrackedUrl() {
  return trackedUrl;
}

/**
 * Split a URL into its path and everything from the first `?` or `#`.
 */
export function splitUrl(url: string): [path: string, suffix: string] {
  const index = url.search(/[?#]/);

  return index === -1 ? [url, ""] : [url.slice(0, index), url.slice(index)];
}
