import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api/client";
import { fetchDocumentBlob, downloadBlob } from "../utils/documentViewer";
import Modal from "./Modal";
import DocumentPreviewModal from "./DocumentPreviewModal";
import { validateField, validateAllFields, FieldError } from "../utils/fieldValidation";

const emptyProfile = {
  aadhaarNumber: "",
  panNumber: "",
  electricityNumber: "",
  accountNo: "",
  ifscCode: "",
  bankName: "",
  branchName: "",
};
const formatSize = (bytes) =>
  bytes ? `${(Number(bytes) / 1048576).toFixed(2)} MB` : "Size unavailable";
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(value))
    : "";

export default function DocumentStageForm({ leadId, readOnly = false }) {
  const [profile, setProfile] = useState(emptyProfile),
    [fieldErrors, setFieldErrors] = useState({}),
    [categories, setCategories] = useState([]),
    [files, setFiles] = useState({}),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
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
      const data = await api(`/leads/${leadId}/documents`);
      const incoming = data.profile || {};
      setProfile({
        aadhaarNumber: incoming.aadhaarNumber ?? "",
        panNumber: incoming.panNumber ?? "",
        electricityNumber: incoming.electricityNumber ?? "",
        accountNo: incoming.accountNo ?? "",
        ifscCode: incoming.ifscCode ?? "",
        bankName: incoming.bankName ?? "",
        branchName: incoming.branchName ?? "",
      });
      setCategories(data.categories);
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
    setProfile((current) => ({ ...current, [key]: value }));
    if (fieldErrors[key]) validateFieldLive(key, value);
  };
  const pick = (key, file) => {
    if (readOnly) return;
    setFiles((current) => ({ ...current, [key]: file || undefined }));
  };
  const save = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    const errors = validateAllFields(profile, [
      'panNumber',
      'aadhaarNumber',
      'electricityNumber',
      'accountNo',
      'ifscCode',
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
      Object.entries(profile).forEach(([key, value]) =>
        body.append(key, value !== null && value !== undefined ? String(value) : ""),
      );
      const known = categories.some((item) => item.key === "consent_form")
        ? categories
        : [...categories, { key: "consent_form" }];
      const selected = known.filter((item) => files[item.key]);
      body.append(
        "categories",
        JSON.stringify(selected.map((item) => item.key)),
      );
      selected.forEach((item) => body.append("documents", files[item.key]));
      const result = await api(`/leads/${leadId}/documents`, {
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
  const renderSlot = (key) => {
    // Consent Form is shown even if the server list is older (upload then tells to update the backend)
    const item =
      categories.find((category) => category.key === key) ||
      (key === "consent_form"
        ? { key: "consent_form", label: "Consent Form", required: false, document: null }
        : null);
    if (!item) return null;
    const selected = files[item.key],
      document = item.document;
    return (
      <section
        className={`document-slot document-slot-${item.key} ${selected || document ? "has-file" : ""}`}
        key={item.key}
      >
        <div>
          <strong>{item.label}</strong>
          <span className={item.required ? "required" : "optional"}>
            {item.required ? "Required" : "Optional"}
          </span>
        </div>
        {!readOnly && (
          <label className="document-picker">
            <Upload />
            <span>
              {selected
                ? selected.name
                : document
                  ? "Replace file"
                  : item.key === "consent_form"
                    ? "Browse consent form (PDF / photo)"
                    : "Choose file"}
            </span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              onChange={(e) => pick(item.key, e.target.files[0])}
            />
          </label>
        )}
        {selected ? (
          <p>
            <FileText />
            {selected.name}
            <small>{formatSize(selected.size)}</small>
          </p>
        ) : document ? (
          <p>
            <FileText />
            {document.originalName}
            <small className={!document.available ? "file-unavailable" : ""}>
              {document.available
                ? `${formatSize(document.sizeBytes)} · ${formatDate(document.uploadedAt)}`
                : "Source file unavailable · re-upload required"}
            </small>
          </p>
        ) : (
          <p className="no-document">No file uploaded</p>
        )}
        {document && document.available && (
          <div className="document-actions">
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
            {!readOnly && (
              <button
                type="button"
                className="action-btn danger delete-btn"
                title="Delete Document"
                onClick={() => setDeleting(item)}
              >
                {saving ? <LoaderCircle size={13} className="spin" /> : <Trash2 size={13} />}
              </button>
            )}
          </div>
        )}
      </section>
    );
  };
  if (loading && !categories.length)
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading documents…
      </div>
    );
  return (
    <form className="document-stage-form" onSubmit={save}>
      <header>
        <FileText />
        <div>
          <h3>Document Upload</h3>
          <p>Personal, identity, consent and bank documents</p>
        </div>
      </header>
      <div className="document-sequence">
        <section className="document-form-block document-photo-block">
          <div className="document-block-title">
            <strong>Photo verification</strong>
            <span>Recent customer photograph</span>
          </div>
          {renderSlot("selfie_photo")}
        </section>
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Identity documents</strong>
            <span>PAN and Aadhaar details</span>
          </div>
          <label className="document-inline-field">
            PAN Number
            <input
              maxLength="10"
              pattern="[A-Z]{5}[0-9]{4}[A-Z]"
              placeholder="ABCDE1234F"
              className={fieldErrors.panNumber ? "has-field-error" : ""}
              value={profile.panNumber}
              disabled={readOnly}
              onChange={(e) => set("panNumber", e.target.value.toUpperCase())}
              onBlur={(e) => validateFieldLive("panNumber", e.target.value)}
            />
            <FieldError error={fieldErrors.panNumber} />
          </label>
          {renderSlot("pan")}
          <label className="document-inline-field">
            Aadhaar Number
            <input
              maxLength="12"
              inputMode="numeric"
              pattern="[0-9]{12}"
              placeholder="12 digit Aadhaar"
              className={fieldErrors.aadhaarNumber ? "has-field-error" : ""}
              value={profile.aadhaarNumber}
              disabled={readOnly}
              onChange={(e) =>
                set("aadhaarNumber", e.target.value.replace(/\D/g, ""))
              }
              onBlur={(e) => validateFieldLive("aadhaarNumber", e.target.value)}
            />
            <FieldError error={fieldErrors.aadhaarNumber} />
          </label>
          <div className="document-pair">
            {renderSlot("aadhaar_front")}
            {renderSlot("aadhaar_back")}
          </div>
        </section>
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Electricity connection</strong>
            <span>Consumer number and latest bill</span>
          </div>
          <label className="document-inline-field">
            Electricity Number
            <input
              maxLength="15"
              inputMode="numeric"
              pattern="[0-9]{8,15}"
              placeholder="8–15 digit number"
              className={fieldErrors.electricityNumber ? "has-field-error" : ""}
              value={profile.electricityNumber}
              disabled={readOnly}
              onChange={(e) =>
                set("electricityNumber", e.target.value.replace(/\D/g, ""))
              }
              onBlur={(e) => validateFieldLive("electricityNumber", e.target.value)}
            />
            <FieldError error={fieldErrors.electricityNumber} />
          </label>
          {renderSlot("electricity_bill")}
        </section>
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Consent form</strong>
            <span>Signed customer consent (PDF or photo)</span>
          </div>
          {renderSlot("consent_form")}
        </section>
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Bank details</strong>
            <span>Account details and supporting document</span>
          </div>
          <div className="document-bank-grid">
            <label>
              Account No.
              <input
                maxLength="20"
                inputMode="numeric"
                pattern="[0-9]{9,20}"
                className={fieldErrors.accountNo ? "has-field-error" : ""}
                value={profile.accountNo}
                disabled={readOnly}
                onChange={(e) =>
                  set("accountNo", e.target.value.replace(/\D/g, ""))
                }
                onBlur={(e) => validateFieldLive("accountNo", e.target.value)}
              />
              <FieldError error={fieldErrors.accountNo} />
            </label>
            <label>
              IFSC Code
              <input
                maxLength="11"
                pattern="[A-Z]{4}0[A-Z0-9]{6}"
                placeholder="SBIN0001234"
                className={fieldErrors.ifscCode ? "has-field-error" : ""}
                value={profile.ifscCode}
                disabled={readOnly}
                onChange={(e) => set("ifscCode", e.target.value.toUpperCase())}
                onBlur={(e) => validateFieldLive("ifscCode", e.target.value)}
              />
              <FieldError error={fieldErrors.ifscCode} />
            </label>
            <label>
              Bank Name
              <input
                maxLength="50"
                value={profile.bankName}
                disabled={readOnly}
                onChange={(e) => set("bankName", e.target.value)}
              />
            </label>
            <label>
              Branch Name
              <input
                maxLength="50"
                value={profile.branchName}
                disabled={readOnly}
                onChange={(e) => set("branchName", e.target.value)}
              />
            </label>
          </div>
          {renderSlot("bank_passbook")}
        </section>
      </div>
      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}
      {!readOnly && (
        <footer>
          <small>PDF, JPG, PNG, DOC or DOCX · max 10 MB each</small>
          <button className="primary-button" disabled={saving}>
            {saving ? <LoaderCircle className="spin" /> : <Save />}
            {saving ? "Saving…" : "Save Documents"}
          </button>
        </footer>
      )}
      {deleting && (
        <Modal
          title="Delete document?"
          subtitle="The selected document will be removed from this lead."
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
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="danger-button"
              onClick={remove}
              disabled={saving}
            >
              <Trash2 />
              {saving ? "Deleting…" : "Delete document"}
            </button>
          </footer>
        </Modal>
      )}
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </form>
  );
}
