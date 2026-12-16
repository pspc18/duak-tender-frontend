import { useEffect, useState } from 'react';
import { Check, LoaderCircle, MapPin, Phone, UserCheck, Users } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';
import HierarchyUserSelect from './HierarchyUserSelect';

export default function UpdateParentModal({ lead, onClose, onUpdated }) {
  const [dealers, setDealers] = useState([]);
  const [selectedId, setSelectedId] = useState(lead?.owner?.id ? String(lead.owner.id) : '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api('/leads/dealers-list');
        const list = (res.dealers || []).filter((d) => {
          const code = String(d.role_code || d.roleCode || '').toUpperCase();
          return code !== 'CLIENT' && code !== 'EMPLOYEE';
        });
        setDealers(list);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const selectedDealer = dealers.find((d) => String(d.id) === String(selectedId));
  const currentOwnerName = lead?.owner?.name || lead?.owner_name || 'Admin';
  const currentOwnerRole = lead?.owner?.roleName || lead?.owner_role_name || '';

  const save = async (e) => {
    e.preventDefault();
    if (!selectedId) return setError('Please select a parent dealer');
    setSaving(true);
    setError('');
    try {
      await api(`/leads/${lead.id}/parent`, {
        method: 'PUT',
        body: JSON.stringify({ parentId: Number(selectedId) }),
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
      title="Update Parent Dealer"
      subtitle={`Reassign parent channel partner for ${lead?.name || 'Lead'}`}
      onClose={() => !saving && onClose()}
      className="update-parent-modal"
      width="490px"
    >
      <form
        className="modal-body"
        onSubmit={save}
        style={{
          padding: '16px 18px 14px',
          overflow: 'visible',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {error && <div className="alert error" style={{ margin: 0, fontSize: '11px' }}>{error}</div>}

        {/* Current Parent Info Bar */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#475569',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <UserCheck size={14} style={{ color: '#64748b', flexShrink: 0 }} />
            <span>Current Parent:</span>
            <strong style={{ color: '#0f172a' }}>{currentOwnerName}</strong>
          </div>
          {currentOwnerRole && (
            <span
              style={{
                fontSize: '9.5px',
                fontWeight: 700,
                color: '#2563eb',
                backgroundColor: '#eff6ff',
                padding: '1px 6px',
                borderRadius: '3px',
                border: '1px solid #bfdbfe',
              }}
            >
              {currentOwnerRole}
            </span>
          )}
        </div>

        {/* New Parent Dealer Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Select New Parent Dealer</span>
            <span style={{ color: '#ef4444' }}>*</span>
          </label>

          {loading ? (
            <div style={{ fontSize: '11px', color: '#64748b', padding: '8px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <LoaderCircle size={14} className="spin" /> Loading dealers list...
            </div>
          ) : (
            <HierarchyUserSelect
              users={dealers}
              value={selectedId}
              onChange={(val) => {
                setSelectedId(val);
                setError('');
              }}
              placeholder="Search or select dealer by name, phone, role..."
              isActive={Boolean(selectedId)}
              excludeEmployees={true}
              showAllOption={false}
              triggerHeight="34px"
              triggerFontSize="11px"
            />
          )}
        </div>

        {/* Selected Dealer Summary Preview */}
        {selectedDealer && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderLeft: '4px solid #f59e0b',
              borderRadius: '6px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
              <Users size={14} style={{ color: '#d97706', flexShrink: 0 }} />
              <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>{selectedDealer.name}</strong>
              {(selectedDealer.role_name || selectedDealer.roleName) && (
                <span
                  style={{
                    fontSize: '9.5px',
                    padding: '1px 6px',
                    background: '#fef3c7',
                    border: '1px solid #fde68a',
                    borderRadius: '4px',
                    fontWeight: 700,
                    color: '#92400e',
                  }}
                >
                  {selectedDealer.role_name || selectedDealer.roleName}
                </span>
              )}
              {selectedDealer.firm_name && (
                <span style={{ fontSize: '11px', color: '#475569', fontWeight: 500 }}>
                  • {selectedDealer.firm_name}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '10.5px', color: '#64748b' }}>
              {selectedDealer.phone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Phone size={11} /> {selectedDealer.phone}
                </span>
              )}
              {(selectedDealer.district_name || selectedDealer.state_name) && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={11} />
                  {[selectedDealer.district_name, selectedDealer.state_name].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Modal Action Buttons */}
        <footer
          className="modal-actions"
          style={{
            margin: '6px -18px -14px',
            padding: '10px 18px',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
          }}
        >
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={saving || !selectedId}
            style={{ minWidth: '130px' }}
          >
            {saving ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}
            <span>{saving ? 'Saving...' : 'Save New Parent'}</span>
          </button>
        </footer>
      </form>
    </Modal>
  );
}
