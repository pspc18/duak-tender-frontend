import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api/client";
import { fetchDocumentBlob, downloadBlob } from "../utils/documentViewer";
import Modal from "./Modal";
import DocumentPreviewModal from "./DocumentPreviewModal";

const formatSize = (bytes) =>
  bytes ? `${(Number(bytes) / 1048576).toFixed(2)} MB` : "Size unavailable";
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "";

export default function ApplicationDocumentStageForm({ leadId, readOnly = false }) {
  const [categories, setCategories] = useState([]);
  const [references, setReferences] = useState([]);
  const [files, setFiles] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/application-documents`);
      setCategories(data.categories || []);
      setReferences(data.references || []);
      setFiles({});
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [leadId]);

  useEffect(() => () => {
    if (previewDoc?.url?.startsWith("blob:")) URL.revokeObjectURL(previewDoc.url);
  }, [previewDoc]);

  const fileAction = async (document, download = false) => {
    try {
      setError("");
      const docData = await fetchDocumentBlob(document);
      if (download) {
        downloadBlob(docData.url, docData.name);
        setTimeout(() => URL.revokeObjectURL(docData.url), 60000);
      } else {
        setPreviewDoc(docData);
      }
    } catch (e) {
      setError(e.message || "Failed to process document file");
    }
  };

  const save = async () => {
    if (readOnly) return;
    const selected = categories.filter((item) => files[item.key]);
    if (!selected.length) {
      setError("Select at least one document to upload");
      return;
    }
    setBusy("upload");
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      body.append(
        "categories",
        JSON.stringify(selected.map((item) => item.key)),
      );
      selected.forEach((item) => body.append("documents", files[item.key]));
      const result = await api(`/leads/${leadId}/application-documents`, {
        method: "PUT",
        body,
      });
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const generate = async (item) => {
    if (readOnly) return;
    setBusy(`generate-${item.key}`);
    setError("");
    setMessage("");
    try {
      const result = await api(
        `/leads/${leadId}/application-documents/${item.key}/generate`,
        { method: "POST" },
      );
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (readOnly) return;
    setBusy("delete");
    try {
      await api(`/leads/${leadId}/documents/${deleting.document.id}`, {
        method: "DELETE",
      });
      setDeleting(null);
      setMessage("Document deleted successfully");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const actions = (document, canDelete = false, item = null) => (
    <div className="application-document-actions">
      {document?.available && (
        <>
            <button
              type="button"
              className="action-btn view-btn"
              title="Preview Document"
              onClick={() => fileAction(document)}
            >
              <Eye size={13} />
            </button>
            <button
              type="button"
              className="action-btn download-btn"
              title="Download Document"
              onClick={() => fileAction(document, true)}
            >
              <Download size={13} />
            </button>
        </>
      )}
      {!readOnly && document && canDelete && (
          <button
            type="button"
            className="action-btn danger delete-btn"
            title="Delete Document"
            onClick={() => setDeleting(item)}
          >
            <Trash2 size={13} />
          </button>
      )}
    </div>
  );

  if (loading && !categories.length)
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" /> Loading bank documents…
      </div>
    );

  return (
    <section className="application-document-form">
      <header>
        <FileCheck2 />
        <div>
          <h3>Application Documents</h3>
          <p>Upload or generate bank and DISCOM application files</p>
        </div>
      </header>

      <div className="application-document-list">
        {categories.map((item) => {
          const selected = files[item.key];
          const document = item.document;
          return (
            <article
              className={selected || document ? "has-file" : ""}
              key={item.key}
            >
              <div className="application-document-name">
                <FileText />
                <div>
                  <strong>{item.label}</strong>
                  <small>Optional document</small>
                </div>
              </div>
              {!readOnly && (
                <div className="application-document-controls">
                <label className="application-document-picker">
                  <Upload />
                  <span>
                    {selected ? "Change" : document ? "Replace" : "Browse"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) =>
                      setFiles((current) => ({
                        ...current,
                        [item.key]: e.target.files[0],
                      }))
                    }
                  />
                </label>
                {item.canGenerate && (
                  <button
                    className="application-generate-button"
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      generate(item);
                    }}
                    title={document ? "Regenerate" : "Generate"}
                  >
                    {busy === `generate-${item.key}` ? (
                      <LoaderCircle className="spin" />
                    ) : document ? (
                      <RefreshCw />
                    ) : (
                      <Sparkles />
                    )}
                    <span>{document ? "Regenerate" : "Generate"}</span>
                  </button>
                )}
              </div>
              )}
              <div className="application-file-info">
                {selected ? (
                  <>
                    <b>{selected.name}</b>
                    <small>{formatSize(selected.size)} · Ready to upload</small>
                  </>
                ) : document ? (
                  <>
                    <b>{document.originalName}</b>
                    <small>
                      {formatSize(document.sizeBytes)} ·{" "}
                      {formatDate(document.uploadedAt)}
                    </small>
                  </>
                ) : (
                  <span>No file uploaded</span>
                )}
              </div>
              <span className={`application-file-state ${selected ? "ready" : document?.available ? "available" : document ? "missing" : "empty"}`}>
                {selected ? "Ready to upload" : document?.available ? "Available" : document ? "Re-upload required" : "Not uploaded"}
              </span>
              {actions(document, true, item)}
            </article>
          );
        })}
      </div>

      {references.length > 0 && (
        <div className="application-reference-section">
          <header>
            <Eye />
            <div>
              <strong>Reference Documents</strong>
              <small>Read-only files from Document and Qualified stages</small>
            </div>
          </header>
          <div>
            {references.map((document) => {
              const label =
                document.categoryLabel ||
                (document.categoryKey
                  ? String(document.categoryKey)
                      .replace(/_/g, " ")
                      .replace(/\b\w/g, (c) => c.toUpperCase())
                  : "Reference Document");
              return (
                <article key={document.id}>
                  <FileText />
                  <div>
                    <b style={{ fontSize: "12px", color: "#0f172a" }}>{label}</b>
                    <small>
                      {document.originalName ? `${document.originalName} · ` : ""}
                      {document.sourceStage === "document"
                        ? "Personal document"
                        : "Subsidy document"}{" "}
                      · {formatDate(document.uploadedAt)}
                    </small>
                  </div>
                  <span className={`application-file-state ${document.available ? "available" : "missing"}`}>
                    {document.available ? "Available" : "Re-upload required"}
                  </span>
                  {actions(document)}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}
      {!readOnly && (
        <footer>
        <small>PDF, JPG, PNG, DOC or DOCX · maximum 10 MB per file</small>
        <button
          type="button"
          className="primary-button"
          disabled={Boolean(busy)}
          onClick={save}
        >
          {busy === "upload" ? <LoaderCircle className="spin" /> : <Upload />}
          {busy === "upload" ? "Uploading…" : "Upload Selected"}
        </button>
      </footer>
      )}

      {deleting && (
        <Modal
          title="Delete application document?"
          subtitle="The document will be removed from this lead."
          onClose={() => !busy && setDeleting(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon">
              <AlertTriangle />
            </div>
            <div>
              <strong>{deleting.label}</strong>
              <p>{deleting.document.originalName}</p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={Boolean(busy)}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="danger-button"
              disabled={Boolean(busy)}
              onClick={remove}
            >
              {busy === "delete" ? <LoaderCircle className="spin" /> : <Trash2 />}
              {busy === "delete" ? "Deleting…" : "Delete document"}
            </button>
          </footer>
        </Modal>
      )}

      {previewDoc && (
        <DocumentPreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </section>
  );
}
