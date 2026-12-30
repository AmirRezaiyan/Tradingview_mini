export function shouldRetryLatestPrice(error) {
  const status = error?.response?.status;
  const providerCode = error?.response?.data?.code;

  if (providerCode === "provider_not_configured") return false;
  return !status || status === 408 || status === 429 || status >= 500;
}

export function getLatestPriceRetryDelay(error) {
  return error?.response?.status === 429 ? 30000 : 10000;
}
