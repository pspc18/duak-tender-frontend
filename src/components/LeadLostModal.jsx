import { useState } from 'react';
import { AlertTriangle, LoaderCircle, X } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';

export default function LeadLostModal({ lead, onClose, onUpdated }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) return setError('Please specify why this lead was lost');
    setSaving(true);
    setError('');
    try {
      await api(`/leads/${lead.id}/lost`, {
        method: 'PUT',
        body: JSON.stringify({ reason }),
      });
      onUpdated?.();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Mark Lead as Lost"
      subtitle={`Customer: ${lead.name} (${lead.phone})`}
      onClose={() => !saving && onClose()}
    >
      <form className="modal-body" onSubmit={submit}>
        {error && <div className="alert error">{error}</div>}

        <div style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          padding: '8px 10px',
          background: '#fff1f2',
          borderRadius: '2px',
          border: '1px solid #fecdd3',
          marginBottom: '10px',
        }}>
          <AlertTriangle style={{ width: '16px', height: '16px', color: '#e11d48', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: '10px', color: '#9f1239' }}>
            Marking as Lost will close this lead in the workflow pipeline.
          </p>
        </div>

        <label style={{ display: 'grid', gap: '4px', marginBottom: '14px' }}>
          <span>Loss Reason / Remarks <b style={{ color: '#ef4444' }}>*</b></span>
          <textarea
            rows="3"
            placeholder="e.g. Customer cancelled, high budget, competitor chosen…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </label>

        <footer className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="danger-button" disabled={saving || !reason.trim()}>
            {saving ? <LoaderCircle className="spin" /> : <X />}
            {saving ? 'Closing…' : 'Mark as Lost'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
