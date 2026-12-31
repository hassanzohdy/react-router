export { default as Link } from "./components/Link";
export * from "./config";
export { default as routerEvents } from "./events";
export { onBeforeNavigate } from "./guards";
export { default as queryString, setQueryStringOptions } from "./query-string";
export * from "./types";
export { NAVIGATING } from "./helpers";
export * from "./utilities";
export { Router };
import router, { Router } from "./router";

export default router;
