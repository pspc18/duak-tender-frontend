import { useState } from 'react';
import { Check, LoaderCircle, RotateCcw, Send, UserCheck, UserMinus } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';

export default function ConvertClientModal({ lead, isClient, requestOnly = false, onClose, onUpdated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const execute = async () => {
    setSaving(true); setError('');
    try {
      if (requestOnly) await api(`/leads/${lead.id}/conversion-request`, { method: 'POST', body: JSON.stringify({ note }) });
      else if (isClient) await api(`/leads/${lead.id}/revert-lead`, { method: 'POST', body: JSON.stringify({ reason: note }) });
      else await api(`/leads/${lead.id}/convert-client`, { method: 'POST' });
      onUpdated?.(); onClose();
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const needsNote = isClient || requestOnly;
  return <Modal title={requestOnly ? 'Request Client Conversion' : isClient ? 'Revert Client to Lead?' : 'Convert Lead to Client?'} subtitle={`Customer: ${lead.name} (${lead.phone})`} onClose={() => !saving && onClose()}>
    <div className="modal-body">
      {error && <div className="alert error">{error}</div>}
      <div className={`workflow-conversion-notice ${isClient ? 'warning' : 'success'}`}>
        {isClient ? <UserMinus /> : <UserCheck />}
        <p>{requestOnly ? 'Your request will be sent to an administrator for review and approval.' : isClient ? 'This will revert the active client back to lead status.' : 'This will create or connect the official Client account and approve the conversion.'}</p>
      </div>
      {needsNote && <label className="workflow-modal-field">
        <span>{isClient ? 'Revert Reason' : 'Request Note'} <b>*</b></span>
        <textarea rows="3" maxLength="500" value={note} onChange={(event) => setNote(event.target.value)} placeholder={isClient ? 'Enter why this client should be reverted…' : 'Add a note for the approving administrator…'} />
        <small>{note.trim().length}/500 · minimum 5 characters</small>
      </label>}
      <footer className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="button" className={isClient ? 'secondary-button' : 'primary-button'} onClick={execute} disabled={saving || (needsNote && note.trim().length < 5)}>
          {saving ? <LoaderCircle className="spin" /> : requestOnly ? <Send /> : isClient ? <RotateCcw /> : <Check />}
          {saving ? 'Processing…' : requestOnly ? 'Submit Request' : isClient ? 'Yes, Revert to Lead' : 'Yes, Convert to Client'}
        </button>
      </footer>
    </div>
  </Modal>;
}
