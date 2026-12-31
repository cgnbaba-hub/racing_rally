// Der Offline-Build legt alle Dateien aus public/ als data:-URL in window.OFFLINE_ASSETS ab.
export function assetUrl(path) {
  const offline = globalThis.OFFLINE_ASSETS;
  // Relative to the page, so the game also runs from a subfolder or as an artifact.
  if (!offline) return `.${path}`;
  if (!offline[path]) throw Error('Datei fehlt im Offline-Build: ' + path);
  return offline[path];
}
