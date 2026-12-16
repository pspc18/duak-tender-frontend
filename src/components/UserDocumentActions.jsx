import { useState } from "react";
import { Download, Eye, LoaderCircle } from "lucide-react";
import { apiBlob } from "../api/client";
import DocumentPreviewModal from "./DocumentPreviewModal";

export default function UserDocumentActions({ userId, document }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const filePath = `/users/${userId}/documents/${document.id}/download`;

  const preview = async () => {
    setBusy("preview");
    setError("");
    try {
      const blob = await apiBlob(`${filePath}?disposition=inline`);
      const fileName = document.original_name || document.name || "document";
      const isPdf = document.mime_type?.includes('pdf') || /\.pdf$/i.test(fileName);
      const isImage = document.mime_type?.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(fileName);
      const mimeType = document.mime_type || (isPdf ? 'application/pdf' : isImage ? 'image/jpeg' : blob.type);
      const typedBlob = mimeType ? new Blob([blob], { type: mimeType }) : blob;
      const url = URL.createObjectURL(typedBlob);

      setPreviewDoc({
        url,
        name: fileName,
        mimeType,
        isPdf,
        isImage,
        sizeBytes: document.size_bytes || typedBlob.size
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const download = async () => {
    setBusy("download");
    setError("");
    try {
      const blob = await apiBlob(filePath);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.original_name || "document";
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="user-document-actions">
        <button type="button" onClick={preview} disabled={Boolean(busy)} title="Preview document">
          {busy === "preview" ? <LoaderCircle className="spin" /> : <Eye />}<span>Preview</span>
        </button>
        <button type="button" onClick={download} disabled={Boolean(busy)} title="Download document">
          {busy === "download" ? <LoaderCircle className="spin" /> : <Download />}<span>Download</span>
        </button>
        {error && <small className="user-document-error">{error}</small>}
      </div>
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </>
  );
}
