import { useState } from 'react';
import { LoaderCircle, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';

export default function ReactivateModal({ lead, onClose, onUpdated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const execute = async () => {
    setSaving(true);
    setError('');
    try {
      await api(`/leads/${lead.id}/reactivate`, { method: 'PUT' });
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
      title="Reactivate Lead?"
      subtitle={`Restore ${lead.name} (${lead.phone}) to active workflow`}
      onClose={() => !saving && onClose()}
    >
      <div className="modal-body">
        {error && <div className="alert error">{error}</div>}

        <p style={{ margin: '0 0 14px', fontSize: '10px', color: '#334155' }}>
          This will restore the lead from Lost status back into the active pipeline and open lifecycle state.
        </p>

        <footer className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="primary-button" onClick={execute} disabled={saving}>
            {saving ? <LoaderCircle className="spin" /> : <RotateCcw />}
            {saving ? 'Reactivating…' : 'Yes, Reactivate Lead'}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
