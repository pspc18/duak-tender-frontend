import { useEffect, useState } from "react";
import { Check, LoaderCircle, UserCheck } from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";

export default function AssignSupervisorModal({ leadIds = [], onClose, onAssigned }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [supervisors, setSupervisors] = useState([]);
  const [selectedSupervisorId, setSelectedSupervisorId] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let mounted = true;
    api("/leads/assignable-supervisors")
      .then((res) => {
        if (!mounted) return;
        const sups = res.supervisors || [];
        setSupervisors(sups);
        if (sups.length > 0) {
          setSelectedSupervisorId(String(sups[0].id));
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load supervisors");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedSupervisorId) {
      setError("Please select an active supervisor to assign");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api("/leads/bulk-assign-supervisor", {
        method: "POST",
        body: JSON.stringify({
          leadIds,
          supervisorId: Number(selectedSupervisorId),
          note: note.trim() || undefined,
        }),
      });
      onAssigned(res.message);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to assign supervisor");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Assign Supervisor"
      subtitle={`Assign ${leadIds.length} selected lead(s) to a Supervisor`}
      onClose={() => !saving && onClose()}
    >
      <form className="modal-body" onSubmit={handleAssign}>
        {error && <div className="alert error" style={{ marginBottom: "12px" }}>{error}</div>}

        {loading ? (
          <div className="table-empty" style={{ padding: "20px 0" }}>
            <LoaderCircle className="spin" />
            <span>Loading supervisors…</span>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "14px", marginBottom: "4px" }}>
            <label style={{ display: "grid", gap: "5px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700 }}>
                Select Supervisor <b style={{ color: "#ef4444" }}>*</b>
              </span>
              <select
                value={selectedSupervisorId}
                onChange={(e) => setSelectedSupervisorId(e.target.value)}
                disabled={saving || supervisors.length === 0}
                required
              >
                {supervisors.length === 0 ? (
                  <option value="">-- No active Supervisors found --</option>
                ) : (
                  supervisors.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} {u.phone ? `· ${u.phone}` : ""}
                    </option>
                  ))
                )}
              </select>
              {supervisors.length === 0 && (
                <small style={{ color: "var(--muted)", fontSize: "10.5px" }}>
                  Please create a Supervisor in User Management first.
                </small>
              )}
            </label>

            <label style={{ display: "grid", gap: "5px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700 }}>
                Assignment Note / Remarks <small style={{ fontWeight: 400, color: "var(--muted)" }}>(Optional)</small>
              </span>
              <textarea
                rows="3"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Instructions or notes for the supervisor…"
                maxLength="500"
                disabled={saving}
              />
            </label>
          </div>
        )}

        <footer className="modal-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={saving || !selectedSupervisorId || loading}
          >
            {saving ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}
            {saving ? "Assigning…" : `Confirm Assign (${leadIds.length} leads)`}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
