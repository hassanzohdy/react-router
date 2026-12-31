import concatRoute from "@mongez/concat-route";
import { shouldAppendLocaleCodeToUrl } from "./config";
import { triggerEvent } from "./events";
import { guardNavigation, withoutNavigationGuards } from "./guards";
import { NAVIGATING } from "./helpers";
import router from "./router";
import {
  type App,
  type ChangeLanguageReloadMode,
  ChangeLanguageReloadModeOptions,
  type NavigateOptions,
  NavigationMode,
  type ObjectType,
  type PublicApp,
} from "./types";

/**
 * Navigate to a given route
 * Pass `{ replace: true }` to replace the current history entry
 */
export function navigateTo(
  path: string,
  localeCode?: string,
  appName = router.getCurrentApp()?.name,
  options?: NavigateOptions,
) {
  if (!localeCode && router.hasLocaleCode) {
    localeCode = router.getCurrentLocaleCode();
  }

  const appPath = router.getApp(appName!)?.path as string;

  router.goTo(concatRoute(localeCode || "", appPath, path), undefined, options);

  return NAVIGATING;
}

/**
 * Navigate back to the previous route
 */
export function navigateBack() {
  return navigateTo(router.getPreviousRoute());
}

/**
 * Get previous route
 */
export function previousRoute() {
  return router.getPreviousRoute();
}

/**
 * Get the current route
 */
export function currentRoute() {
  return router.getCurrentRoute();
}

/**
 * Change the current locale code
 * The reload mode will work based on the type
 * if it is soft reload, then it will re-render the page.
 * if it is hard reload, then it will reload the page fully.
 */
export function changeLocaleCode(
  localeCode: string,
  reloadMode: ChangeLanguageReloadMode = router.getChangeLanguageReloadMode(),
) {
  // Nothing changes before the guards answer, the locale code included.
  guardNavigation(
    concatRoute(router.basePath, getLocalizedRoute(localeCode)) + getUrlSuffix(),
    NavigationMode.changeLocaleCode,
    () => switchLocaleCode(localeCode, reloadMode),
  );
}

/**
 * Current route under the given locale code, without the base path
 */
function getLocalizedRoute(localeCode: string) {
  return concatRoute(
    // / -> /en
    shouldAppendLocaleCodeToUrl() ? localeCode : "",
    router.getCurrentAppPath(), // /
    router.getCurrentRoute(), // /
  );
}

function getUrlSuffix() {
  return window.location.search + window.location.hash;
}

function switchLocaleCode(
  localeCode: string,
  reloadMode: ChangeLanguageReloadMode,
) {
  const currentLocaleCode = router.getCurrentLocaleCode();

  router.setCurrentLocaleCode(localeCode);

  const localizedRoute = getLocalizedRoute(localeCode);
  const suffix = getUrlSuffix();

  if (reloadMode === ChangeLanguageReloadModeOptions.hard) {
    window.location.href = concatRoute(router.basePath, localizedRoute) + suffix;
    return;
  }

  triggerEvent("localeCodeChanging", localeCode, currentLocaleCode);

  router.refreshActiveRouteKey();

  if (shouldAppendLocaleCodeToUrl()) {
    // the guards were asked by `changeLocaleCode`
    withoutNavigationGuards(() =>
      router.goTo(localizedRoute + suffix, NavigationMode.changeLocaleCode),
    );
  } else {
    refresh();
  }

  triggerEvent("localeChanged", localeCode, currentLocaleCode);
}

/**
 * Refresh current page
 */
export function refresh() {
  const forceRefreshEnabled = router.isForceRefreshEnabled();

  // force enabling it temporarily
  router.forceRefresh(true);

  router.refreshActiveRouteKey();
  router.refresh(NavigationMode.refresh);
  // restore the force refresh value
  router.forceRefresh(forceRefreshEnabled);
}

/**
 * Update the route without  reloading the page
 */
export function silentNavigation(
  path: string,
  querySting?: string | ObjectType,
) {
  router.silentNavigation(path, querySting);
}

/**
 * Get hash value from the url
 */
export function getHash() {
  return window.location.hash.replace("#", "");
}

/**
 * Set apps list
 */
export function setApps(apps: PublicApp[]) {
  router.setAppsList(apps as App[]);
}

/**
 * Get current app object
 */
export function currentApp() {
  return router.getCurrentApp();
}
