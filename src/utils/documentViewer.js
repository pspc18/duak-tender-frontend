import { API_URL, getAccessToken } from "../api/client";

/**
 * Normalizes document path and fetches binary blob with correct MIME type
 * for reliable in-browser preview and download.
 */
export async function fetchDocumentBlob(document) {
  if (!document) throw new Error("Document object is required");

  const rawPath = document.url || document.fileUrl || document.downloadUrl || document.file_path || "";
  if (!rawPath) throw new Error("Document file path is unavailable");

  const backendBase = (API_URL || '').replace(/\/api\/?$/, '');
  let fullUrl;
  if (rawPath.startsWith('http://') || rawPath.startsWith('https://') || rawPath.startsWith('blob:') || rawPath.startsWith('data:')) {
    fullUrl = rawPath;
  } else if (rawPath.startsWith('/uploads/') || rawPath.startsWith('uploads/')) {
    const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    fullUrl = backendBase ? `${backendBase}${cleanPath}` : cleanPath;
  } else {
    const normalizedPath = rawPath.startsWith("/api") ? rawPath.slice(4) : rawPath;
    fullUrl = `${API_URL}${normalizedPath.startsWith("/") ? normalizedPath : "/" + normalizedPath}`;
  }

  const token = getAccessToken();
  const response = await fetch(fullUrl, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || "File unavailable or not found on server");
  }

  const fileName = document.originalName || document.original_name || document.name || "document";
  const headerContentType = response.headers.get("content-type") || "";
  let mimeType = document.mimeType || document.mime_type || headerContentType || "";

  const isPdf =
    mimeType.toLowerCase().includes("pdf") ||
    /\.pdf$/i.test(fileName);

  const isImage =
    mimeType.toLowerCase().startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|gif|svg|bmp|ico)$/i.test(fileName);

  // Ensure explicit mimeType for reliable blob rendering in iframes & images
  if (isPdf && (!mimeType || mimeType === "application/octet-stream")) {
    mimeType = "application/pdf";
  } else if (isImage && (!mimeType || mimeType === "application/octet-stream")) {
    const ext = fileName.split(".").pop()?.toLowerCase();
    mimeType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "svg" ? "image/svg+xml" : "image/jpeg";
  }

  const rawBlob = await response.blob();
  const typedBlob = mimeType ? new Blob([rawBlob], { type: mimeType }) : rawBlob;
  const url = URL.createObjectURL(typedBlob);

  return {
    url,
    name: fileName,
    mimeType,
    isPdf,
    isImage,
    sizeBytes: document.sizeBytes || document.size_bytes || typedBlob.size || 0,
  };
}

/**
 * Triggers standard browser download for a blob or URL
 */
export function downloadBlob(url, fileName) {
  const link = window.document.createElement("a");
  link.href = url;
  link.download = fileName || "document";
  window.document.body.appendChild(link);
  link.click();
  window.document.body.removeChild(link);
}
