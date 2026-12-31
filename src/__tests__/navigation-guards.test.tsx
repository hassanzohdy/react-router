/* eslint-disable @typescript-eslint/no-explicit-any */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Link from "../components/Link";
import RouterWrapper, {
  __resetRouterWrapperForTests,
} from "../components/RouterWrapper";
import { setRouterConfigurations } from "../config";
import { onBeforeNavigate } from "../guards";
import { resetHistory, setHistory } from "../history";
import queryString from "../query-string";
import router from "../router";
import {
  type NavigationGuard,
  type NavigationGuardInput,
  NavigationMode,
} from "../types";
import {
  changeLocaleCode,
  currentRoute,
  navigateTo,
  silentNavigation,
} from "../utilities";
import { HistoryStack, settle } from "./history-stack";

let unsubscribers: (() => void)[] = [];

function guard(callback: NavigationGuard) {
  const unsubscribe = onBeforeNavigate(callback);
  unsubscribers.push(unsubscribe);

  return unsubscribe;
}

function startAt(entries: string[], index?: number) {
  const history = new HistoryStack(entries, index);
  setHistory(history);
  router.parseLocation();

  return history;
}

/** A guard whose answers are given by the test, one per question. */
function deferredGuard() {
  const questions: {
    navigation: NavigationGuardInput;
    answer: (allowed: boolean) => void;
    fail: (error: Error) => void;
  }[] = [];

  guard(
    navigation =>
      new Promise<boolean>((resolve, reject) => {
        questions.push({ navigation, answer: resolve, fail: reject });
      }),
  );

  return questions;
}

beforeEach(() => {
  const r = router as any;
  r.routesList = [];
  r.appsList = [];
  r.currentApp = undefined;
  r.params = {};
  r.activeRoute = null;
  r.activeRouteKey = undefined;
  r.allowedPopUrl = undefined;
  r.hasLocaleCode = false;
  r.initialLocaleCode = "";
  r.currentLocaleCode = "en";
  r.localeCodes = ["en"];
  r.basePath = "/";
  r._forceRefresh = false;
  setRouterConfigurations({ appendLocaleCodeToUrl: false });
  __resetRouterWrapperForTests();
});

afterEach(() => {
  unsubscribers.forEach(unsubscribe => unsubscribe());
  unsubscribers = [];
  cleanup();
  resetHistory();
  vi.restoreAllMocks();
});

describe("onBeforeNavigate — pushed navigations", () => {
  it("receives the full URLs and the mode", () => {
    router.setBasePath("/base");
    startAt(["/base/form?step=2#top"]);
    const callback = vi.fn();
    guard(callback);

    router.goTo("/users?page=1");

    expect(callback).toHaveBeenCalledExactlyOnceWith({
      from: "/base/form?step=2#top",
      to: "/base/users?page=1",
      mode: NavigationMode.navigation,
    });
  });

  it("cancels goTo, navigateTo and silentNavigation on false", () => {
    const history = startAt(["/form"]);
    const refreshSpy = vi.spyOn(router, "refresh");
    guard(() => false);

    router.goTo("/a");
    router.goTo("/a", undefined, { replace: true });
    navigateTo("/b");
    silentNavigation("/c");

    expect(history.entries).toEqual(["/form"]);
    expect(currentRoute()).toBe("/form");
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it("cancels a <Link> click without handing it to the browser", () => {
    const history = startAt(["/form"]);
    guard(() => false);
    const { container } = render(<Link to="/a">x</Link>);

    // fireEvent returns false when the default action was prevented
    expect(fireEvent.click(container.querySelector("a")!)).toBe(false);
    expect(history.entries).toEqual(["/form"]);
  });

  it("navigates synchronously when guards answer synchronously", () => {
    const history = startAt(["/form"]);
    guard(() => true);
    guard(() => undefined);

    router.goTo("/a");

    expect(history.entries).toEqual(["/form", "/a"]);
    expect(currentRoute()).toBe("/a");
  });

  it("stops at the first refusal", () => {
    startAt(["/form"]);
    const second = vi.fn();
    guard(() => false);
    guard(second);

    router.goTo("/a");

    expect(second).not.toHaveBeenCalled();
  });

  it("waits for async guards, in order", async () => {
    const history = startAt(["/form"]);
    const questions = deferredGuard();
    const second = vi.fn(() => true);
    guard(second);

    router.goTo("/a");
    expect(history.entries).toEqual(["/form"]);
    expect(second).not.toHaveBeenCalled();

    questions[0].answer(true);
    await settle();
    expect(second).toHaveBeenCalledOnce();
    expect(history.entries).toEqual(["/form", "/a"]);
  });

  it("cancels on a promise of false", async () => {
    const history = startAt(["/form"]);
    guard(async () => false);

    router.goTo("/a");
    await settle();

    expect(history.entries).toEqual(["/form"]);
  });

  it("lets a newer navigation supersede a pending guard", async () => {
    const history = startAt(["/form"]);
    const questions = deferredGuard();

    router.goTo("/a");
    router.goTo("/b");
    questions[1].answer(true);
    await settle();
    questions[0].answer(true);
    await settle();

    expect(history.entries).toEqual(["/form", "/b"]);
    expect(currentRoute()).toBe("/b");
  });

  it("lets a guard redirect by starting another navigation", () => {
    const history = startAt(["/form"]);
    guard(({ to }) => {
      if (to === "/a") navigateTo("/b");
    });

    router.goTo("/a");

    expect(history.entries).toEqual(["/form", "/b"]);
  });

  it("cancels and rethrows when a guard throws", () => {
    const history = startAt(["/form"]);
    guard(() => {
      throw new Error("broken guard");
    });

    expect(() => router.goTo("/a")).toThrow("broken guard");
    expect(history.entries).toEqual(["/form"]);
  });

  it("cancels and logs when an async guard rejects", async () => {
    const history = startAt(["/form"]);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("broken guard");
    guard(() => Promise.reject(error));

    router.goTo("/a");
    await settle();

    expect(history.entries).toEqual(["/form"]);
    expect(consoleSpy).toHaveBeenCalledWith(expect.any(String), error);
  });

  it("stops asking after unsubscribe, one registration at a time", () => {
    const history = startAt(["/form"]);
    const callback = vi.fn(() => false);
    const first = guard(callback);
    const second = guard(callback);

    first();
    router.goTo("/a");
    expect(callback).toHaveBeenCalledOnce();

    second();
    router.goTo("/a");
    expect(callback).toHaveBeenCalledOnce();
    expect(history.entries).toEqual(["/form", "/a"]);
  });
});

describe("onBeforeNavigate — locale switch", () => {
  beforeEach(() => {
    setRouterConfigurations({ appendLocaleCodeToUrl: true });
    router.setLocaleCodes(["en", "fr"]);
  });

  it("asks once, and leaves the locale alone when refused", () => {
    const history = startAt(["/en/form?step=2"]);
    const callback = vi.fn(() => false);
    guard(callback);

    changeLocaleCode("fr", "soft");

    expect(callback).toHaveBeenCalledExactlyOnceWith({
      from: "/en/form?step=2",
      to: "/fr/form?step=2",
      mode: NavigationMode.changeLocaleCode,
    });
    expect(router.getCurrentLocaleCode()).toBe("en");
    expect(history.entries).toEqual(["/en/form?step=2"]);
  });

  it("asks once and switches when allowed", async () => {
    const history = startAt(["/en/form"]);
    const callback = vi.fn(async () => true);
    guard(callback);

    changeLocaleCode("fr", "soft");
    expect(router.getCurrentLocaleCode()).toBe("en");
    await settle();

    expect(callback).toHaveBeenCalledOnce();
    expect(router.getCurrentLocaleCode()).toBe("fr");
    expect(history.entries).toEqual(["/en/form", "/fr/form"]);
  });
});

describe("onBeforeNavigate — Back/Forward", () => {
  const moves = [
    {
      name: "Back",
      delta: -1,
      target: "/a",
      whilePending: ["/a", "/form"],
      allowed: { entries: ["/a", "/form"], index: 0 },
    },
    {
      name: "Forward",
      delta: 1,
      target: "/c",
      whilePending: ["/a", "/form", "/c", "/form"],
      allowed: { entries: ["/a", "/form", "/c", "/form"], index: 2 },
    },
  ];

  it.each(moves)(
    "$name: lands on the target when allowed, asking once",
    async ({ delta, target, allowed }) => {
      const history = startAt(["/a", "/form", "/c"], 1);
      const refreshSpy = vi.spyOn(router, "refresh");
      const callback = vi.fn(() => true);
      guard(callback);

      history.move(delta);
      await settle();

      expect(callback).toHaveBeenCalledExactlyOnceWith({
        from: "/form",
        to: target,
        mode: NavigationMode.swinging,
      });
      expect(history.entries).toEqual(allowed.entries);
      expect(history.index).toBe(allowed.index);
      expect(window.location.pathname).toBe(target);
      expect(currentRoute()).toBe(target);
      expect(refreshSpy).toHaveBeenCalledExactlyOnceWith(
        NavigationMode.swinging,
      );
    },
  );

  it.each(moves)(
    "$name: stays on the current page when refused",
    async ({ delta, whilePending }) => {
      const history = startAt(["/a", "/form", "/c"], 1);
      const refreshSpy = vi.spyOn(router, "refresh");
      guard(() => false);

      history.move(delta);
      await settle();

      expect(history.entries).toEqual(whilePending);
      expect(history.current).toBe("/form");
      expect(currentRoute()).toBe("/form");
      expect(refreshSpy).not.toHaveBeenCalled();
    },
  );

  it.each(moves)(
    "$name: keeps the current URL until an async guard answers",
    async ({ delta, target, whilePending, allowed }) => {
      const history = startAt(["/a", "/form", "/c"], 1);
      const questions = deferredGuard();

      history.move(delta);
      await settle();
      expect(history.entries).toEqual(whilePending);
      expect(window.location.pathname).toBe("/form");
      expect(currentRoute()).toBe("/form");

      questions[0].answer(true);
      await settle();
      expect(questions).toHaveLength(1);
      expect(history.index).toBe(allowed.index);
      expect(currentRoute()).toBe(target);
    },
  );

  it("asks again on the next move: the bypass is used once", async () => {
    const history = startAt(["/a", "/b", "/c"]);
    const callback = vi.fn(() => true);
    guard(callback);

    history.move(-1);
    await settle();
    history.move(-1);
    await settle();

    expect(callback).toHaveBeenCalledTimes(2);
    expect(currentRoute()).toBe("/a");
  });

  it("lets a navigation supersede a pending Back", async () => {
    const history = startAt(["/a", "/form"]);
    const questions = deferredGuard();

    history.move(-1);
    router.goTo("/d");
    questions[1].answer(true);
    await settle();
    questions[0].answer(true);
    await settle();

    expect(history.entries).toEqual(["/a", "/form", "/d"]);
    expect(history.current).toBe("/d");
    expect(currentRoute()).toBe("/d");
  });

  it("lets Back supersede a pending navigation", async () => {
    const history = startAt(["/a", "/form"]);
    const questions = deferredGuard();

    router.goTo("/d");
    history.move(-1);
    questions[0].answer(true);
    await settle();
    expect(currentRoute()).toBe("/form");

    questions[1].answer(true);
    await settle();
    expect(history.entries).toEqual(["/a", "/form"]);
    expect(currentRoute()).toBe("/a");
  });

  it("handles a second Back while the first one is pending", async () => {
    const history = startAt(["/a", "/form"]);
    const questions = deferredGuard();

    history.move(-1);
    history.move(-1);
    expect(history.entries).toEqual(["/a", "/form"]);
    expect(history.current).toBe("/form");

    questions[0].answer(true);
    await settle();
    expect(currentRoute()).toBe("/form");

    questions[1].answer(true);
    await settle();
    expect(history.index).toBe(0);
    expect(currentRoute()).toBe("/a");
  });

  it("stays and logs when a guard throws", async () => {
    const history = startAt(["/a", "/form"]);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("broken guard");
    guard(() => {
      throw error;
    });

    history.move(-1);
    await settle();

    expect(consoleSpy).toHaveBeenCalledWith(expect.any(String), error);
    expect(history.current).toBe("/form");
    expect(currentRoute()).toBe("/form");
  });

  it("restores the URL left by queryString.update and silentNavigation", async () => {
    const history = startAt(["/a", "/form"]);
    guard(({ mode }) => mode !== NavigationMode.swinging);

    silentNavigation("/form/2");
    // `update` writes to window.history directly; mirror it in the stack
    queryString.update({ step: 3 });
    history.entries[history.index] = "/form/2?step=3";

    history.move(-1);
    await settle();

    expect(history.current).toBe("/form/2?step=3");
  });

  it("pushes the target when the history has no go()", async () => {
    const history = startAt(["/a", "/form"]);
    (history as any).go = undefined;
    const callback = vi.fn(() => true);
    guard(callback);

    history.move(-1);
    await settle();

    expect(callback).toHaveBeenCalledOnce();
    expect(history.entries).toEqual(["/a", "/form", "/a"]);
    expect(history.current).toBe("/a");
    expect(currentRoute()).toBe("/a");
  });

  it("leaves the history alone when there are no guards", () => {
    const history = startAt(["/a", "/form", "/c"], 1);
    const pushSpy = vi.spyOn(history, "pushState");
    const goSpy = vi.spyOn(history, "go");

    history.move(-1);

    expect(currentRoute()).toBe("/a");
    expect(history.entries).toEqual(["/a", "/form", "/c"]);
    expect(pushSpy).not.toHaveBeenCalled();
    expect(goSpy).not.toHaveBeenCalled();
  });
});

describe("onBeforeNavigate — middleware redirects", () => {
  it("does not ask again for a redirect of an allowed navigation", async () => {
    router.add("/form", () => <p>form</p>);
    router.add("/login", () => <p>login</p>);
    router.add("/admin", () => <p>admin</p>, [() => navigateTo("/login")]);
    startAt(["/form"]);
    const { container } = render(<RouterWrapper />);
    const callback = vi.fn(() => true);
    guard(callback);

    await act(async () => {
      router.goTo("/admin");
      await settle();
    });

    expect(callback).toHaveBeenCalledOnce();
    expect(container.textContent).toBe("login");
  });
});
