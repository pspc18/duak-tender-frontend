import { useEffect, useState } from "react";
import { Check, LoaderCircle, MapPin, Phone, ShieldCheck, Users } from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";
import HierarchyUserSelect from "./HierarchyUserSelect";

export default function BulkAssignOwnerModal({ leadIds = [], onClose, onAssigned }) {
  const [dealers, setDealers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    api("/leads/dealers-list")
      .then((res) => {
        if (!mounted) return;
        const list = (res.dealers || []).filter((d) => {
          const code = String(d.role_code || d.roleCode || "").toUpperCase();
          return code !== "CLIENT" && code !== "EMPLOYEE";
        });
        setDealers(list);
      })
      .catch((e) => {
        if (mounted) setError(e.message || "Failed to load channel partners list");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedDealer = dealers.find((d) => String(d.id) === String(selectedId));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedId) {
      return setError("Please select a new lead owner / channel partner");
    }
    setSaving(true);
    setError("");
    try {
      const res = await api("/leads/bulk-assign-owner", {
        method: "POST",
        body: JSON.stringify({
          leadIds,
          leadOwnerId: Number(selectedId),
          note: note.trim() || undefined,
        }),
      });
      onAssigned?.(res.message);
      onClose();
    } catch (e) {
      setError(e.message || "Failed to update lead owner for selected leads");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Assign Lead Owner"
      subtitle={`Reassign parent channel partner / lead owner for ${leadIds.length} selected lead(s)`}
      onClose={() => !saving && onClose()}
      className="update-parent-modal"
      width="490px"
    >
      <form
        className="modal-body"
        onSubmit={handleSave}
        style={{
          padding: "16px 18px 14px",
          overflow: "visible",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        {error && <div className="alert error" style={{ margin: 0, fontSize: "11px" }}>{error}</div>}

        {/* Selected Leads Count Notice */}
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "6px",
            padding: "8px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "11px",
            color: "#166534",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <ShieldCheck size={14} style={{ color: "#16a34a", flexShrink: 0 }} />
            <span>Target Leads Selected:</span>
            <strong>{leadIds.length} leads</strong>
          </div>
          <span style={{ fontSize: "10px", color: "#15803d", fontWeight: 700, background: "#dcfce7", padding: "2px 7px", borderRadius: "4px" }}>
            Bulk Action
          </span>
        </div>

        {/* New Owner Selector */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <label style={{ fontSize: "11.5px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "4px" }}>
            <span>Select New Lead Owner</span>
            <span style={{ color: "#ef4444" }}>*</span>
          </label>

          {loading ? (
            <div style={{ fontSize: "11px", color: "#64748b", padding: "8px 0", display: "flex", alignItems: "center", gap: "6px" }}>
              <LoaderCircle size={14} className="spin" /> Loading dealers list...
            </div>
          ) : (
            <HierarchyUserSelect
              users={dealers}
              value={selectedId}
              onChange={(val) => {
                setSelectedId(val);
                setError("");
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
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #f59e0b",
              borderRadius: "6px",
              padding: "10px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
              <Users size={14} style={{ color: "#d97706", flexShrink: 0 }} />
              <strong style={{ fontSize: "12.5px", color: "#0f172a" }}>{selectedDealer.name}</strong>
              {(selectedDealer.role_name || selectedDealer.roleName) && (
                <span
                  style={{
                    fontSize: "9.5px",
                    padding: "1px 6px",
                    background: "#fef3c7",
                    border: "1px solid #fde68a",
                    borderRadius: "4px",
                    fontWeight: 700,
                    color: "#92400e",
                  }}
                >
                  {selectedDealer.role_name || selectedDealer.roleName}
                </span>
              )}
              {selectedDealer.firm_name && (
                <span style={{ fontSize: "11px", color: "#475569", fontWeight: 500 }}>
                  • {selectedDealer.firm_name}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", fontSize: "10.5px", color: "#64748b" }}>
              {selectedDealer.phone && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Phone size={11} /> {selectedDealer.phone}
                </span>
              )}
              {(selectedDealer.district_name || selectedDealer.state_name) && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <MapPin size={11} />
                  {[selectedDealer.district_name, selectedDealer.state_name].filter(Boolean).join(", ")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Optional remarks / note */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "11px", fontWeight: 700, color: "#334155" }}>
            Reassignment Reason / Note <span style={{ fontWeight: 400, color: "#64748b" }}>(Optional)</span>
          </label>
          <textarea
            rows="2"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason for reassigning owner to selected leads…"
            maxLength="500"
            disabled={saving}
            style={{
              width: "100%",
              padding: "6px 8px",
              borderRadius: "4px",
              border: "1px solid #cbd5e1",
              fontSize: "11px",
              resize: "vertical",
            }}
          />
        </div>

        {/* Modal Actions Footer */}
        <footer
          className="modal-actions"
          style={{
            margin: "6px -18px -14px",
            padding: "10px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
            display: "flex",
            justifyContent: "flex-end",
            gap: "8px",
          }}
        >
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={saving || !selectedId || loading}
            style={{ minWidth: "160px" }}
          >
            {saving ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}
            <span>{saving ? "Updating..." : `Save New Owner (${leadIds.length})`}</span>
          </button>
        </footer>
      </form>
    </Modal>
  );
}
