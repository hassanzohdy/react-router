/* eslint-disable @typescript-eslint/no-explicit-any */
import { act, cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RouterWrapper, {
  __resetRouterWrapperForTests,
} from "../components/RouterWrapper";
import { setRouterConfigurations } from "../config";
import { resetHistory, setHistory } from "../history";
import queryString from "../query-string";
import router from "../router";
import { refresh } from "../utilities";
import { HistoryStack, settle } from "./history-stack";

const onMount = vi.fn();

function ListPage() {
  useEffect(() => {
    onMount();
  }, []);

  return <p>page {queryString.get("page", 1)}</p>;
}

async function start(entries: string[]) {
  const history = new HistoryStack(entries);
  setHistory(history);
  router.parseLocation();

  const { container } = render(<RouterWrapper />);
  await act(settle);

  const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  onMount.mockClear();

  const move = (delta: number) =>
    act(async () => {
      history.move(delta);
      await settle();
    });

  return { container, scrollSpy, move };
}

beforeEach(() => {
  const r = router as any;
  r.routesList = [];
  r.appsList = [];
  r.currentApp = undefined;
  r.activeRoute = null;
  r.activeRouteKey = undefined;
  r.basePath = "/";
  __resetRouterWrapperForTests();
  router.add("/list", ListPage);
  router.add("/other", () => <p>other</p>);
  setRouterConfigurations({
    forceRefresh: true,
    refreshSamePathOnBackForward: true,
  });
});

afterEach(() => {
  cleanup();
  resetHistory();
  vi.restoreAllMocks();
});

describe("refreshSamePathOnBackForward", () => {
  it("by default refreshes the page and scrolls to top", async () => {
    const { container, scrollSpy, move } = await start([
      "/list?page=2",
      "/list?page=3",
    ]);

    await move(-1);

    expect(container.textContent).toBe("page 2");
    expect(onMount).toHaveBeenCalledOnce();
    expect(scrollSpy).toHaveBeenCalled();
  });

  it.each([
    ["query string", "/list?page=2", "/list?page=3", "page 2"],
    ["hash", "/list?page=3", "/list?page=3#end", "page 3"],
  ])(
    "when false, re-renders in place for a %s change",
    async (_name, previous, current, text) => {
      setRouterConfigurations({ refreshSamePathOnBackForward: false });
      const { container, scrollSpy, move } = await start([previous, current]);

      await move(-1);

      expect(container.textContent).toBe(text);
      expect(onMount).not.toHaveBeenCalled();
      expect(scrollSpy).not.toHaveBeenCalled();
    },
  );

  it("when false, keeps the page mounted after a refresh() too", async () => {
    setRouterConfigurations({ refreshSamePathOnBackForward: false });
    const { container, move } = await start(["/list?page=2", "/list?page=3"]);

    await act(async () => {
      refresh();
      await settle();
    });
    onMount.mockClear();
    await move(-1);

    expect(container.textContent).toBe("page 2");
    expect(onMount).not.toHaveBeenCalled();
  });

  it("when false, another path still navigates and scrolls", async () => {
    setRouterConfigurations({ refreshSamePathOnBackForward: false });
    const { container, scrollSpy, move } = await start(["/other", "/list"]);

    await move(-1);

    expect(container.textContent).toBe("other");
    expect(scrollSpy).toHaveBeenCalled();
  });
});
