export async function createNoteAndRefreshPage(apiClient, symbol, content, pageSize = 50) {
  const response = await apiClient.createNote(symbol, content);
  const note = response?.data;

  if (
    note?.id == null
    || typeof note.symbol !== "string"
    || typeof note.content !== "string"
  ) {
    throw new Error("The created note response was invalid.");
  }

  try {
    const listResponse = await apiClient.listNotes(symbol, pageSize);
    const data = listResponse?.data;
    const results = Array.isArray(data) ? data : data?.results;
    if (!Array.isArray(results) || results.some((item) => (
      !item || typeof item !== "object" || item.id == null
      || typeof item.symbol !== "string" || typeof item.content !== "string"
    ))) {
      throw new Error("The refreshed notes response was invalid.");
    }

    return {
      note,
      page: {
        results,
        nextUrl: !Array.isArray(data) && typeof data.next === "string" ? data.next : null,
      },
      refreshError: null,
    };
  } catch (refreshError) {
    return { note, page: null, refreshError };
  }
}
