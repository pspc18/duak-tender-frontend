import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  Landmark,
  LoaderCircle,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api/client";
import { fetchDocumentBlob, downloadBlob } from "../utils/documentViewer";
import DocumentPreviewModal from "./DocumentPreviewModal";
import Modal from "./Modal";
import { validateField, validateAllFields, FieldError } from "../utils/fieldValidation";

const emptyProfile = {
  bankLoanRequired: "yes",
  bankerId: "",
  janSamarthId: "",
  janSamarthIfsc: "",
  janSamarthBranch: "",
  janSamarthBank: "",
  subsidyAccountHolder: "",
  subsidyAccountNo: "",
  subsidyIfsc: "",
  subsidyBranch: "",
  subsidyBank: "",
  loanAccountHolder: "",
  loanAccountNo: "",
  loanIfsc: "",
  loanBranch: "",
  loanBank: "",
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

export default function BankLoanProcessStageForm({ leadId, readOnly = false }) {
  const [profile, setProfile] = useState(emptyProfile);
  const [fieldErrors, setFieldErrors] = useState({});
  const [bankers, setBankers] = useState([]);
  const [documents, setDocuments] = useState({});
  const [files, setFiles] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const validateFieldLive = (key, val) => {
    const err = validateField(key, val);
    setFieldErrors((prev) => ({ ...prev, [key]: err }));
    return err;
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/bank-loan-process`);
      setProfile({
        ...emptyProfile,
        ...data.profile,
        bankerId: data.profile.bankerId ?? "",
        janSamarthId: data.profile.janSamarthId ?? "",
        janSamarthIfsc: data.profile.janSamarthIfsc ?? "",
        janSamarthBranch: data.profile.janSamarthBranch ?? "",
        janSamarthBank: data.profile.janSamarthBank ?? "",
        subsidyAccountHolder: data.profile.subsidyAccountHolder ?? "",
        subsidyAccountNo: data.profile.subsidyAccountNo ?? "",
        subsidyIfsc: data.profile.subsidyIfsc ?? "",
        subsidyBranch: data.profile.subsidyBranch ?? "",
        subsidyBank: data.profile.subsidyBank ?? "",
        loanAccountHolder: data.profile.loanAccountHolder ?? "",
        loanAccountNo: data.profile.loanAccountNo ?? "",
        loanIfsc: data.profile.loanIfsc ?? "",
        loanBranch: data.profile.loanBranch ?? "",
        loanBank: data.profile.loanBank ?? "",
      });
      setBankers(data.bankers || []);
      setDocuments(data.documents || {});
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
    if (readOnly) return;
    e.preventDefault();
    const errors = validateAllFields(profile, [
      'janSamarthIfsc',
      'subsidyAccountNo',
      'subsidyIfsc',
      'loanAccountNo',
      'loanIfsc',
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
        body.append(key, value ?? "")
      );
      if (files.subsidy_cheque) {
        body.append("subsidyCheque", files.subsidy_cheque);
      }
      if (files.loan_cheque) {
        body.append("loanCheque", files.loan_cheque);
      }

      const result = await api(`/leads/${leadId}/bank-loan-process`, {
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
    if (!deleting?.document?.id) return;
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

  const renderSlot = (categoryKey, label, required = false) => {
    const selected = files[categoryKey];
    const document = documents[categoryKey];

    return (
      <section
        className={`document-slot document-slot-${categoryKey} ${selected || document ? "has-file" : ""}`}
        key={categoryKey}
      >
        <div>
          <strong>{label}</strong>
          <span className={required ? "required" : "optional"}>
            {required ? "Required" : "Optional"}
          </span>
        </div>
        {!readOnly && (
          <label
            className="document-picker"
            htmlFor={`bank-file-${categoryKey}`}
          >
            <Upload style={{ pointerEvents: 'none' }} />
            <span style={{ pointerEvents: 'none' }}>
              {selected
                ? selected.name
                : document
                  ? "Replace file"
                  : "Choose file"}
            </span>
            <input
              id={`bank-file-${categoryKey}`}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              onClick={(e) => {
                e.target.value = null;
              }}
              onChange={(e) => pick(categoryKey, e.target.files?.[0])}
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
              title="Preview"
              onClick={() => fileAction(document)}
            >
              <Eye />
            </button>
            <button
              type="button"
              title="Download"
              onClick={() => fileAction(document, true)}
            >
              <Download />
            </button>
            <button
              type="button"
              className="danger"
              title="Delete"
              onClick={() => setDeleting({ label, document })}
            >
              {saving ? <LoaderCircle className="spin" /> : <Trash2 />}
            </button>
          </div>
        )}
      </section>
    );
  };

  if (loading)
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading bank loan details…
      </div>
    );

  const isLoanNotRequired = profile.bankLoanRequired === "no";

  return (
    <form className="document-stage-form bank-loan-stage-form" onSubmit={save}>
      <header>
        <Landmark />
        <div>
          <h3>Bank Loan Process</h3>
          <p>Jan Samarth, Subsidy and Loan account details</p>
        </div>
      </header>

      {isLoanNotRequired ? (
        <div style={{ padding: "12px" }}>
          <div className="alert info" style={{ margin: 0 }}>
            <strong>Bank Loan Not Required:</strong> This lead is marked as{" "}
            <b>Bank Loan Required = No</b>. You may proceed by updating the step
            status (e.g. mark as <b>Completed</b>) in the sidebar to continue
            the workflow.
          </div>
        </div>
      ) : (
        <div className="document-sequence">
          {/* Jan Samarth Details */}
          <section className="document-form-block">
            <div className="document-block-title">
              <strong>Jan Samarth Details</strong>
              <span>Portal registration details</span>
            </div>
            <div className="document-bank-grid">
              <label>
                Jan Samarth ID
                <input
                  maxLength="150"
                  placeholder="e.g. ANS-SOLAR-16742755-5069140"
                  value={profile.janSamarthId} disabled={readOnly} onChange={(e) => set("janSamarthId", e.target.value)}
                />
              </label>
              <label>
                IFSC Code
                <input
                  maxLength="11"
                  placeholder="SBIN0001234"
                  className={fieldErrors.janSamarthIfsc ? "has-field-error" : ""}
                  value={profile.janSamarthIfsc} disabled={readOnly} onChange={(e) =>
                    set("janSamarthIfsc", e.target.value.toUpperCase())
                  }
                  onBlur={(e) => validateFieldLive("janSamarthIfsc", e.target.value)}
                />
                <FieldError error={fieldErrors.janSamarthIfsc} />
              </label>
              <label>
                Bank Name
                <input
                  maxLength="50"
                  placeholder="Enter bank name"
                  value={profile.janSamarthBank} disabled={readOnly} onChange={(e) => set("janSamarthBank", e.target.value)}
                />
              </label>
              <label>
                Branch Name
                <input
                  maxLength="50"
                  placeholder="Enter branch name"
                  value={profile.janSamarthBranch} disabled={readOnly} onChange={(e) => set("janSamarthBranch", e.target.value)}
                />
              </label>
            </div>
          </section>

          {/* Personal Bank Details (Subsidy) */}
          <section className="document-form-block">
            <div className="document-block-title">
              <strong>Personal Bank Details</strong>
              <span>Subsidy account details & cancelled cheque</span>
            </div>
            <div className="document-bank-grid">
              <label>
                Account Holder
                <input
                  maxLength="50"
                  placeholder="Account holder name"
                  value={profile.subsidyAccountHolder} disabled={readOnly} onChange={(e) => set("subsidyAccountHolder", e.target.value)}
                />
              </label>
              <label>
                Account No.
                <input
                  maxLength="20"
                  inputMode="numeric"
                  placeholder="Account number"
                  className={fieldErrors.subsidyAccountNo ? "has-field-error" : ""}
                  value={profile.subsidyAccountNo} disabled={readOnly} onChange={(e) =>
                    set("subsidyAccountNo", e.target.value.replace(/\D/g, ""))
                  }
                  onBlur={(e) => validateFieldLive("subsidyAccountNo", e.target.value)}
                />
                <FieldError error={fieldErrors.subsidyAccountNo} />
              </label>
              <label>
                IFSC Code
                <input
                  maxLength="11"
                  placeholder="SBIN0001234"
                  className={fieldErrors.subsidyIfsc ? "has-field-error" : ""}
                  value={profile.subsidyIfsc} disabled={readOnly} onChange={(e) =>
                    set("subsidyIfsc", e.target.value.toUpperCase())
                  }
                  onBlur={(e) => validateFieldLive("subsidyIfsc", e.target.value)}
                />
                <FieldError error={fieldErrors.subsidyIfsc} />
              </label>
              <label>
                Branch Name
                <input
                  maxLength="50"
                  placeholder="Branch name"
                  value={profile.subsidyBranch} disabled={readOnly} onChange={(e) => set("subsidyBranch", e.target.value)}
                />
              </label>
              <label className="span-2" style={{ gridColumn: "1 / -1" }}>
                Bank Name
                <input
                  maxLength="50"
                  placeholder="Bank name"
                  value={profile.subsidyBank} disabled={readOnly} onChange={(e) => set("subsidyBank", e.target.value)}
                />
              </label>
            </div>
            {renderSlot(
              "subsidy_cheque",
              "Cancelled Cheque / Passbook (Subsidy)"
            )}
          </section>

          {/* Bank Loan Details */}
          <section className="document-form-block">
            <div className="document-block-title">
              <strong>Bank Loan Details</strong>
              <span>Loan account details & loan cheque</span>
            </div>
            <div className="document-bank-grid">
              <label>
                Account Holder
                <input
                  maxLength="50"
                  placeholder="Account holder name"
                  value={profile.loanAccountHolder} disabled={readOnly} onChange={(e) => set("loanAccountHolder", e.target.value)}
                />
              </label>
              <label>
                Account No.
                <input
                  maxLength="20"
                  inputMode="numeric"
                  placeholder="Account number"
                  className={fieldErrors.loanAccountNo ? "has-field-error" : ""}
                  value={profile.loanAccountNo} disabled={readOnly} onChange={(e) =>
                    set("loanAccountNo", e.target.value.replace(/\D/g, ""))
                  }
                  onBlur={(e) => validateFieldLive("loanAccountNo", e.target.value)}
                />
                <FieldError error={fieldErrors.loanAccountNo} />
              </label>
              <label>
                IFSC Code
                <input
                  maxLength="11"
                  placeholder="SBIN0001234"
                  className={fieldErrors.loanIfsc ? "has-field-error" : ""}
                  value={profile.loanIfsc} disabled={readOnly} onChange={(e) =>
                    set("loanIfsc", e.target.value.toUpperCase())
                  }
                  onBlur={(e) => validateFieldLive("loanIfsc", e.target.value)}
                />
                <FieldError error={fieldErrors.loanIfsc} />
              </label>
              <label>
                Branch Name
                <input
                  maxLength="50"
                  placeholder="Branch name"
                  value={profile.loanBranch} disabled={readOnly} onChange={(e) => set("loanBranch", e.target.value)}
                />
              </label>
              <label className="span-2" style={{ gridColumn: "1 / -1" }}>
                Bank Name
                <input
                  maxLength="50"
                  placeholder="Bank name"
                  value={profile.loanBank} disabled={readOnly} onChange={(e) => set("loanBank", e.target.value)}
                />
              </label>
            </div>
            {renderSlot("loan_cheque", "Cancelled Cheque / Passbook (Loan)")}
          </section>
        </div>
      )}

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {!isLoanNotRequired && !readOnly && (
        <footer>
          <small>PDF, JPG, PNG, DOC or DOCX · max 10 MB each</small>
          <button className="primary-button" disabled={saving}>
            {saving ? <LoaderCircle className="spin" /> : <Save />}
            {saving ? "Saving…" : "Save Bank Details"}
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
