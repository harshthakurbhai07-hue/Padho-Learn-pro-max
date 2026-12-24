export function extractApiError(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) {
      const code =
        typeof record.code === "string" && record.code.trim()
          ? ` (${record.code.trim()})`
          : "";
      return `${record.message.trim()}${code}`;
    }
    if (typeof record.error === "string" && record.error.trim()) {
      return record.error.trim();
    }
    if (record.error && typeof record.error === "object") {
      return extractApiError(record.error, fallback);
    }
    if (typeof record.code === "string" && record.code.trim()) {
      return `${fallback} (${record.code.trim()})`;
    }
  }
  return fallback;
}

export function isMissingBackendResponse(status: number, errorValue: unknown): boolean {
  if (status === 404 || status === 405) return true;
  if (errorValue && typeof errorValue === "object") {
    const code = String((errorValue as Record<string, unknown>).code || "").toUpperCase();
    if (
      code === "NOT_FOUND" ||
      code === "METHOD_NOT_ALLOWED" ||
      code === "FUNCTION_INVOCATION_FAILED" ||
      code === "NO_RESPONSE_FROM_FUNCTION"
    ) {
      return true;
    }
  }
  return false;
}
