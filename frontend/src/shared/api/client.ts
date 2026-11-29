
export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiGet<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: "GET",
    signal,
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `HTTP error: ${response.status}`,
    );
  }

  return (await response.json()) as T;
}


export async function apiPut<T>(
  path: string,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `HTTP error: ${response.status}`,
    );
  }

  return (await response.json()) as T;
}

export async function apiDelete(
  path: string,
): Promise<void> {
  const response = await fetch(`/api${path}`, {
    method: "DELETE",
    credentials: "same-origin",
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `HTTP error: ${response.status}`,
    );
  }
}

export async function apiPost<TResponse>(
  path: string,
  body?: unknown,
): Promise<TResponse> {
  const response = await fetch(`/api${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `HTTP error: ${response.status}`,
    );
  }

  return (await response.json()) as TResponse;
}
