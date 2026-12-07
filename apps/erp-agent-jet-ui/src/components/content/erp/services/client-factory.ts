import { ApiClient, type AccessTokenProvider } from "./api-client";

declare global {
  interface Window {
    ERP_AGENT_CONFIG?: { apiBaseUrl?: string; authMode?: "required" | "none" };
    ERP_AGENT_ACCESS_TOKEN_PROVIDER?: AccessTokenProvider;
  }
}
export function createApiClient(): ApiClient {
  const baseUrl = window.ERP_AGENT_CONFIG?.apiBaseUrl ?? "";
  const provider = window.ERP_AGENT_ACCESS_TOKEN_PROVIDER;
  const authMode = window.ERP_AGENT_CONFIG?.authMode ?? "required";
  if (!baseUrl) throw new Error("Configure window.ERP_AGENT_CONFIG.apiBaseUrl before loading the ERP Agent UI.");
  let parsedUrl: URL;
  try { parsedUrl = new URL(baseUrl); } catch { throw new Error("ERP Agent API base URL must be an absolute HTTP(S) URL."); }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") throw new Error("ERP Agent API base URL must use HTTP or HTTPS.");
  if (parsedUrl.username || parsedUrl.password) throw new Error("Do not embed credentials in the ERP Agent API URL.");
  const loopbackHost = parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1" || parsedUrl.hostname === "::1";
  if (authMode === "none" && !loopbackHost) {
    throw new Error("authMode none is restricted to a loopback API URL.");
  }
  if (authMode !== "none" && (!provider || typeof provider.getAccessToken !== "function")) {
    throw new Error("Configure window.ERP_AGENT_ACCESS_TOKEN_PROVIDER with the deployment's authenticated token provider.");
  }
  if (authMode === "none" && provider) throw new Error("Remove the token provider when authMode is none.");
  return new ApiClient(baseUrl, authMode === "none" ? null : provider!);
}
