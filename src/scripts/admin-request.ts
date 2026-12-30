// The token is only for people with a personal link, who have no session.
// Null if the session has expired: Access answers with a redirect to its login page
export async function adminRequest(url: string, method: string, body?: FormData, token?: string) {
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  const response = await fetch(url, { method, body, headers, redirect: "manual" });
  return response.type === "opaqueredirect" || response.status === 403 ? null : response;
}
