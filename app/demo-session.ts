// This remembers the preview screen only; it is not authentication.
const SESSION_KEY = "pcc-demo-session";
const storageScopes = ["sessionStorage", "localStorage"] as const;

export function readDemoSession() {
  for (const scope of storageScopes) {
    try {
      if (window[scope].getItem(SESSION_KEY) === "1") return true;
    } catch { /* Storage can be disabled by browser privacy settings. */ }
  }
  return false;
}

export function saveDemoSession(keepSignedIn: boolean) {
  for (const scope of storageScopes) {
    try {
      if (scope === "sessionStorage" || keepSignedIn) {
        window[scope].setItem(SESSION_KEY, "1");
      } else {
        window[scope].removeItem(SESSION_KEY);
      }
    } catch { /* The current page still works when storage is unavailable. */ }
  }
}

export function clearDemoSession() {
  for (const scope of storageScopes) {
    try {
      window[scope].removeItem(SESSION_KEY);
    } catch { /* Signing out must work even when storage is unavailable. */ }
  }
}
