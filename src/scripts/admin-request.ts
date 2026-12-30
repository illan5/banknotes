// Null if the session has expired: Access answers with a redirect to its login page
export async function adminRequest(url: string, method: string, body?: FormData) {
  const response = await fetch(url, { method, body, redirect: "manual" });
  return response.type === "opaqueredirect" || response.status === 403 ? null : response;
}
