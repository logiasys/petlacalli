export type JsonRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

export async function requestJson<T>(url: string, options: JsonRequestOptions = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const rawBody = await response.text();

  if (!rawBody) {
    return {} as T;
  }

  try {
    return JSON.parse(rawBody) as T;
  } catch (error) {
    const normalizedPreview = rawBody.replace(/\s+/g, ' ').slice(0, 180);
    const parsingReason = error instanceof Error ? error.message : 'unknown parse error';
    throw new Error(
      `HTTP ${response.status} ${response.statusText || ''} - invalid JSON response (${parsingReason}). Body: ${normalizedPreview}`
    );
  }
}

export async function requestText(url: string, options: RequestInit = {}): Promise<string> {
  const response = await fetch(url, options);
  return await response.text();
}
