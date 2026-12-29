export const GOOGLE_WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '1029407968924-mootqscvns5ob7tbq3cqi623j1401nrk.apps.googleusercontent.com';

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleGisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: GisTokenResponse) => void;
          error_callback?: (err: { type?: string }) => void;
        }) => GisTokenClient;
      };
    };
  };
}

function loadGisScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as GoogleGisWindow;
    if (win.google?.accounts?.oauth2) {
      resolve(true);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        if ((window as GoogleGisWindow).google?.accounts?.oauth2) {
          window.clearInterval(timer);
          resolve(true);
        } else if (attempts > 30) {
          window.clearInterval(timer);
          resolve(false);
        }
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () =>
      resolve(Boolean((window as GoogleGisWindow).google?.accounts?.oauth2));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

/**
 * Opens accounts.google.com directly (bypassing firebaseapp.com/__/auth/handler?apiKey=...)
 * and returns a verified Google OAuth2 access token to sign into Firebase Auth via signInWithCredential.
 */
export async function requestDirectGoogleAccessToken(params: {
  scopes: string[];
  prompt?: 'select_account' | 'consent' | '';
}): Promise<string> {
  const ready = await loadGisScript();
  const win = window as GoogleGisWindow;
  if (!ready || !win.google?.accounts?.oauth2) {
    throw new Error('GIS_UNAVAILABLE');
  }

  return new Promise<string>((resolve, reject) => {
    const client = win.google!.accounts!.oauth2!.initTokenClient({
      client_id: GOOGLE_WEB_CLIENT_ID,
      scope: params.scopes.join(' '),
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response.access_token) {
          reject(new Error('Sign-in was cancelled. Please try again.'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Sign-in was cancelled. Please try again.'));
        } else {
          reject(new Error('Connection error. Please try again.'));
        }
      },
    });

    client.requestAccessToken({ prompt: params.prompt ?? 'select_account' });
  });
}
