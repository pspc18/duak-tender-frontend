import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  Truck,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { fetchDocumentBlob, downloadBlob } from '../utils/documentViewer';
import DocumentPreviewModal from './DocumentPreviewModal';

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

export default function DiscomStageForm({ leadId, readOnly = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api(`/leads/${leadId}/discom-stage`);
      setData(res);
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

  if (loading) {
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading DISCOM & dispatch verification details…
      </div>
    );
  }

  const lead = data?.lead || {};
  const checklist = data?.checklist || [];
  const uploadedCount = checklist.filter((item) => item.doc && item.doc.available).length;

  return (
    <div className="document-stage-form discom-stage-form">
      <header>
        <Truck />
        <div>
          <h3>DISCOM & Material Dispatch</h3>
          <p>Pre-dispatch document checklist & utility connection details</p>
        </div>
      </header>

      <div className="document-sequence">
        {/* DISCOM Details Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>DISCOM Connection Details</strong>
            <span>Utility provider and consumer numbers</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <label>
              DISCOM Name
              <input type="text" readOnly value={lead.discom_name || lead.discom_short_name || 'Not assigned'} />
            </label>
            <label>
              Consumer No. (K No)
              <input type="text" readOnly value={lead.consumer_no || '-'} />
            </label>
            <label>
              Application Number
              <input type="text" readOnly value={lead.application_number || '-'} />
            </label>
            <label>
              DISCOM User ID
              <input type="text" readOnly value={lead.discom_user_id || '-'} />
            </label>
            <label>
              Sanctioned Load (kW)
              <input type="text" readOnly value={lead.sanctioned_load || '-'} />
            </label>
            <label>
              Applied Capacity (kWp)
              <input type="text" readOnly value={lead.applied_capacity || lead.support_capacity || '-'} />
            </label>
            <label style={{ gridColumn: 'span 2' }}>
              Sub-Division
              <input type="text" readOnly value={lead.sub_division || '-'} />
            </label>
          </div>
        </section>

        {/* Pre-Dispatch Document Checklist Block */}
        <section className="document-form-block">
          <div className="document-block-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Pre-Dispatch Document Verification</strong>
              <span>Checklist of required documentation</span>
            </div>
            <span style={{ fontSize: '8px', fontWeight: 700, color: '#155faa' }}>
              {uploadedCount} of {checklist.length} verified
            </span>
          </div>

          <div style={{ display: 'grid', gap: '6px' }}>
            {checklist.map((item) => {
              const doc = item.doc;
              const hasFile = doc && doc.available;
              return (
                <div
                  key={item.key}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '170px 1fr auto',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 8px',
                    background: hasFile ? '#f5faff' : '#fff',
                    border: hasFile ? '1px solid #91b6e8' : '1px solid #e2e8f0',
                    borderLeft: hasFile ? '3px solid #1b67b3' : '3px solid #cbd5e1',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    {hasFile ? (
                      <CheckCircle2 style={{ width: '13px', height: '13px', color: '#15803d', flexShrink: 0 }} />
                    ) : (
                      <Clock style={{ width: '13px', height: '13px', color: '#eab308', flexShrink: 0 }} />
                    )}
                    <strong style={{ fontSize: '9px', color: '#334155' }}>{item.label}</strong>
                  </div>

                  <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {hasFile ? (
                      <span style={{ fontSize: '8px', color: '#475569' }}>
                        {doc.originalName} ({formatSize(doc.sizeBytes)}) · {formatDate(doc.uploadedAt)}
                      </span>
                    ) : (
                      <span style={{ fontSize: '8px', color: 'var(--muted)', fontStyle: 'italic' }}>
                        Pending in previous stage
                      </span>
                    )}
                  </div>

                  {hasFile && (
                    <div className="document-actions" style={{ position: 'static', margin: 0 }}>
                      <button type="button" title="Preview" onClick={() => fileAction(doc)}>
                        <Eye style={{ width: '11px', height: '11px' }} />
                      </button>
                      <button type="button" title="Download" onClick={() => fileAction(doc, true)}>
                        <Download style={{ width: '11px', height: '11px' }} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {error && <div className="alert error">{error}</div>}

      <footer>
        <small>Verify application documents before dispatching physical inventory to site</small>
      </footer>
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </div>
  );
}
