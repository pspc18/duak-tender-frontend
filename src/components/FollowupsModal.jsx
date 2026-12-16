import { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarCheck,
  Check,
  Clock,
  History,
  LoaderCircle,
  Mail,
  MessageSquare,
  PhoneCall,
  Plus,
  Save,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';
import { formatIndianDateTime, fromDateTimeLocalToUtcIso } from '../utils/dateTime';

const typeIcons = {
  note: MessageSquare,
  call: PhoneCall,
  meeting: Users,
  email: Mail,
  status_change: History,
};

const typeColors = {
  note: '#3b82f6',
  call: '#10b981',
  meeting: '#8b5cf6',
  email: '#f59e0b',
  status_change: '#64748b',
};

export default function FollowupsModal({ lead, onClose, onUpdated }) {
  const [followups, setFollowups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    type: 'call',
    title: '',
    notes: '',
    nextFollowupAt: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api(`/leads/${lead.id}/followups`);
      setFollowups(res.followups || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [lead.id]);

  const submitFollowup = async (e) => {
    e.preventDefault();
    if (!form.notes.trim()) return setError('Please enter follow-up notes');
    setSaving(true);
    setError('');
    try {
      await api(`/leads/${lead.id}/followups`, {
        method: 'POST',
        body: JSON.stringify({
          type: form.type,
          title: form.title || null,
          notes: form.notes,
          nextFollowupAt: fromDateTimeLocalToUtcIso(form.nextFollowupAt),
        }),
      });
      setForm({ type: 'call', title: '', notes: '', nextFollowupAt: '' });
      setShowAdd(false);
      await load();
      onUpdated?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Follow-up History & Activity"
      subtitle={`Customer: ${lead.name} · Phone: ${lead.phone}`}
      onClose={onClose}
      wide={true}
    >
      <div className="modal-body">
        {error && <div className="alert error">{error}</div>}

        {/* Action Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <span style={{ fontSize: '10px', fontWeight: 800, color: '#334155' }}>
            {followups.length} Activity Log(s)
          </span>
          <button
            type="button"
            className={showAdd ? 'secondary-button' : 'primary-button'}
            onClick={() => setShowAdd(!showAdd)}
            style={{ minHeight: '26px', padding: '0 8px', fontSize: '9px' }}
          >
            {showAdd ? <X /> : <Plus />}
            {showAdd ? 'Cancel' : 'Add Follow-up'}
          </button>
        </div>

        {/* Add Follow-up Sub-form */}
        {showAdd && (
          <form onSubmit={submitFollowup} style={{ background: '#f8fafc', border: '1px solid #d8dee8', borderRadius: '3px', padding: '10px 12px', display: 'grid', gap: '8px', marginBottom: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={{ display: 'grid', gap: '3px' }}>
                <span>Interaction Type</span>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="call">Phone Call</option>
                  <option value="meeting">In-Person Meeting</option>
                  <option value="note">Internal Note</option>
                  <option value="email">Email</option>
                </select>
              </label>

              <label style={{ display: 'grid', gap: '3px' }}>
                <span>Next Follow-up Date & Time</span>
                <input
                  type="datetime-local"
                  value={form.nextFollowupAt}
                  onChange={(e) => setForm({ ...form, nextFollowupAt: e.target.value })}
                />
              </label>
            </div>

            <label style={{ display: 'grid', gap: '3px' }}>
              <span>Subject / Title</span>
              <input
                type="text"
                placeholder="e.g. Discussed quotation, loan process"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>

            <label style={{ display: 'grid', gap: '3px' }}>
              <span>Discussion Remarks <b style={{ color: '#ef4444' }}>*</b></span>
              <textarea
                rows="2"
                placeholder="Enter call notes or next action steps…"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                required
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? <LoaderCircle className="spin" /> : <Save />}
                {saving ? 'Saving…' : 'Save Follow-up'}
              </button>
            </div>
          </form>
        )}

        {/* Timeline List */}
        <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'grid', gap: '6px', paddingRight: '2px', marginBottom: '12px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '10px' }}>
              <LoaderCircle className="spin" style={{ margin: '0 auto 6px' }} />
              Loading history…
            </div>
          ) : followups.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '10px' }}>
              No follow-ups recorded yet. Click "Add Follow-up" to record an activity.
            </div>
          ) : (
            followups.map((item) => {
              const IconComp = typeIcons[item.type] || MessageSquare;
              const color = typeColors[item.type] || '#3b82f6';
              return (
                <div
                  key={item.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e2e8f0',
                    borderLeft: `3px solid ${color}`,
                    borderRadius: '2px',
                    padding: '7px 9px',
                    display: 'grid',
                    gap: '3px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <IconComp style={{ width: '12px', height: '12px', color }} />
                      <strong style={{ fontSize: '10px', color: '#1e293b' }}>
                        {item.title || item.type.toUpperCase()}
                      </strong>
                    </div>
                    <time style={{ fontSize: '8px', color: '#64748b' }}>
                      {formatIndianDateTime(item.created_at)}
                    </time>
                  </div>

                  <p style={{ margin: 0, fontSize: '9.5px', color: '#334155', whiteSpace: 'pre-wrap' }}>
                    {item.notes}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '8px', color: '#94a3b8', borderTop: '1px dashed #f1f5f9', paddingTop: '3px' }}>
                    <span>By: <b style={{ color: '#475569' }}>{item.user_name}</b> ({item.user_role})</span>
                    {item.next_followup_at && (
                      <span style={{ color: '#d97706', fontWeight: 700 }}>
                        <Clock style={{ width: '9px', height: '9px', display: 'inline', marginRight: '2px' }} />
                        Next: {formatIndianDateTime(item.next_followup_at)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <footer className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </Modal>
  );
}
