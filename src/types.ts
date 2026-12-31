import type { AnchorHTMLAttributes, ComponentType, FC, ReactNode } from "react";

/**
 * Object Type
 */
export type ObjectType = Record<string, any>;

/**
 * React Component Type
 */
export type Component = FC<any> | ComponentType<any>;

/**
 * Url Matcher handler
 */
export type UrlMatcher = (pattern: string) => {
  regexp: RegExp;
  keys: { name: string }[];
};

/**
 * Not found configurations
 */
export type NotFoundConfigurations = {
  /**
   * Mode Type
   * If set to `render`, then the 404 component will be rendered.
   * Which requires you to define the 404 component.
   *
   * If set to `redirect`, then the user will be redirected to the defined path.
   * Which requires you to define the redirect path (/404 by default).
   */
  mode?: "render" | "redirect";
  /**
   * 404 Component
   *
   * @default Internal404
   */
  component?: Component;
  /**
   * 404 Redirect Path
   *
   * @default /404
   */
  path?: string;
};

/**
 * Change languages Mode options
 */
export const ChangeLanguageReloadModeOptions = {
  hard: "hard",
  soft: "soft",
} as const;

/**
 * Change languages Mode
 */
export type ChangeLanguageReloadMode = "soft" | "hard";

/**
 * Chunk error handler strategy
 */
export type ChunkErrorStrategy = "reload" | "notify" | "custom";

/**
 * Chunk error handler configuration
 */
export type ChunkErrorHandler = {
  /**
   * Strategy to handle chunk load errors
   * - 'reload': Automatically reload the page (recommended)
   * - 'notify': Emit event and let developer handle it
   * - 'custom': Use custom handler function
   *
   * @default 'reload'
   */
  strategy?: ChunkErrorStrategy;

  /**
   * Maximum number of automatic reloads before giving up
   * This prevents infinite reload loops
   *
   * @default 1
   */
  maxReloadAttempts?: number;

  /**
   * Custom error handler function
   * Return true to trigger reload, false to handle manually
   *
   * @param error - The error that occurred
   * @param path - The path that failed to load
   * @param attempt - Current reload attempt number
   * @returns boolean or Promise<boolean> - Whether to reload the page
   */
  onChunkLoadError?: (
    error: Error,
    path: string,
    attempt: number,
  ) => boolean | Promise<boolean>;

  /**
   * Custom notification component for 'notify' strategy
   */
  notificationComponent?: Component;
};

/**
 * Lazy loading options
 */
export type LazyLoadingOptions = {
  /**
   * Loaders Options
   */
  loaders: Loaders;
  /**
   * Preload Component which will be displayed while the app/module is being loading
   */
  loadingComponent?: Component;
  /**
   * Whether to render only the loader or render the loader over the current page
   *
   * If set to `true` then the loader will be rendered over the current page
   * By rendering the loader before the page component, no styling will
   * be applied to the page, you can use this to show a loading screen in your loader
   */
  renderOverPage?: boolean;
  /**
   * Chunk error handler configuration
   * Handles errors when lazy-loaded chunks fail to load (e.g., after deployment)
   */
  chunkErrorHandler?: ChunkErrorHandler;
};

/**
 * Localization Options
 */
export type LocalizationOptions = {
  /**
   * Change Language reload mode
   * Used when calling `changeLocaleCode` function
   *
   *  If st to `soft` then it will update the url with the new locale code
   * and re-render the current page.
   *
   * If set to `hard` then it will reload the page with the new locale code.
   * @default soft
   */
  changeLanguageReloadMode?: ChangeLanguageReloadMode;
  /**
   * Default locale code
   *
   * @default en
   */
  defaultLocaleCode?: string;
  /**
   * Project localeCodes
   *
   * @default ["en"]
   */
  localeCodes?: string[];
};

/**
 * Query String Options
 */
export type QueryStringOptions = {
  /**
   * Query String Object to String parser
   */
  objectParser?: (queryString: string) => ObjectType;
  /**
   * Query String Object to String parser
   */
  stringParser?: (queryObject: ObjectType) => string;
};

/**
 * Grouped routes options
 */
export type GroupedRoutesOptions = {
  /**
   * Grouped routes
   */
  routes: Route[];
  /**
   * Prefix path for all routes
   */
  path?: string;
  /**
   * Middleware
   */
  middleware?: Middleware;
  /**
   * Layout
   */
  layout?: Component;
};

/**
 * Link component options
 */
export type LinkOptions = {
  /**
   * Component to be used as a link
   *
   * @default 'a'
   */
  component?: Component | string;
};

/**
 * Router Configurations
 */
export type RouterConfigurations = {
  /**
   * Project Base Path
   * Its recommended to set it with production check like this:
   * process.env.NODE_ENV === "production" ? "/project-name" : "/"
   *
   * @default "/"
   */
  basePath?: string;
  /**
   * Enable force refresh,
   * If set to true, when the user navigates to the same page,
   * it will re-render the page again.
   *
   * @default true
   */
  forceRefresh?: boolean;
  /**
   * Auto redirect to locale code if no locale code is found in the url
   *
   * @default true
   */
  autoRedirectToLocaleCode?: boolean;
  /**
   * Whether to append the locale code to the url
   *
   * @default true
   */
  appendLocaleCodeToUrl?: boolean;
  /**
   * Scroll to top when navigating to a new page
   *
   * @default smooth
   */
  scrollToTop?: false | "smooth" | "default";
  /**
   * Whether to enable strict mode
   *
   * @default false
   */
  strictMode?: boolean;
  /**
   * Localization settings
   */
  localization?: LocalizationOptions;
  /**
   * Url Matcher
   * This can be used to allow more dynamic url matching.
   */
  urlMatcher?: UrlMatcher;
  /**
   * Query string options
   */
  queryString?: QueryStringOptions;
  /**
   * Root component that will be used to wrap all the pages
   * This component will be rendered only once.
   */
  rootComponent?: Component;
  /**
   * Suspense fallback
   *
   * @default <></>
   */
  suspenseFallback?: ReactNode;
  /**
   * App And Module Loading Options
   */
  lazyLoading?: LazyLoadingOptions;
  /**
   * Not Found Page Settings
   */
  notFound?: NotFoundConfigurations;
  /**
   * Link component options
   */
  link?: LinkOptions;
  /**
   * Whether Back/Forward between two URLs with the same path (only the query
   * string or the hash differs) refreshes the page like any other navigation:
   * scroll to top and, with `forceRefresh`, a remount.
   *
   * Set it to `false` to re-render the page in place: its component keeps its
   * state, and the router does not scroll.
   *
   * @default true
   */
  refreshSamePathOnBackForward?: boolean;
  /**
   * Prefetch the module when user hover the link
   * This is the global configuration for the prefetch
   *
   * @default true
   */
  prefetch?: boolean;
};

/**
 * Module structure
 */
export type Module = {
  /**
   * Module name
   */
  name: string;
  /**
   * Module entry paths
   */
  entry: string[];
};

/**
 * App structure
 */
export type App = {
  /**
   * App name
   */
  name: string;
  /**
   * App Path
   */
  path: string;
  /**
   * App modules list
   */
  modules: Module[];
  /**
   * Is Loaded App
   */
  isLoaded: boolean;
};

export type PublicApp = Omit<App, "isLoaded">;

/**
 * Router Loaders
 */
export type Loaders = {
  /**
   * App loader
   * It receives the app name, and return a promise that
   * should use dynamic import to load the app provider
   */
  app: (app: string) => Promise<any>;
  /**
   * Module loader
   * It receives the app name and the module name, and return a promise that
   * should use dynamic import to load the module provider
   */
  module: (appName: string, moduleName: string) => Promise<any>;
};

export type MiddlewareProps = {
  route: RouteOptions;
  params: ObjectType;
  localeCode: string;
};

/**
 * Route middleware type
 */
export type Middleware = (
  | FC<MiddlewareProps>
  | ((options: MiddlewareProps) => ReactNode)
)[];

/**
 * Route structure
 */
export type RouteOptions = {
  /**
   * Route path
   */
  path: string;
  /**
   * Route component
   */
  component: ComponentType<any>;
  /**
   * Route middleware
   */
  middleware?: Middleware;
  /**
   * Route Base Layout
   */
  layout?: ComponentType<any>;
  /**
   * Route path Unique key
   * Used for force refreshing the route
   */
  key?: string;
};

/**
 * Public route options that will be used by developers
 */
export type Route = Required<Pick<RouteOptions, "component" | "path">> &
  Pick<RouteOptions, "layout" | "middleware">;

/**
 * Navigation modes
 */
export const NavigationMode = {
  /**
   * Triggered when route is changed normally
   */
  navigation: "navigation",
  /**
   * Triggered when calling the `changeLocaleCode`
   */
  changeLocaleCode: "changeLocaleCode",
  /**
   * Triggered when route is changed by history.back() or history.forward()
   */
  swinging: "swinging",
  /**
   * Triggered when the user navigates to the same route or when calling `refresh` function
   */
  refresh: "refresh",
} as const;

/**
 * Navigation mode type
 */
export type NavigationMode =
  (typeof NavigationMode)[keyof typeof NavigationMode];

/**
 * Options of `router.goTo` and `navigateTo`
 */
export type NavigateOptions = {
  /**
   * Replace the current history entry instead of adding a new one
   *
   * @default false
   */
  replace?: boolean;
};

/**
 * What a navigation guard receives.
 * Both URLs are what the address bar shows: base path, locale code, query
 * string and hash included, origin excluded.
 */
export type NavigationGuardInput = {
  /**
   * The URL about to be opened
   */
  to: string;
  /**
   * The URL being left
   */
  from: string;
  /**
   * How the navigation started. Back/Forward is `swinging`
   */
  mode: NavigationMode;
};

/**
 * Navigation guard, see `onBeforeNavigate`.
 * `false`, or a promise of `false`, cancels the navigation.
 */
export type NavigationGuard = (
  navigation: NavigationGuardInput,
) => boolean | void | Promise<boolean | void>;

export type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  /**
   * Link Path
   */
  to?: string;
  /**
   * Set link component type
   */
  component?: ComponentType<any> | string;
  /**
   * If set to true, it will change the current route without navigating to the url and without refreshing the page
   *
   * @default false
   */
  silent?: boolean;
  /**
   * Replace the current history entry instead of adding a new one
   *
   * @default false
   */
  replace?: boolean;
  /**
   * Alias to `to` prop
   */
  href?: string;
  /**
   * Set the link as a mail link
   */
  email?: string;
  /**
   * Set the link as a telephone link
   */
  tel?: string;
  /**
   * The locale code for the link
   * Please note that this props must be used only with relative paths only
   */
  localeCode?: string;
  /**
   * Base app name to navigate to
   *
   * @default current app bath
   */
  app?: string;
  /**
   * Determine whether the link should be opened in a new tab
   *
   * @default: false
   */
  newTab?: boolean;
  /**
   * Prefetch the module when user hover the link
   *
   * @default true
   */
  prefetch?: boolean;
};

/**
 * Lazy Loading props
 */
export type LazyLoadingProps = {
  /**
   * Whether the app or module is being loaded
   */
  loading: boolean;
};
