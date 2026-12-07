import { ApiClient, type AccessTokenProvider } from "./api-client";

declare global {
  interface Window {
    ERP_AGENT_CONFIG?: { apiBaseUrl?: string };
    ERP_AGENT_ACCESS_TOKEN_PROVIDER?: AccessTokenProvider;
  }
}
export function createApiClient(): ApiClient {
  const baseUrl = window.ERP_AGENT_CONFIG?.apiBaseUrl ?? "";
  const provider = window.ERP_AGENT_ACCESS_TOKEN_PROVIDER;
  if (!baseUrl) throw new Error("Configure window.ERP_AGENT_CONFIG.apiBaseUrl before loading the ERP Agent UI.");
  if (!provider || typeof provider.getAccessToken !== "function") {
    throw new Error("Configure window.ERP_AGENT_ACCESS_TOKEN_PROVIDER with the deployment's authenticated token provider.");
  }
  return new ApiClient(baseUrl, provider);
}
