export const MAX_CHECK_NAMES = 8;
export const MAX_ADD_NAMES = 8;
export const MAX_OCR_RAW_BYTES = 10 * 1024 * 1024;
const MAX_OCR_DIMENSION = 1920;
const MAX_OCR_PASSTHROUGH_BYTES = 2 * 1024 * 1024;
const MAX_OCR_UPLOAD_BYTES = 3.8 * 1024 * 1024;

export function parseNameList(input) {
  const seen = new Set();
  const names = [];
  for (const raw of String(input || '').split(/[\r\n,;\t\s]+/)) {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(trimmed);
    if (names.length >= MAX_CHECK_NAMES) break;
  }
  return names;
}

export async function searchItems(q, signal) {
  const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể tìm kiếm lúc này.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function checkNames(names, signal) {
  const response = await fetch('/api/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names }),
    signal,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể kiểm tra danh sách lúc này.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    counts: body.counts || { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 },
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function fetchRecentEntries({ type = 'all', limit = 6 } = {}, signal) {
  const response = await fetch(
    `/api/recent?type=${encodeURIComponent(type)}&limit=${encodeURIComponent(limit)}`,
    { signal },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể tải danh sách mới cập nhật.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    type: body.type || type,
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function submitListAddRequest({
  type,
  name = '',
  names = [],
  raid,
  reason,
  logsUrl = '',
  submittedBy = '',
  imageFile = null,
}) {
  const form = new FormData();
  form.append('type', type);
  if (Array.isArray(names) && names.length > 0) {
    form.append('name', names[0]);
    form.append('names', JSON.stringify(names));
  } else {
    form.append('name', name);
  }
  form.append('raid', raid);
  form.append('reason', reason);
  if (logsUrl) form.append('logsUrl', logsUrl);
  if (submittedBy) form.append('submittedBy', submittedBy);
  if (imageFile) form.append('image', imageFile);

  const response = await fetch('/api/list-add', {
    method: 'POST',
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Không thể gửi yêu cầu duyệt lúc này.');
  }
  return body;
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không thể đọc định dạng ảnh này.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export async function prepareOcrImage(file) {
  if (!file || typeof file !== 'object') {
    throw new Error('Vui lòng chọn hoặc dán một ảnh Lobby hợp lệ.');
  }
  const mime = String(file.type || '').toLowerCase();
  const isImageType = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name || '');
  if (!isImageType) {
    throw new Error('Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).');
  }
  if (file.size > MAX_OCR_RAW_BYTES) {
    throw new Error('Ảnh quá lớn (tối đa 10 MB).');
  }

  const img = await loadImageElement(file);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const isSupportedPassthrough = /^image\/(png|jpeg|jpg|webp|gif)$/i.test(mime);

  if (
    width <= MAX_OCR_DIMENSION &&
    height <= MAX_OCR_DIMENSION &&
    file.size <= MAX_OCR_PASSTHROUGH_BYTES &&
    isSupportedPassthrough
  ) {
    return file;
  }

  const scale = Math.min(1, MAX_OCR_DIMENSION / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (file.size <= 4 * 1024 * 1024 && isSupportedPassthrough) return file;
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh này.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let outputType = 'image/webp';
  let blob = await canvasToBlob(canvas, 'image/webp', 0.92);
  if (!blob || blob.type !== 'image/webp') {
    outputType = 'image/jpeg';
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  }
  if (blob && blob.size > MAX_OCR_UPLOAD_BYTES) {
    const smaller = await canvasToBlob(canvas, outputType, 0.84);
    if (smaller) blob = smaller;
  }
  if (!blob) {
    throw new Error('Không thể nén ảnh trước khi gửi.');
  }
  if (blob.size > 4 * 1024 * 1024) {
    throw new Error('Ảnh sau khi nén vẫn vượt quá giới hạn 4 MB.');
  }

  const ext = outputType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = String(file.name || 'lobby-screenshot').replace(/\.[^.]+$/, '');
  return new File([blob], `${baseName}.${ext}`, { type: outputType });
}

export async function extractNamesFromImage(file, signal) {
  const prepared = await prepareOcrImage(file);
  const form = new FormData();
  form.append('image', prepared);

  const response = await fetch('/api/ocr', {
    method: 'POST',
    body: form,
    signal,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Không thể đọc ảnh lúc này.');
  }
  return {
    names: Array.isArray(body.names) ? body.names : [],
    totalDetected: typeof body.totalDetected === 'number' ? body.totalDetected : 0,
    truncated: Boolean(body.truncated),
    cached: Boolean(body.cached),
    model: body.model || '',
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function fetchCommunityStats(signal) {
  const response = await fetch('/api/stats', { signal });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Không thể tải dữ liệu thống kê lúc này.');
  }
  return body;
}
