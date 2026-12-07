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
  if (authMode !== "none" && (!provider || typeof provider.getAccessToken !== "function")) {
    throw new Error("Configure window.ERP_AGENT_ACCESS_TOKEN_PROVIDER with the deployment's authenticated token provider.");
  }
  if (authMode === "none" && provider) throw new Error("Remove the token provider when authMode is none.");
  return new ApiClient(baseUrl, authMode === "none" ? null : provider!);
}
