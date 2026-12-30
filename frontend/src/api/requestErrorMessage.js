export function requestErrorMessage(error, fallback = "Something went wrong.") {
  const message = error?.response?.data?.error
    || error?.response?.data?.detail
    || error?.message;

  return typeof message === "string" && message.trim()
    ? message.trim()
    : fallback;
}
