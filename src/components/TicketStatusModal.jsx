import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  History,
  LoaderCircle,
} from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";
import { formatIndianDateTime, toDateTimeLocalInput, fromDateTimeLocalToUtcIso } from "../utils/dateTime";

export default function TicketStatusModal({ ticket, statuses = [], readOnly = false, onClose, onUpdated }) {
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    newStatus: ticket.statusId || statuses[0]?.id || 1,
    newNotes: "",
    nextFollowUp: toDateTimeLocalInput(ticket.nextFollowUp),
  });

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await api(`/tickets/${ticket.id}/history`);
      setHistory(res.history || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [ticket.id]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.newNotes.trim()) {
      return setError("Please enter status update notes/remarks");
    }
    setSaving(true);
    setError("");
    try {
      await api(`/tickets/${ticket.id}/status`, {
        method: "PUT",
        body: JSON.stringify({
          newStatus: Number(form.newStatus),
          newNotes: form.newNotes,
          nextFollowUp: fromDateTimeLocalToUtcIso(form.nextFollowUp),
        }),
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
      title={readOnly ? "Ticket History" : "Update Ticket Status"}
      subtitle={`Ticket: ${ticket.ticketNumber} · Client: ${ticket.clientName || "N/A"}`}
      onClose={() => !saving && onClose()}
      wide={true}
    >
      <div className="modal-body" style={{ padding: "14px" }}>
        {error && <div className="alert error">{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: readOnly ? "1fr" : "1.15fr 0.85fr", gap: "16px", alignItems: "start" }}>
          {/* Left Form */}
          {!readOnly && <form onSubmit={save} style={{ display: "grid", gap: "10px" }}>
            <label style={{ display: "grid", gap: "3px" }}>
              <span>Ticket Number</span>
              <input
                type="text"
                value={ticket.ticketNumber}
                readOnly
                style={{ background: "#f1f5f9", fontWeight: 700, color: "#1e293b" }}
              />
            </label>

            <label style={{ display: "grid", gap: "3px" }}>
              <span>Ticket Status <b style={{ color: "#ef4444" }}>*</b></span>
              <select
                value={form.newStatus}
                onChange={(e) => setForm({ ...form, newStatus: Number(e.target.value) })}
                required
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: "3px" }}>
              <span>Notes / Remarks <b style={{ color: "#ef4444" }}>*</b></span>
              <textarea
                rows="3"
                placeholder="Enter details of action taken or customer discussion…"
                value={form.newNotes}
                onChange={(e) => setForm({ ...form, newNotes: e.target.value })}
                required
              />
            </label>

            <label style={{ display: "grid", gap: "3px" }}>
              <span>Next Follow Up (Date & Time)</span>
              <input
                type="datetime-local"
                value={form.nextFollowUp}
                onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? <LoaderCircle className="spin" /> : <Check />}
                {saving ? "Saving…" : "Save Status"}
              </button>
            </div>
          </form>}

          {/* Right History Timeline */}
          <div style={{
            borderLeft: readOnly ? "none" : "1px solid var(--line)",
            paddingLeft: readOnly ? 0 : "14px",
            display: "grid",
            gap: "8px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", borderBottom: "1px solid var(--line)", paddingBottom: "6px" }}>
              <History style={{ width: "13px", height: "13px", color: "var(--blue)" }} />
              <strong style={{ fontSize: "11px", color: "#1e293b" }}>Ticket History</strong>
              <span style={{ fontSize: "9px", color: "#64748b", marginLeft: "auto" }}>
                {history.length} Log(s)
              </span>
            </div>

            <div style={{ maxHeight: "320px", overflowY: "auto", display: "grid", gap: "6px", paddingRight: "2px" }}>
              {loadingHistory ? (
                <div style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "10px" }}>
                  <LoaderCircle className="spin" style={{ margin: "0 auto 6px" }} />
                  Loading history…
                </div>
              ) : history.length === 0 ? (
                <p style={{ textAlign: "center", padding: "30px", color: "#94a3b8", fontSize: "10px", margin: 0 }}>
                  No previous update history recorded.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderLeft: `3px solid ${item.newStatusColor || "#007bff"}`,
                      borderRadius: "2px",
                      padding: "7px 9px",
                      display: "grid",
                      gap: "3px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span
                        style={{
                          fontSize: "8px",
                          fontWeight: 800,
                          padding: "1px 5px",
                          borderRadius: "2px",
                          background: item.newStatusColor || "#007bff",
                          color: "#fff",
                        }}
                      >
                        {item.newStatusName || "Status Update"}
                      </span>
                      <time style={{ fontSize: "8px", color: "#64748b" }}>
                        {formatIndianDateTime(item.createdAt)}
                      </time>
                    </div>

                    <p style={{ margin: 0, fontSize: "9.5px", color: "#334155", whiteSpace: "pre-wrap" }}>
                      {item.newNotes || "No notes"}
                    </p>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "8px", color: "#94a3b8", borderTop: "1px dashed #e2e8f0", paddingTop: "3px" }}>
                      <span>By: <b style={{ color: "#475569" }}>{item.updatedByName || "System"}</b> ({item.updatedByRole || "Admin"})</span>
                      {item.nextFollowUp && (
                        <span style={{ color: "#d97706", fontWeight: 700 }}>
                          <Clock style={{ width: "8px", height: "8px", display: "inline", marginRight: "2px" }} />
                          Next: {formatIndianDateTime(item.nextFollowUp)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
