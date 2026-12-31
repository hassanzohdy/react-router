import type { RouterHistory } from "../history";

/**
 * A session history that behaves like the browser's: a push drops the forward
 * entries, and a move finishes later and then fires `popstate`. Its entries
 * are readable, which `window.history` does not allow.
 *
 * It keeps `window.location` in step because the router reads the URL there,
 * and dispatches on `window` because the router subscribed at import time.
 */
export class HistoryStack implements RouterHistory {
  public entries: string[];
  public index: number;

  public constructor(entries: string[], index = entries.length - 1) {
    this.entries = entries;
    this.index = index;
    this.syncLocation();
  }

  public get current() {
    return this.entries[this.index];
  }

  public pushState(_state: unknown, _title: string, url: string) {
    this.entries = [...this.entries.slice(0, this.index + 1), url];
    this.index++;
    this.syncLocation();
  }

  public replaceState(_state: unknown, _title: string, url: string) {
    this.entries[this.index] = url;
    this.syncLocation();
  }

  public onPopState(callback: () => void) {
    window.addEventListener("popstate", callback);

    return () => window.removeEventListener("popstate", callback);
  }

  public go(delta: number) {
    setTimeout(() => this.move(delta), 0);
  }

  /** The user pressed Back (-1) or Forward (1). */
  public move(delta: number) {
    this.index += delta;
    this.syncLocation();
    window.dispatchEvent(new Event("popstate"));
  }

  private syncLocation() {
    window.history.replaceState(null, "", this.current);
  }
}

/** Let promises settle and pending history moves finish. */
export function settle() {
  return new Promise<void>(resolve => setTimeout(resolve, 10));
}
