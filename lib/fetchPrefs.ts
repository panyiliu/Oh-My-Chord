export type FetchPrefs = {
  apiToken: string;
};

const FETCH_API_TOKEN_KEY = "chordly:fetchApiToken";

export function readFetchApiToken(): string {
  if (typeof window === "undefined") return "";
  return (localStorage.getItem(FETCH_API_TOKEN_KEY) ?? "").trim();
}

export function writeFetchApiToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(FETCH_API_TOKEN_KEY, token.trim());
}

