import { useState } from "react";
import { Check, LoaderCircle, UserPlus, Users, X } from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";

export default function TicketAssignModal({ selectedIds = [], users = [], onClose, onAssigned }) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const filteredUsers = users.filter((u) =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.phone?.includes(search) ||
    u.role_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.legacy_unique_id?.toLowerCase().includes(search.toLowerCase())
  );

  const assign = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return setError("Please select a user to assign");
    setSaving(true);
    setError("");
    try {
      await api("/tickets/assign", {
        method: "POST",
        body: JSON.stringify({
          selectedIds: selectedIds.map(Number),
          userId: Number(selectedUserId),
        }),
      });
      onAssigned?.();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Assign Ticket(s)"
      subtitle={`Assign ${selectedIds.length} selected ticket(s) to a team member`}
      onClose={() => !saving && onClose()}
    >
      <form className="modal-body" onSubmit={assign}>
        {error && <div className="alert error">{error}</div>}

        <div style={{ display: "grid", gap: "10px", marginBottom: "14px" }}>
          <label style={{ display: "grid", gap: "3px" }}>
            <span>Search User</span>
            <input
              type="text"
              placeholder="Search by name, phone, role…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <label style={{ display: "grid", gap: "3px" }}>
            <span>Select Assignee <b style={{ color: "#ef4444" }}>*</b></span>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              required
            >
              <option value="">-- Choose User --</option>
              {filteredUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.phone || u.legacy_unique_id || `ID:${u.id}`}) - {u.role_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <footer className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-button" disabled={saving || !selectedUserId}>
            {saving ? <LoaderCircle className="spin" /> : <Check />}
            {saving ? "Assigning…" : "Assign Ticket(s)"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
