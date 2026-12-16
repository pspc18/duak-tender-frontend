import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import { fetchDocumentBlob, downloadBlob } from '../utils/documentViewer';
import Modal from './Modal';
import DocumentPreviewModal from './DocumentPreviewModal';
import { validateField, validateAllFields, FieldError } from '../utils/fieldValidation';

const emptyForm = {
  netMeterNo: '',
  solarMeterNo: '',
  netPhase: '',
  solarPhase: '',
  netMakeOf: '',
  solarMakeOf: '',
};

const formatSize = (bytes) =>
  bytes ? `${(Number(bytes) / 1048576).toFixed(2)} MB` : 'Size unavailable';

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(value))
    : '';

const hasValues = (...values) => values.every((value) => String(value || '').trim());

export default function ProjectCommissioningStageForm({ leadId, readOnly = false }) {
  const [form, setForm] = useState(emptyForm);
  const [documents, setDocuments] = useState({});
  const [files, setFiles] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validateSingleField = (key, value) => {
    const err = validateField(key, value);
    setFieldErrors((prev) => ({ ...prev, [key]: err }));
    return err;
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/project-commissioning`);
      setForm({
        netMeterNo: data.netMeterNo ?? '',
        solarMeterNo: data.solarMeterNo ?? '',
        netPhase: data.netPhase ?? '',
        solarPhase: data.solarPhase ?? '',
        netMakeOf: data.netMakeOf ?? '',
        solarMakeOf: data.solarMakeOf ?? '',
      });
      setDocuments(data.documents || {});
      setFiles({});
      setError('');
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
    setForm((previous) => ({ ...previous, [key]: value }));
    if (fieldErrors[key]) {
      validateSingleField(key, value);
    }
  };
  const pick = (key, file) => setFiles((previous) => ({ ...previous, [key]: file || undefined }));

  const appendDetails = (body) => {
    Object.entries(form).forEach(([key, value]) => body.append(key, value ?? ''));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    const fieldsToValidate = ['netMeterNo', 'solarMeterNo'];
    const validationErrors = validateAllFields(form, fieldsToValidate);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSaving(false);
      setError('Please fix the validation errors in the form before saving.');
      return;
    }

    try {
      const body = new FormData();
      appendDetails(body);
      if (files.projectCommissioningCertificate) {
        body.append('projectCommissioningCertificate', files.projectCommissioningCertificate);
      }
      if (files.netMeterReport) body.append('netMeterReport', files.netMeterReport);
      if (files.solarMeterReport) body.append('solarMeterReport', files.solarMeterReport);

      const result = await api(`/leads/${leadId}/project-commissioning`, {
        method: 'PUT',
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
      setError('');
      const docData = await fetchDocumentBlob(document);
      if (download) {
        downloadBlob(docData.url, docData.name);
        setTimeout(() => URL.revokeObjectURL(docData.url), 60000);
      } else {
        setPreviewDoc(docData);
      }
    } catch (e) {
      setError(e.message || 'Failed to process document file');
    }
  };

  const removeDoc = async () => {
    if (!deleting?.document?.id) return;
    setSaving(true);
    try {
      await api(`/leads/${leadId}/documents/${deleting.document.id}`, {
        method: 'DELETE',
      });
      setDeleting(null);
      setMessage('Document deleted successfully');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const generateDocument = async (category, event) => {
    event.preventDefault();
    event.stopPropagation();
    const fieldsToValidate = ['netMeterNo', 'solarMeterNo'];
    const validationErrors = validateAllFields(form, fieldsToValidate);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('Please fix the validation errors in the form before generating.');
      return;
    }
    setGenerating(category);
    setError('');
    setMessage('');
    try {
      const details = new FormData();
      appendDetails(details);
      await api(`/leads/${leadId}/project-commissioning`, {
        method: 'PUT',
        body: details,
      });

      const endpoint = category === 'project_commissioning_certificate'
        ? `/leads/${leadId}/project-commissioning/generate-certificate`
        : `/leads/${leadId}/project-commissioning/generate-document/${category}`;
      const result = await api(endpoint, { method: 'POST' });
      setMessage(result.message || 'Document generated successfully');
      await load();
    } catch (e) {
      setError(e.message || 'Document could not be generated');
    } finally {
      setGenerating('');
    }
  };

  const renderGenerateButton = (category, label, noun = 'Report') => {
    const isGenerating = generating === category;
    const exists = Boolean(documents[category]);
    return (
      <button
        type="button"
        className="application-generate-button"
        onClick={(event) => generateDocument(category, event)}
        disabled={saving || Boolean(generating)}
        title={`${exists ? 'Regenerate' : 'Generate'} ${label}`}
      >
        {isGenerating ? <LoaderCircle className="spin" /> : <Sparkles />}
        <span>{isGenerating ? 'Generating...' : `${exists ? 'Regenerate' : 'Generate'} ${noun}`}</span>
      </button>
    );
  };

  const renderSlot = (fileField, categoryKey, label, required = false) => {
    const selected = files[fileField];
    const document = documents[categoryKey];

    return (
      <section className={`document-slot ${selected || document ? 'has-file' : ''}`} key={categoryKey}>
        <div>
          <strong>{label}</strong>
          <span className={required ? 'required' : 'optional'}>
            {required ? 'Required' : 'Optional'}
          </span>
        </div>
        {!readOnly && (<label className="document-picker">
          <Upload />
          <span>{selected ? selected.name : document ? 'Replace file' : 'Choose file'}</span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(event) => pick(fileField, event.target.files[0])}
          />
        </label>)}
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
            <small className={!document.available ? 'file-unavailable' : ''}>
              {document.available
                ? `${formatSize(document.sizeBytes)} · ${formatDate(document.uploadedAt)}`
                : 'Source file unavailable · re-upload required'}
            </small>
          </p>
        ) : (
          <p className="no-document">No document uploaded</p>
        )}

        {document && document.available && (
          <div className="document-actions stage-document-actions" aria-label={`${label} actions`}>
            <button type="button" className="view-action" aria-label={`Preview ${label}`} title="Preview" onClick={() => fileAction(document)}>
              <Eye />
            </button>
            <button type="button" className="download-action" aria-label={`Download ${label}`} title="Download" onClick={() => fileAction(document, true)}>
              <Download />
            </button>
            <button
              type="button"
              className="danger"
              aria-label={`Delete ${label}`}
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

  if (loading) {
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading commissioning details...
      </div>
    );
  }

  const netReportReady = hasValues(form.netMeterNo, form.netPhase, form.netMakeOf);
  const solarReportReady = hasValues(form.solarMeterNo, form.solarPhase, form.solarMakeOf);

  return (
    <form className="document-stage-form commissioning-stage-form" onSubmit={save}>
      <header>
        <Sparkles />
        <div>
          <h3>Project Commissioning & Net Metering</h3>
          <p>Net & Solar meter testing, certificates and grid sync</p>
        </div>
      </header>

      <div className="document-sequence">
        <section className="document-form-block commissioning-meter-section">
          <div className="document-block-title">
            <strong>Net Meter Details</strong>
            <span>Enter all three details to enable the testing report</span>
          </div>
          <div className="document-bank-grid commissioning-meter-grid">
            <label>
              Net Meter No.
              <input
                type="text"
                maxLength="100"
                className={fieldErrors.netMeterNo ? 'has-field-error' : ''}
                placeholder="Enter net meter number"
                value={form.netMeterNo}
                disabled={readOnly}
                onChange={(event) => set('netMeterNo', event.target.value)}
                onBlur={(event) => validateSingleField('netMeterNo', event.target.value)}
              />
              <FieldError error={fieldErrors.netMeterNo} />
            </label>
            <label>
              Net Phase
              <input type="text" maxLength="50" placeholder="e.g. 1 Phase / 3 Phase" value={form.netPhase} disabled={readOnly} onChange={(event) => set('netPhase', event.target.value)} />
            </label>
            <label>
              Net Make Of
              <input type="text" maxLength="100" placeholder="e.g. Secure / Genus" value={form.netMakeOf} disabled={readOnly} onChange={(event) => set('netMakeOf', event.target.value)} />
            </label>
          </div>

          {netReportReady ? (
            <div className="commissioning-report-panel">
              <div className="document-block-title">
                <div>
                  <strong>Testing Of Net Meter Report</strong>
                  <span>Generate the report or upload an existing signed copy</span>
                </div>
                {renderGenerateButton('testing_of_net_meter', 'Testing Of Net Meter Report')}
              </div>
              {renderSlot('netMeterReport', 'testing_of_net_meter', 'Testing Of Net Meter Report')}
            </div>
          ) : (
            <p className="commissioning-report-hint">
              Complete Net Meter No., Net Phase and Net Make Of to enable the Testing Of Net Meter Report.
            </p>
          )}
        </section>

        <section className="document-form-block commissioning-meter-section">
          <div className="document-block-title">
            <strong>Solar Meter Details</strong>
            <span>Enter all three details to enable the testing report</span>
          </div>
          <div className="document-bank-grid commissioning-meter-grid">
            <label>
              Solar Meter No.
              <input
                type="text"
                maxLength="100"
                className={fieldErrors.solarMeterNo ? 'has-field-error' : ''}
                placeholder="Enter solar meter number"
                value={form.solarMeterNo}
                disabled={readOnly}
                onChange={(event) => set('solarMeterNo', event.target.value)}
                onBlur={(event) => validateSingleField('solarMeterNo', event.target.value)}
              />
              <FieldError error={fieldErrors.solarMeterNo} />
            </label>
            <label>
              Solar Phase
              <input type="text" maxLength="50" placeholder="e.g. 1 Phase / 3 Phase" value={form.solarPhase} disabled={readOnly} onChange={(event) => set('solarPhase', event.target.value)} />
            </label>
            <label>
              Solar Make Of
              <input type="text" maxLength="100" placeholder="e.g. Secure / Genus" value={form.solarMakeOf} disabled={readOnly} onChange={(event) => set('solarMakeOf', event.target.value)} />
            </label>
          </div>

          {solarReportReady ? (
            <div className="commissioning-report-panel">
              <div className="document-block-title">
                <div>
                  <strong>Testing Of Solar Meter Report</strong>
                  <span>Generate the report or upload an existing signed copy</span>
                </div>
                {renderGenerateButton('testing_of_solar_meter', 'Testing Of Solar Meter Report')}
              </div>
              {renderSlot('solarMeterReport', 'testing_of_solar_meter', 'Testing Of Solar Meter Report')}
            </div>
          ) : (
            <p className="commissioning-report-hint">
              Complete Solar Meter No., Solar Phase and Solar Make Of to enable the Testing Of Solar Meter Report.
            </p>
          )}
        </section>

        <section className="document-form-block commissioning-certificate-section">
          <div className="document-block-title">
            <div>
              <strong>Project Commissioning Certificate</strong>
              <span>Required commissioning document</span>
            </div>
          </div>
          {renderSlot(
            'projectCommissioningCertificate',
            'project_commissioning_certificate',
            'Project Commissioning Certificate',
            true
          )}
        </section>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {!readOnly && (<footer>
        <small>PDF, JPG, PNG · maximum 10 MB per file</small>
        <button className="primary-button" disabled={saving || Boolean(generating)}>
          {saving ? <LoaderCircle className="spin" /> : <Save />}
          {saving ? 'Saving...' : 'Save Commissioning Details'}
        </button>
      </footer>)}

      {deleting && (
        <Modal
          title="Delete Document?"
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
            <button type="button" className="secondary-button" onClick={() => setDeleting(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="danger-button" onClick={removeDoc} disabled={saving}>
              <Trash2 />
              {saving ? 'Deleting...' : 'Delete Document'}
            </button>
          </footer>
        </Modal>
      )}
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </form>
  );
}
