export class AdminApiError extends Error {
  constructor(code, message, { status = 500, details = null } = {}) {
    super(message || 'Đã xảy ra lỗi không xác định.');
    this.name = 'AdminApiError';
    this.code = code || 'UNKNOWN';
    this.status = status;
    this.details = details;
  }
}

export async function adminFetch(path, options = {}) {
  const { headers = {}, body, ...rest } = options;
  const finalHeaders = new Headers(headers);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }

  let response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      headers: finalHeaders,
      body:
        body !== undefined && !isFormData && typeof body !== 'string'
          ? JSON.stringify(body)
          : body,
      ...rest,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new AdminApiError('NETWORK_ERROR', 'Không thể kết nối tới máy chủ.', { status: 0 });
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || payload.ok === false) {
    const code = payload?.error?.code || (response.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL');
    const message = payload?.error?.message || `Yêu cầu thất bại (${response.status}).`;
    const details = payload?.error?.details || null;
    throw new AdminApiError(code, message, { status: response.status, details });
  }

  return {
    data: payload.data,
    meta: payload.meta || {},
  };
}
