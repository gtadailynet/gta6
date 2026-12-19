// The GitHub repository, set at build time from GITHUB_REPOSITORY (see vite.config.ts).
// Credits link here, to the source and its license, rather than to the deployed files.
declare const __REPO_URL__: string;
export const REPO_URL = __REPO_URL__;
/** Public website URL used for links copied from the map UI. */
/** Use the local map origin in development/tests; public share links use the GTA Daily page. */
export function shareBase() {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  return local ? location.origin + location.pathname : "https://gtadaily.net/interactive-map/";
}
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
