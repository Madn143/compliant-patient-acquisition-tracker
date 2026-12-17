export function getApiBaseUrl(
  apiUrl = process.env.API_URL,
  nodeEnv = process.env.NODE_ENV,
): string {
  const configuredUrl = apiUrl?.trim();
  if (configuredUrl) return configuredUrl;
  if (nodeEnv === 'production') {
    throw new Error('API_URL must be set to the internal API URL in production.');
  }
  return 'http://localhost:4000';
}
