import { useEffect, useState, useRef } from 'react';
import {
  AlertTriangle,
  Barcode,
  Calendar,
  Camera,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Gauge,
  Image as ImageIcon,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { api, resolveMediaUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { fetchDocumentBlob, downloadBlob } from '../utils/documentViewer';
import Modal from './Modal';
import DocumentPreviewModal from './DocumentPreviewModal';
import { validateField, validateAllFields, FieldError } from '../utils/fieldValidation';

const emptyForm = {
  installerId: '',
  installationDate: '',
  discomName: '',
  existingInstalledCapacity: '',
  netMeterNo: '',
  solarMeterNo: '',
  latitude: '',
  longitude: '',
  inverterManufacturer: '',
  inverterCapacity: '',
  inverterQuantity: '',
  pvManufacturer: '',
  pvCapacity: '',
  pvQuantity: '',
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

const formatDisplayDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
};

const calculateWarrantyTillDate = (invoiceDateValue, warrantyVal, warrantyUnit = 'years') => {
  if (!invoiceDateValue || !warrantyVal) return null;
  const invDate = new Date(invoiceDateValue);
  if (isNaN(invDate.getTime())) return null;
  const val = Number(warrantyVal);
  if (isNaN(val) || val <= 0) return null;

  const till = new Date(invDate);
  if (warrantyUnit === 'months') {
    till.setMonth(till.getMonth() + val);
  } else {
    const totalMonths = Math.round(val * 12);
    till.setMonth(till.getMonth() + totalMonths);
  }
  return till;
};

export default function InstallationStageForm({ leadId, readOnly = false }) {
  const { user } = useAuth();
  const isInstallerUser = Boolean(
    user?.role_code === 'INSTALLER' ||
    user?.role?.code === 'INSTALLER' ||
    user?.role_name?.toLowerCase?.() === 'installer' ||
    Number(user?.role_id) === 6 ||
    Number(user?.role_id) === 8
  );

  const [form, setForm] = useState(emptyForm);
  const [installers, setInstallers] = useState([]);
  const [documents, setDocuments] = useState({});
  const [inverterSerials, setInverterSerials] = useState([]);
  const [pvSerials, setPvSerials] = useState([]);
  const [selectedInverterSerialIds, setSelectedInverterSerialIds] = useState([]);
  const [selectedPvSerialIds, setSelectedPvSerialIds] = useState([]);
  const [clientInvoice, setClientInvoice] = useState(null);

  // Single document files
  const [file, setFile] = useState(null);
  const [geoFile, setGeoFile] = useState(null);
  const [dcrFile, setDcrFile] = useState(null);
  const [certificateFile, setCertificateFile] = useState(null);

  // Multi-image serial photos (Existing from server)
  const [panelPhotos, setPanelPhotos] = useState([]);
  const [inverterPhotos, setInverterPhotos] = useState([]);
  const [meterPhotos, setMeterPhotos] = useState([]);

  // Newly selected files for upload (staging before submit)
  const [newPanelFiles, setNewPanelFiles] = useState([]);
  const [newInverterFiles, setNewInverterFiles] = useState([]);
  const [newMeterFiles, setNewMeterFiles] = useState([]);

  // Track deleted photo IDs (for existing server photos)
  const [deletedPanelPhotoIds, setDeletedPanelPhotoIds] = useState([]);
  const [deletedInverterPhotoIds, setDeletedInverterPhotoIds] = useState([]);
  const [deletedMeterPhotoIds, setDeletedMeterPhotoIds] = useState([]);

  const [fieldErrors, setFieldErrors] = useState({});

  const validateSingleField = (key, value) => {
    const err = validateField(key, value);
    setFieldErrors((prev) => ({ ...prev, [key]: err }));
    return err;
  };

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const panelInputRef = useRef(null);
  const inverterInputRef = useRef(null);
  const meterInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/installation`);
      const resolvedInstallerId = data.installerId ?? (isInstallerUser ? user?.id : '');
      setForm({
        installerId: resolvedInstallerId ? Number(resolvedInstallerId) : '',
        installationDate: data.installationDate ?? '',
        discomName: data.discomName ?? '',
        existingInstalledCapacity: data.existingInstalledCapacity ?? data.existing_installed_capacity ?? data.existing_capacity ?? '',
        netMeterNo: data.netMeterNo ?? '',
        solarMeterNo: data.solarMeterNo ?? '',
        latitude: data.latitude !== null && data.latitude !== undefined ? data.latitude : '',
        longitude: data.longitude !== null && data.longitude !== undefined ? data.longitude : '',
        inverterManufacturer: data.inverterManufacturer ?? '',
        inverterCapacity: data.inverterCapacity ?? '',
        inverterQuantity: data.inverterQuantity ?? '',
        pvManufacturer: data.pvManufacturer ?? '',
        pvCapacity: data.pvCapacity ?? '',
        pvQuantity: data.pvQuantity ?? '',
      });
      let instList = data.installers || [];
      if (isInstallerUser && user?.id && !instList.some(i => Number(i.id) === Number(user.id))) {
        instList = [{ id: user.id, name: user.name || 'Current Installer', phone: user.phone || '' }, ...instList];
      }
      setInstallers(instList);
      setDocuments(data.documents || {});
      setInverterSerials(data.inverterSerials || []);
      setPvSerials(data.pvSerials || []);
      setSelectedInverterSerialIds((data.selectedInverterSerialIds || []).map(Number));
      setSelectedPvSerialIds((data.selectedPvSerialIds || []).map(Number));
      setClientInvoice(data.hasClientInvoice ? data.clientInvoice : null);

      // Photos from DB
      setPanelPhotos(Array.isArray(data.panelSerialPhotos) ? data.panelSerialPhotos : []);
      setInverterPhotos(Array.isArray(data.inverterSerialPhotos) ? data.inverterSerialPhotos : []);
      setMeterPhotos(Array.isArray(data.meterSerialPhotos) ? data.meterSerialPhotos : []);

      // Reset staging
      setNewPanelFiles([]);
      setNewInverterFiles([]);
      setNewMeterFiles([]);
      setDeletedPanelPhotoIds([]);
      setDeletedInverterPhotoIds([]);
      setDeletedMeterPhotoIds([]);

      setFile(null);
      setGeoFile(null);
      setDcrFile(null);
      setCertificateFile(null);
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
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      validateSingleField(key, value);
    }
  };

  const invCap = Number(form.inverterCapacity || 0);
  const invQty = Number(form.inverterQuantity || 0);
  const totalInvCapacity = (invCap * invQty).toFixed(2);

  const pvCap = Number(form.pvCapacity || 0);
  const pvQty = Number(form.pvQuantity || 0);
  const totalPvCapacity = ((pvCap * pvQty) / 1000).toFixed(2);

  // Multi-image selection helpers
  const handleSelectFiles = (files, setFilesList) => {
    if (!files || !files.length) return;
    const validImages = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (validImages.length !== files.length) {
      setError('Only image files (JPG, PNG, WebP) are allowed for serial photos.');
    }
    const withPreviews = validImages.map(file => ({
      file,
      previewUrl: URL.createObjectURL(file),
      name: file.name,
      size: file.size,
    }));
    setFilesList(prev => [...prev, ...withPreviews]);
  };

  const removeNewFile = (index, filesList, setFilesList) => {
    const item = filesList[index];
    if (item?.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setFilesList(prev => prev.filter((_, i) => i !== index));
  };

  const save = async (e) => {
    if (readOnly) return;
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    const fieldsToValidate = [
      'installationDate',
      'existingInstalledCapacity',
      'inverterCapacity',
      'inverterQuantity',
      'pvCapacity',
      'pvQuantity',
    ];
    const validationErrors = validateAllFields(form, fieldsToValidate);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSaving(false);
      setError('Please fix the validation errors in the form before saving.');
      return;
    }

    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (key === 'existingInstalledCapacity') return;
        if (val !== null && val !== undefined) body.append(key, val);
      });

      // Existing Installed Capacity: allow null/empty or 0 explicitly
      const normalizedExistingCap = (form.existingInstalledCapacity === null || form.existingInstalledCapacity === undefined || String(form.existingInstalledCapacity).trim() === '')
        ? ''
        : form.existingInstalledCapacity;
      body.append('existingInstalledCapacity', normalizedExistingCap);
      body.append('existing_installed_capacity', normalizedExistingCap);
      body.append('existing_capacity', normalizedExistingCap);

      if (form.installationDate) {
        body.append('installation_date', form.installationDate);
        body.append('date_of_installation', form.installationDate);
      }

      // Single files
      if (file) body.append('workCompletionReport', file);
      if (geoFile) body.append('geoTaggedPhoto', geoFile);
      if (dcrFile) body.append('dcrFile', dcrFile);
      if (certificateFile) body.append('certificateFile', certificateFile);

      body.append('inverterSerialIds', JSON.stringify(selectedInverterSerialIds));
      body.append('pvSerialIds', JSON.stringify(selectedPvSerialIds));

      // Multi-photos
      newPanelFiles.forEach(item => {
        body.append('panelSerialPhotos', item.file);
      });
      newInverterFiles.forEach(item => {
        body.append('inverterSerialPhotos', item.file);
      });
      newMeterFiles.forEach(item => {
        body.append('meterSerialPhotos', item.file);
      });

      // Deleted photos
      if (deletedPanelPhotoIds.length) {
        body.append('deletedPanelSerialPhotoIds', JSON.stringify(deletedPanelPhotoIds));
      }
      if (deletedInverterPhotoIds.length) {
        body.append('deletedInverterSerialPhotoIds', JSON.stringify(deletedInverterPhotoIds));
      }
      if (deletedMeterPhotoIds.length) {
        body.append('deletedMeterSerialPhotoIds', JSON.stringify(deletedMeterPhotoIds));
      }

      const result = await api(`/leads/${leadId}/installation`, {
        method: 'PUT',
        body,
      });
      setMessage(result.message || 'Installation details saved successfully');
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
    if (!deleting) return;
    setSaving(true);
    try {
      if (deleting.isPhoto) {
        await api(`/leads/${leadId}/installation/photos/${deleting.id || deleting.storedName}`, {
          method: 'DELETE',
        });
        setMessage(`${deleting.label || 'Serial photo'} deleted successfully`);
      } else {
        await api(`/leads/${leadId}/documents/${deleting.id}`, {
          method: 'DELETE',
        });
        setMessage(`${deleting.label || 'Installation document'} deleted successfully`);
      }
      setDeleting(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const generateWorkCompletionReport = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await api(`/leads/${leadId}/installation/generate-work-completion-report`, { method: 'POST' });
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenGoogleMaps = () => {
    const destLat = form.latitude;
    const destLng = form.longitude;
    if (!destLat || !destLng) {
      setError('Location coordinates have not been saved yet.');
      return;
    }
    const url = `https://www.google.com/maps?q=${encodeURIComponent(destLat + ',' + destLng)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const renderDocumentSlot = (label, category, selected, setSelected, accept, required = false) => {
    const document = documents[category];
    return (
      <section className={`document-slot ${selected || document ? 'has-file' : ''}`} key={category}>
        <div>
          <strong>{label}</strong>
          <span className={required ? 'required' : 'optional'}>{required ? 'Required' : 'Optional'}</span>
        </div>
        {!readOnly && (<label className="document-picker">
          <Upload />
          <span>{selected ? selected.name : document ? 'Replace file' : 'Choose file'}</span>
          <input type="file" accept={accept} onChange={(event) => setSelected(event.target.files[0] || null)} />
        </label>)}
        {selected ? (
          <p><FileText />{selected.name}<small>{formatSize(selected.size)}</small></p>
        ) : document ? (
          <p>
            <FileText />
            {document.originalName}
            <small className={!document.available ? 'file-unavailable' : ''}>
              {document.available ? `${formatSize(document.sizeBytes)} · ${formatDate(document.uploadedAt)}` : 'Source file unavailable · re-upload required'}
            </small>
          </p>
        ) : (
          <p className="no-document">No document uploaded yet</p>
        )}
        {document?.available && (
          <div className="document-actions stage-document-actions" aria-label={`${label} actions`}>
            <button type="button" className="view-action" title="Preview" aria-label={`Preview ${label}`} onClick={() => fileAction(document)}><Eye /></button>
            <button type="button" className="download-action" title="Download" aria-label={`Download ${label}`} onClick={() => fileAction(document, true)}><Download /></button>
            <button type="button" className="danger" title="Delete" aria-label={`Delete ${label}`} onClick={() => setDeleting({ ...document, label, isPhoto: false })}><Trash2 /></button>
          </div>
        )}
      </section>
    );
  };

  const renderSerialPicker = (label, serials, selectedIds, setSelectedIds, requiredCount) => {
    if (!clientInvoice) {
      return (
        <div className="installation-serial-locked">
          <AlertTriangle />
          <span>
            <strong>{label} serials locked</strong>
            <small>Create a tax invoice in the client’s name before assigning installation serial numbers.</small>
          </span>
        </div>
      );
    }
    const toggle = (serialId) => setSelectedIds((current) => current.includes(serialId) ? current.filter((id) => id !== serialId) : requiredCount > 0 && current.length >= requiredCount ? current : [...current, serialId]);

    // Active bill date
    const invoiceDateStr = clientInvoice?.invoiceDate || serials[0]?.invoice_date || serials[0]?.invoice_created_at;
    const formattedInvoiceDate = invoiceDateStr ? formatDisplayDate(invoiceDateStr) : null;

    // Check primary/effective warranty years or months for this section
    const activeSerials = selectedIds.length
      ? serials.filter((s) => selectedIds.includes(Number(s.id)))
      : serials;
    const representativeWarrantyValue = activeSerials[0]?.warranty_value
      ? Number(activeSerials[0].warranty_value)
      : (activeSerials[0]?.warranty_years ? Number(activeSerials[0].warranty_years) : (label === 'Inverter' ? 10 : 25));
    const representativeWarrantyUnit = activeSerials[0]?.warranty_unit || 'years';

    const sectionWarrantyTillDate = invoiceDateStr && representativeWarrantyValue
      ? calculateWarrantyTillDate(invoiceDateStr, representativeWarrantyValue, representativeWarrantyUnit)
      : null;
    const formattedSectionTillDate = sectionWarrantyTillDate
      ? formatDisplayDate(sectionWarrantyTillDate)
      : null;

    return (
      <div className="installation-serial-picker">
        <header>
          <div>
            <Barcode />
            <span>
              <strong>{label} Serial Numbers</strong>
              <small>
                Invoice {clientInvoice.invoiceNo} {formattedInvoiceDate ? `(${formattedInvoiceDate})` : ''} · select from invoiced equipment
              </small>
            </span>
          </div>
          <b className={requiredCount > 0 && selectedIds.length === requiredCount ? 'complete' : ''}>{selectedIds.length} / {requiredCount || '—'}</b>
        </header>

        {/* Dynamic Warranty Till Date Banner Note for Inverter and PV Module */}
        <div
          style={{
            margin: '10px 14px 4px',
            padding: '10px 14px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
          }}
        >
          <ShieldCheck size={18} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '11.5px', color: '#065f46', lineHeight: 1.5, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontWeight: 700, color: '#064e3b' }}>
                {label} Warranty Coverage & Validity
              </span>
              {formattedSectionTillDate && (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                }}>
                  <Calendar size={11} color="#ffffff" />
                  Warranty Till: {formattedSectionTillDate}
                </span>
              )}
            </div>
            <div style={{ marginTop: '3px', color: '#047857' }}>
              {formattedSectionTillDate ? (
                <>
                  Coverage calculated from Client Bill (<strong>{clientInvoice.invoiceNo}</strong> dated <strong>{formattedInvoiceDate}</strong>) + <strong>{representativeWarrantyValue} {representativeWarrantyUnit === 'months' ? 'Months' : 'Years'} Warranty</strong> &rarr; Valid through <strong>Warranty Till: {formattedSectionTillDate}</strong>.
                </>
              ) : (
                <>
                  Warranty coverage ({representativeWarrantyValue} {representativeWarrantyUnit === 'months' ? 'Months' : 'Years'}) starts from client bill create date. Once billed, the exact expiration date will be tracked automatically.
                </>
              )}
            </div>
          </div>
        </div>

        <div className="installation-serial-list">
          {serials.length ? serials.map((serial) => {
            const checked = selectedIds.includes(Number(serial.id));
            const limitReached = requiredCount > 0 && selectedIds.length >= requiredCount && !checked;
            const serialWarrantyVal = Number(serial.warranty_value || serial.warranty_years || representativeWarrantyValue);
            const serialWarrantyUnit = serial.warranty_unit || representativeWarrantyUnit;
            const serialBillDate = serial.invoice_date || serial.invoice_created_at || invoiceDateStr;
            const serialTillDate = calculateWarrantyTillDate(serialBillDate, serialWarrantyVal, serialWarrantyUnit);
            const formattedSerialTillDate = serialTillDate ? formatDisplayDate(serialTillDate) : null;

            return (
              <label key={serial.id} className={checked ? 'selected' : ''} title={`${serial.serial_no} · ${serial.product_name || ''}`}>
                <input type="checkbox" checked={checked} disabled={limitReached} onChange={() => toggle(Number(serial.id))} />
                <span>
                  <strong>{serial.serial_no}</strong>
                  <small>
                    {serial.product_name || 'Product'} · Pallet: {serial.pallet_no || 'N/A'} · Warranty: {serialWarrantyVal} {serialWarrantyUnit === 'months' ? 'months' : 'years'}
                    {formattedSerialTillDate ? (
                      <span style={{ color: '#047857', fontWeight: 700, marginLeft: '6px' }}>
                        · Warranty Till: {formattedSerialTillDate}
                      </span>
                    ) : null}
                  </small>
                </span>
                <i>{serial.status === 'installed' ? 'Assigned' : 'Available'}</i>
              </label>
            );
          }) : <p>No available serials found in client invoice.</p>}
        </div>
      </div>
    );
  };

  /**
   * Reusable Multi-Photo Upload Gallery Component
   */
  const renderMultiPhotoGallery = ({
    title,
    subtitle,
    categoryKey,
    existingPhotos,
    newFiles,
    setNewFiles,
    inputRef,
  }) => {
    const totalCount = existingPhotos.length + newFiles.length;

    return (
      <div className="multi-photo-gallery-block" style={{ marginTop: '14px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <div>
            <strong style={{ fontSize: '13px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Camera size={15} color="#0284c7" />
              {title}
              <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 7px', borderRadius: '12px', background: totalCount > 0 ? '#e0f2fe' : '#f1f5f9', color: totalCount > 0 ? '#0369a1' : '#64748b' }}>
                {totalCount} {totalCount === 1 ? 'photo' : 'photos'}
              </span>
            </strong>
            <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '2px' }}>{subtitle}</span>
          </div>

          <button
            type="button"
            className="secondary-button"
            style={{ fontSize: '11px', height: '30px', padding: '0 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            onClick={() => inputRef.current?.click()}
          >
            <Plus size={14} />
            Add Photos
          </button>
          <input
            type="file"
            ref={inputRef}
            style={{ display: 'none' }}
            multiple
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={(e) => {
              handleSelectFiles(e.target.files, setNewFiles);
              e.target.value = '';
            }}
          />
        </div>

        {totalCount === 0 ? (
          <div
            onClick={() => inputRef.current?.click()}
            style={{
              border: '1.5px dashed #cbd5e1',
              borderRadius: '8px',
              padding: '20px',
              textAlign: 'center',
              background: '#f8fafc',
              cursor: 'pointer',
              transition: 'border-color 0.2s',
            }}
            onMouseOver={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
            onMouseOut={(e) => (e.currentTarget.style.borderColor = '#cbd5e1')}
          >
            <ImageIcon size={28} color="#94a3b8" style={{ margin: '0 auto 6px', display: 'block' }} />
            <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: '#475569' }}>
              Click or drag photos here to upload {title.toLowerCase()}
            </p>
            <small style={{ fontSize: '10px', color: '#94a3b8' }}>Supports multiple JPG, PNG, WebP images</small>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
              gap: '10px',
              marginTop: '8px',
            }}
          >
            {/* Existing uploaded photos */}
            {existingPhotos.map((photo, idx) => (
              <div
                key={photo.id || idx}
                style={{
                  position: 'relative',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  background: '#ffffff',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    height: '95px',
                    width: '100%',
                    backgroundColor: '#f1f5f9',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                  }}
                  onClick={() => fileAction(photo)}
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt={photo.originalName || 'Serial Photo'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div
                    style={{
                      display: 'none',
                      width: '100%',
                      height: '100%',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#f8fafc',
                      color: '#94a3b8',
                      fontSize: '10px',
                    }}
                  >
                    <ImageIcon size={20} />
                  </div>
                </div>

                <div style={{ padding: '5px 7px', background: '#fff', borderTop: '1px solid #f1f5f9' }}>
                  <span
                    style={{
                      display: 'block',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#1e293b',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={photo.originalName || 'Photo'}
                  >
                    {photo.originalName || `Photo #${idx + 1}`}
                  </span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                    <small style={{ fontSize: '9px', color: '#94a3b8' }}>
                      {photo.sizeBytes ? formatSize(photo.sizeBytes) : 'Saved'}
                    </small>
                    <div style={{ display: 'flex', gap: '3px' }}>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', color: '#0284c7' }}
                        title="Preview Photo"
                        onClick={() => fileAction(photo)}
                      >
                        <Eye size={12} />
                      </button>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', color: '#16a34a' }}
                        title="Download Photo"
                        onClick={() => fileAction(photo, true)}
                      >
                        <Download size={12} />
                      </button>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', color: '#dc2626' }}
                        title="Delete Photo"
                        onClick={() => setDeleting({ ...photo, label: `${title} Photo`, isPhoto: true })}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Staged new photos */}
            {newFiles.map((item, idx) => (
              <div
                key={`new-${idx}`}
                style={{
                  position: 'relative',
                  border: '1.5px solid #38bdf8',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  background: '#f0f9ff',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ height: '95px', width: '100%', position: 'relative', overflow: 'hidden' }}>
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: '4px',
                      left: '4px',
                      fontSize: '9px',
                      fontWeight: 700,
                      background: '#0284c7',
                      color: '#fff',
                      padding: '1px 5px',
                      borderRadius: '4px',
                    }}
                  >
                    New
                  </span>
                  <button
                    type="button"
                    onClick={() => removeNewFile(idx, newFiles, setNewFiles)}
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      background: 'rgba(239, 68, 68, 0.85)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '18px',
                      height: '18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                    title="Remove unsaved photo"
                  >
                    <X size={11} />
                  </button>
                </div>

                <div style={{ padding: '5px 7px', background: '#fff', borderTop: '1px solid #e0f2fe' }}>
                  <span
                    style={{
                      display: 'block',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#0369a1',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={item.name}
                  >
                    {item.name}
                  </span>
                  <small style={{ fontSize: '9px', color: '#64748b' }}>{formatSize(item.size)} (Unsaved)</small>
                </div>
              </div>
            ))}

            {/* Small add button card */}
            <div
              onClick={() => inputRef.current?.click()}
              style={{
                height: '135px',
                border: '1.5px dashed #cbd5e1',
                borderRadius: '6px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#f8fafc',
                cursor: 'pointer',
                gap: '4px',
                color: '#64748b',
                transition: 'all 0.2s',
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#0284c7';
                e.currentTarget.style.color = '#0284c7';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#cbd5e1';
                e.currentTarget.style.color = '#64748b';
              }}
            >
              <Plus size={20} />
              <span style={{ fontSize: '10px', fontWeight: 600 }}>Add More</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading installation details…
      </div>
    );
  }

  const doc = documents.work_completion_report;

  return (
    <form className="document-stage-form installation-stage-form" onSubmit={save}>
      <header>
        <Wrench />
        <div>
          <h3>Installation Management</h3>
          <p>Installer assignment, equipment serials, meter numbers & completion report</p>
        </div>
      </header>

      <div className="document-sequence">
        {/* Installer & Date Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Installer Assignment & Site Info</strong>
            <span>Select technician and schedule date</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <label>
              Assigned Installer
              <select
                value={form.installerId || ''}
                onChange={(e) => set('installerId', e.target.value ? Number(e.target.value) : '')}
                disabled={readOnly || isInstallerUser}
                style={isInstallerUser ? { backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#64748b' } : undefined}
                title={isInstallerUser ? "Installer selection is locked for Installer role" : undefined}
              >
                <option value="">Select Installer</option>
                {installers.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.phone || inst.legacy_unique_id || `ID: ${inst.id}`})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Installation Date
              <input
                type="date"
                className={fieldErrors.installationDate ? 'has-field-error' : ''}
                value={form.installationDate || ''}
                onChange={(e) => set('installationDate', e.target.value)}
                onBlur={(e) => validateSingleField('installationDate', e.target.value)}
              />
              <FieldError error={fieldErrors.installationDate} />
            </label>
            <label>
              DISCOM
              <input type="text" value={form.discomName || ''} readOnly title={form.discomName || 'Not available'} />
            </label>
            <label>
              Existing Installed Capacity (kWp) <span style={{ fontSize: '11px', fontWeight: 'normal', color: '#64748b' }}>(Optional - 0 or blank allowed)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                className={fieldErrors.existingInstalledCapacity ? 'has-field-error' : ''}
                value={form.existingInstalledCapacity ?? ''}
                onChange={(e) => set('existingInstalledCapacity', e.target.value)}
                onBlur={(e) => validateSingleField('existingInstalledCapacity', e.target.value)}
                placeholder="e.g. 0.00 (optional)"
              />
              <FieldError error={fieldErrors.existingInstalledCapacity} />
            </label>
          </div>
        </section>

        {/* GPS Location & Navigation Block */}
        <section className="document-form-block">
          <div className="document-block-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <strong>Site GPS Coordinates & Google Maps</strong>
              <span>Site location and map navigation</span>
            </div>
            {form.latitude && form.longitude ? (
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#0369a1', background: '#e0f2fe', padding: '4px 10px', borderRadius: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <MapPin size={13} />
                {form.latitude}, {form.longitude}
              </span>
            ) : null}
          </div>

          {form.latitude && form.longitude ? (
            <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="secondary-button"
                onClick={handleOpenGoogleMaps}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Open site pin on Google Maps"
              >
                <MapPin size={14} />
                View on Google Maps
                <ExternalLink size={12} style={{ opacity: 0.7 }} />
              </button>
            </div>
          ) : (
            <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '6px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin size={16} style={{ color: '#94a3b8', flexShrink: 0 }} />
              <span>Location coordinates have not been saved yet. You can set them in the Document stage.</span>
            </div>
          )}
        </section>

        {/* Meters & Serial Photos Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Meters & Meter Serial Photos</strong>
            <span>Net meter number, solar meter number and serial photo uploads</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <label>
              Net Meter No.
              <input
                type="text"
                maxLength="100"
                placeholder="e.g. NM-100234"
                value={form.netMeterNo || ''}
                onChange={(e) => set('netMeterNo', e.target.value)}
              />
            </label>

            <label>
              Solar Meter No.
              <input
                type="text"
                maxLength="100"
                placeholder="e.g. SM-500678"
                value={form.solarMeterNo || ''}
                onChange={(e) => set('solarMeterNo', e.target.value)}
              />
            </label>
          </div>

          {/* Meter Serial Photos Upload */}
          {renderMultiPhotoGallery({
            title: 'Meter Serial Photos',
            subtitle: 'Upload multiple photos of net meter and solar generation meter nameplates / serial numbers',
            categoryKey: 'meterSerialPhotos',
            existingPhotos: meterPhotos,
            newFiles: newMeterFiles,
            setNewFiles: setNewMeterFiles,
            inputRef: meterInputRef,
          })}
        </section>

        {/* Inverter Module Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Inverter Module Specifications</strong>
            <span>Manufacturer, capacity, quantity, and serial photos</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <label>
              Manufacturer
              <input
                type="text"
                maxLength="150"
                placeholder="e.g. Havells / Growatt"
                value={form.inverterManufacturer || ''}
                onChange={(e) => set('inverterManufacturer', e.target.value)}
              />
            </label>

            <label>
              Capacity (kW)
              <input
                type="number"
                min="0"
                step="0.01"
                className={fieldErrors.inverterCapacity ? 'has-field-error' : ''}
                placeholder="e.g. 3.3"
                value={form.inverterCapacity ?? ''}
                onChange={(e) => set('inverterCapacity', e.target.value)}
                onBlur={(e) => validateSingleField('inverterCapacity', e.target.value)}
              />
              <FieldError error={fieldErrors.inverterCapacity} />
            </label>

            <label>
              Quantity
              <input
                type="number"
                min="0"
                step="1"
                className={fieldErrors.inverterQuantity ? 'has-field-error' : ''}
                placeholder="e.g. 1"
                value={form.inverterQuantity ?? ''}
                onChange={(e) => set('inverterQuantity', e.target.value)}
                onBlur={(e) => validateSingleField('inverterQuantity', e.target.value)}
              />
              <FieldError error={fieldErrors.inverterQuantity} />
            </label>

            <label>
              Total Capacity (kW)
              <input type="text" readOnly value={totalInvCapacity} />
            </label>
          </div>
          {renderSerialPicker('Inverter', inverterSerials, selectedInverterSerialIds, setSelectedInverterSerialIds, Number(form.inverterQuantity || 0))}

          {/* Inverter Serial Photos Upload */}
          {renderMultiPhotoGallery({
            title: 'Inverter Serial Photos',
            subtitle: 'Upload multiple photos showing inverter serial barcodes, rating plate and stickers',
            categoryKey: 'inverterSerialPhotos',
            existingPhotos: inverterPhotos,
            newFiles: newInverterFiles,
            setNewFiles: setNewInverterFiles,
            inputRef: inverterInputRef,
          })}
        </section>

        {/* PV Module Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>PV Module Specifications</strong>
            <span>Solar panel specs, serial selection, and panel photos</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <label>
              Manufacturer
              <input
                type="text"
                maxLength="150"
                placeholder="e.g. Adani / Waaree"
                value={form.pvManufacturer || ''}
                onChange={(e) => set('pvManufacturer', e.target.value)}
              />
            </label>

            <label>
              Panel Capacity (Wp)
              <input
                type="number"
                min="0"
                step="0.01"
                className={fieldErrors.pvCapacity ? 'has-field-error' : ''}
                placeholder="e.g. 540"
                value={form.pvCapacity ?? ''}
                onChange={(e) => set('pvCapacity', e.target.value)}
                onBlur={(e) => validateSingleField('pvCapacity', e.target.value)}
              />
              <FieldError error={fieldErrors.pvCapacity} />
            </label>

            <label>
              Quantity
              <input
                type="number"
                min="0"
                step="1"
                className={fieldErrors.pvQuantity ? 'has-field-error' : ''}
                placeholder="e.g. 6"
                value={form.pvQuantity ?? ''}
                onChange={(e) => set('pvQuantity', e.target.value)}
                onBlur={(e) => validateSingleField('pvQuantity', e.target.value)}
              />
              <FieldError error={fieldErrors.pvQuantity} />
            </label>

            <label>
              Total Capacity (kWp)
              <input type="text" readOnly value={totalPvCapacity} />
            </label>
          </div>
          {renderSerialPicker('PV Module', pvSerials, selectedPvSerialIds, setSelectedPvSerialIds, Number(form.pvQuantity || 0))}

          {/* Panel Serial Photos Upload */}
          {renderMultiPhotoGallery({
            title: 'Solar Panel Serial Photos',
            subtitle: 'Upload multiple photos of PV module rear serial barcodes and nameplates',
            categoryKey: 'panelSerialPhotos',
            existingPhotos: panelPhotos,
            newFiles: newPanelFiles,
            setNewFiles: setNewPanelFiles,
            inputRef: panelInputRef,
          })}
        </section>

        {/* Installation evidence documents */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Installation Documents</strong>
            <span>Site evidence, DCR, PV certificate and signed completion report</span>
            <button type="button" className="application-generate-button" onClick={generateWorkCompletionReport} disabled={saving} title="Generate Work Completion Report">
              {saving ? <LoaderCircle className="spin" /> : <Sparkles />}<span>{documents.work_completion_report ? 'Regenerate Report' : 'Generate Report'}</span>
            </button>
          </div>
          <div className="document-slot-grid installation-document-grid">
            {renderDocumentSlot('Geo Tagged Photo', 'geo_tagged_photo', geoFile, setGeoFile, 'image/*')}
            {renderDocumentSlot('DCR', 'dcr_file', dcrFile, setDcrFile, '.pdf,.jpg,.jpeg,.png')}
            {renderDocumentSlot('Certificate PV Module', 'certificate_file', certificateFile, setCertificateFile, '.pdf,.jpg,.jpeg,.png')}
            {renderDocumentSlot('Work Completion Report', 'work_completion_report', file, setFile, '.pdf,.jpg,.jpeg,.png', true)}
          </div>
        </section>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {!readOnly && (<footer>
        <small>Supported formats: JPG, PNG, WebP for photos · PDF, DOC for reports</small>
        <button className="primary-button" disabled={saving}>
          {saving ? <LoaderCircle className="spin" /> : <Save />}
          {saving ? 'Saving…' : 'Save Installation Details'}
        </button>
      </footer>)}

      {deleting && (
        <Modal
          title={`Delete ${deleting.label || 'Installation Document'}?`}
          subtitle="The uploaded file will be permanently removed from this lead."
          onClose={() => !saving && setDeleting(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon">
              <AlertTriangle />
            </div>
            <div>
              <strong>{deleting.label || 'Installation Document'}</strong>
              <p>{deleting.originalName || deleting.name}</p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button type="button" className="secondary-button" onClick={() => setDeleting(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="danger-button" onClick={removeDoc} disabled={saving}>
              {saving ? <LoaderCircle className="spin" /> : <Trash2 />}
              {saving ? 'Deleting…' : 'Delete File'}
            </button>
          </footer>
        </Modal>
      )}
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </form>
  );
}
