/**
 * Google sign-in via Google Identity Services (the official browser library).
 * We use the token flow so we can show our own button with Google's official logo,
 * matching the rest of the form. The backend verifies the token with Google.
 */

import { api } from "./api";

let scriptPromise = null;
let providersPromise = null;

function loadScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("Couldn't load Google sign-in. Check your connection or ad blocker."));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/** The Google client ID comes from the backend, so it's configured in one place. */
export function getGoogleClientId() {
  if (!providersPromise) {
    providersPromise = api("/api/auth/providers", { timeout: 8000 })
      .then((p) => p.google_client_id || null)
      .catch(() => {
        providersPromise = null;
        return null;
      });
  }
  return providersPromise;
}

/** Opens Google's account picker and resolves with an access token. */
export async function requestGoogleAccessToken() {
  const clientId = await getGoogleClientId();
  if (!clientId) {
    throw new Error("Google sign-in isn't set up on this server yet. Use email and password for now.");
  }
  await loadScript();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid email profile",
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error("Google sign-in was cancelled or failed. Try again."));
        } else {
          resolve(resp.access_token);
        }
      },
      error_callback: (err) => {
        reject(
          new Error(
            err?.type === "popup_closed"
              ? "Google sign-in was closed before finishing."
              : "Google sign-in couldn't open. Allow pop-ups for this site and try again."
          )
        );
      },
    });
    client.requestAccessToken({ prompt: "select_account" });
  });
}
