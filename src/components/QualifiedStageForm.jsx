import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  IndianRupee,
  Landmark,
  LoaderCircle,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api/client";
import { fetchDocumentBlob, downloadBlob } from "../utils/documentViewer";
import DocumentPreviewModal from "./DocumentPreviewModal";
import Modal from "./Modal";
import { validateField, validateAllFields, FieldError } from "../utils/fieldValidation";
const initial = {
  documentVerified: false,
  documentUpdatedPm: false,
  documentUpdatedCm: false,
  bankLoanProcessed: false,
  feasibilityApprovalDate: "",
  sanctionedLoad: "",
  subDivision: "",
  approvedCapacity: "",
  applicationNumber: "",
  discomUserId: "",
  janSamarthId: "",
  janSamarthBank: "",
  projectCost: "",
  pmSubsidyAmount: "",
  cmSubsidyAmount: "",
};
const fileConfig = [
  ["quotation", "Quotation", "quotation"],
  ["pm_subsidy_document", "PM Subsidy Document", "pmSubsidyDocument"],
  ["cm_subsidy_document", "CM Subsidy Document", "cmSubsidyDocument"],
];
const formatSize = (bytes) =>
  bytes ? `${(Number(bytes) / 1048576).toFixed(2)} MB` : "Size unavailable";
export default function QualifiedStageForm({ leadId, readOnly = false }) {
  const [form, setForm] = useState(initial),
    [fieldErrors, setFieldErrors] = useState({}),
    [documents, setDocuments] = useState({}),
    [files, setFiles] = useState({}),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [generating, setGenerating] = useState(false),
    [savedProjectCost, setSavedProjectCost] = useState(0),
    [savedApprovedCapacity, setSavedApprovedCapacity] = useState(0),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [deleting, setDeleting] = useState(null),
    [previewDoc, setPreviewDoc] = useState(null);

  const validateFieldLive = (key, val) => {
    const err = validateField(key, val);
    setFieldErrors((prev) => ({ ...prev, [key]: err }));
    return err;
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/qualified`);
      setForm({
        ...initial,
        ...data.profile,
        documentVerified: Boolean(data.profile.documentVerified),
        documentUpdatedPm: Boolean(data.profile.documentUpdatedPm),
        documentUpdatedCm: Boolean(data.profile.documentUpdatedCm),
        bankLoanProcessed: Boolean(data.profile.bankLoanProcessed),
        feasibilityApprovalDate:
          data.profile.feasibilityApprovalDate?.slice(0, 10) || "",
      });
      setDocuments(data.documents || {});
      setSavedProjectCost(Number(data.profile.projectCost || 0));
      setSavedApprovedCapacity(Number(data.profile.approvedCapacity || 0));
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
  const set = (key, value) => {
    if (readOnly) return;
    setForm((current) => ({ ...current, [key]: value }));
    if (fieldErrors[key]) validateFieldLive(key, value);
  };
  const save = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    const errors = validateAllFields(form, [
      'sanctionedLoad',
      'approvedCapacity',
      'projectCost',
      'pmSubsidyAmount',
      'cmSubsidyAmount',
      'feasibilityApprovalDate',
    ]);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the highlighted field errors before saving.');
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) =>
        body.append(
          key,
          typeof value === "boolean" ? (value ? "1" : "0") : (value ?? ""),
        ),
      );
      Object.entries(files).forEach(
        ([key, file]) => file && body.append(key, file),
      );
      const result = await api(`/leads/${leadId}/qualified`, {
        method: "PUT",
        body,
      });
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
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
  const remove = async () => {
    if (readOnly) return;
    setSaving(true);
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
      setSaving(false);
    }
  };
  const generateQuotation = async () => {
    if (!savedProjectCost) {
      setError("Please enter and save a valid Project Cost before generating the quotation.");
      return;
    }
    if (!savedApprovedCapacity) {
      setError("Please enter and save a valid Approved Capacity before generating the quotation.");
      return;
    }
    setGenerating(true);
    setError("");
    setMessage("");
    try {
      const result = await api(
        `/leads/${leadId}/qualified/generate-quotation`,
        { method: "POST" },
      );
      setMessage(result.message || "Official Solar Proposal & Quotation generated successfully");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  };
  const fileBox = ([key, label, field]) => {
    const document = documents[key],
      selected = files[field];
    return (
      <section className={`qualified-file ${key}`} key={key}>
        <header>
          <FileText />
          <strong>{label}</strong>
        </header>
        {!readOnly && (
          <label>
            <Upload />
            <span>
              {selected
                ? selected.name
                : document
                  ? "Replace document"
                  : "Choose file"}
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              onChange={(e) =>
                setFiles((current) => ({
                  ...current,
                  [field]: e.target.files[0],
                }))
              }
            />
          </label>
        )}
        {selected ? (
          <p>
            {selected.name}
            <small>{formatSize(selected.size)}</small>
          </p>
        ) : document ? (
          <p>
            {document.originalName}
            <small className={!document.available ? "file-unavailable" : ""}>
              {document.available
                ? formatSize(document.sizeBytes)
                : "Source file unavailable · re-upload required"}
            </small>
          </p>
        ) : (
          <p className="empty">No document uploaded</p>
        )}
        {document?.available && (
          <div>
            <button
              type="button"
              onClick={() => fileAction(document)}
              title="Preview"
            >
              <Eye />
            </button>
            <button
              type="button"
              onClick={() => fileAction(document, true)}
              title="Download"
            >
              <Download />
            </button>
            {!readOnly && (
              <button
                type="button"
                className="danger"
                onClick={() => setDeleting({ label, document })}
                title="Delete"
              >
                <Trash2 />
              </button>
            )}
          </div>
        )}
      </section>
    );
  };
  if (loading)
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading qualification details…
      </div>
    );
  const checks = [
    ["documentVerified", "Document Verified", "Verified"],
    ["documentUpdatedPm", "Document Updated on PM Portal", "Updated"],
    ["documentUpdatedCm", "Document Updated on CM Portal", "Updated"],
    ["bankLoanProcessed", "Bank Loan Processed", "Processed"],
  ];
  return (
    <form className="qualified-stage-form" onSubmit={save}>
      <header>
        <ShieldCheck />
        <div>
          <h3>Qualification & Verification</h3>
          <p>{readOnly ? "View qualification details (Read Only)" : "Verification, approval and subsidy details"}</p>
        </div>
      </header>
      <section className="qualified-checks">
        {checks.map(([key, label, done]) => (
          <button
            type="button"
            className={form[key] ? "checked" : ""}
            key={key}
            disabled={readOnly}
            onClick={() => set(key, !form[key])}
          >
            <CheckCircle2 />
            <span>
              <b>{label}</b>
              <small>{form[key] ? done : "Pending"}</small>
            </span>
          </button>
        ))}
      </section>
      <section className="qualified-fields">
        {[
          ["applicationNumber", "Application Number"],
          ["discomUserId", "DISCOM User ID"],
          ["subDivision", "Sub Division"],
          ["feasibilityApprovalDate", "Feasibility Approval Date", "date"],
          ["sanctionedLoad", "Sanctioned Load (kW)", "number"],
          ["approvedCapacity", "Approved Capacity (kWp)", "number"],
          ["janSamarthId", "Jan Samarth ID"],
          ["janSamarthBank", "Jan Samarth Bank"],
        ].map(([key, label, type]) => (
          <label key={key}>
            {label}
            <input
              type={type || "text"}
              step={type === "number" ? "0.001" : undefined}
              min={type === "number" ? "0" : undefined}
              className={fieldErrors[key] ? "has-field-error" : ""}
              value={form[key] ?? ""}
              disabled={readOnly}
              onChange={(e) => set(key, e.target.value)}
              onBlur={(e) => validateFieldLive(key, e.target.value)}
            />
            <FieldError error={fieldErrors[key]} />
          </label>
        ))}
      </section>
      <section className="qualified-money-grid">
        <article>
          <header>
            <Landmark />
            <b>Project Cost & Quotation</b>
          </header>
          <label>
            Project Cost
            <input
              type="number"
              min="0"
              step="0.01"
              className={fieldErrors.projectCost ? "has-field-error" : ""}
              value={form.projectCost ?? ""}
              disabled={readOnly}
              onChange={(e) => set("projectCost", e.target.value)}
              onBlur={(e) => validateFieldLive("projectCost", e.target.value)}
            />
            <FieldError error={fieldErrors.projectCost} />
          </label>
          {!readOnly && (
            <button
              type="button"
              className="qualified-generate"
              disabled={saving || generating || !savedProjectCost || !savedApprovedCapacity}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                generateQuotation();
              }}
            >
              {generating ? <LoaderCircle className="spin" /> : <FileText />}
              {generating ? "Generating…" : "Generate Quotation"}
            </button>
          )}
          {fileBox(fileConfig[0])}
        </article>
        {form.documentUpdatedPm && (
          <article>
            <header>
              <IndianRupee />
              <b>PM Subsidy</b>
            </header>
            <label>
              Subsidy Amount
              <input
                type="number"
                min="0"
                step="0.01"
                className={fieldErrors.pmSubsidyAmount ? "has-field-error" : ""}
                value={form.pmSubsidyAmount ?? ""}
                disabled={readOnly}
                onChange={(e) => set("pmSubsidyAmount", e.target.value)}
                onBlur={(e) => validateFieldLive("pmSubsidyAmount", e.target.value)}
              />
              <FieldError error={fieldErrors.pmSubsidyAmount} />
            </label>
            {fileBox(fileConfig[1])}
          </article>
        )}
        {form.documentUpdatedCm && (
          <article>
            <header>
              <IndianRupee />
              <b>CM Subsidy</b>
            </header>
            <label>
              Subsidy Amount
              <input
                type="number"
                min="0"
                step="0.01"
                className={fieldErrors.cmSubsidyAmount ? "has-field-error" : ""}
                value={form.cmSubsidyAmount ?? ""}
                disabled={readOnly}
                onChange={(e) => set("cmSubsidyAmount", e.target.value)}
                onBlur={(e) => validateFieldLive("cmSubsidyAmount", e.target.value)}
              />
              <FieldError error={fieldErrors.cmSubsidyAmount} />
            </label>
            {fileBox(fileConfig[2])}
          </article>
        )}
      </section>
      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}
      {!readOnly && (
        <footer>
          <small>Documents: PDF, DOC, DOCX, JPG or PNG · max 10 MB</small>
          <button className="primary-button" disabled={saving || generating}>
            {saving ? <LoaderCircle className="spin" /> : <Save />}
            {saving ? "Saving…" : "Save Verification Details"}
          </button>
        </footer>
      )}
      {deleting && (
        <Modal
          title="Delete document?"
          subtitle="This file will be removed from the Qualified stage."
          onClose={() => !saving && setDeleting(null)}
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
              onClick={() => setDeleting(null)}
            >
              Cancel
            </button>
            <button type="button" className="danger-button" onClick={remove}>
              {saving ? <LoaderCircle className="spin" /> : <Trash2 />}
              {saving ? "Deleting…" : "Delete document"}
            </button>
          </footer>
        </Modal>
      )}

      {/* Document / Quotation Preview Modal */}
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </form>
  );
}
