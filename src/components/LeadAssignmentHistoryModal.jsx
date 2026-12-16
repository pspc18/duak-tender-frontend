import { useEffect, useState } from "react";
import { History, LoaderCircle, UserCheck, Clock } from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";

const formatDateTime = (value) => {
  if (!value) return "—";
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):?(\d{2})?/);
  if (m) return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`;
  return value;
};

export default function LeadAssignmentHistoryModal({ lead, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let mounted = true;
    api(`/leads/${lead.id}/assignment-history`)
      .then((res) => {
        if (!mounted) return;
        setHistory(res.history || []);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load assignment history");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [lead.id]);

  return (
    <Modal
      title="Assignment History"
      subtitle={`Historic assignment logs for ${lead.name}`}
      onClose={onClose}
    >
      <div className="modal-body">
        {error && <div className="alert error" style={{ marginBottom: "12px" }}>{error}</div>}

        {loading ? (
          <div className="table-empty" style={{ padding: "24px 0" }}>
            <LoaderCircle className="spin" />
            <span>Loading assignment logs…</span>
          </div>
        ) : history.length === 0 ? (
          <div className="table-empty" style={{ padding: "24px 0", color: "var(--muted)" }}>
            <History size={28} style={{ opacity: 0.5, marginBottom: "8px" }} />
            <p style={{ margin: 0, fontSize: "12px" }}>No past assignment records found for this lead.</p>
            <small style={{ fontSize: "10.5px", color: "var(--muted)", marginTop: "4px" }}>
              Assignments made via the Lead List will be recorded here.
            </small>
          </div>
        ) : (
          <div
            className="assignment-timeline"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              maxHeight: "360px",
              overflowY: "auto",
              paddingRight: "4px",
            }}
          >
            {history.map((item, idx) => (
              <div
                key={item.id}
                style={{
                  background: idx === 0 ? "#f8fafc" : "#ffffff",
                  border: idx === 0 ? "1px solid #cbd5e1" : "1px solid var(--line)",
                  borderRadius: "2px",
                  padding: "10px 12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "6px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <UserCheck size={14} style={{ color: "#0284c7" }} />
                    <strong style={{ fontSize: "12px", color: "var(--text)" }}>
                      {item.assigned_to_name}
                    </strong>
                    <span
                      style={{
                        background: "#e0f2fe",
                        color: "#0369a1",
                        fontSize: "9px",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: "2px",
                        textTransform: "uppercase",
                      }}
                    >
                      {item.assigned_to_role_name}
                    </span>
                    {idx === 0 && (
                      <span
                        style={{
                          background: "#ecfdf5",
                          color: "#065f46",
                          fontSize: "8.5px",
                          fontWeight: 800,
                          padding: "1px 5px",
                          borderRadius: "2px",
                        }}
                      >
                        Current
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      color: "var(--muted)",
                      fontSize: "10.5px",
                    }}
                  >
                    <Clock size={11} />
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: "11px",
                    color: "#475569",
                    marginBottom: "4px",
                    lineHeight: "1.4",
                  }}
                >
                  {item.previous_assigned_to_name ? (
                    <span>
                      Reassigned from <b>{item.previous_assigned_to_name}</b> (
                      {item.previous_assigned_to_role_name || "User"}) by <b>{item.assigned_by_name}</b>
                    </span>
                  ) : (
                    <span>
                      Assigned by <b>{item.assigned_by_name}</b>
                    </span>
                  )}
                  {item.assigned_to_phone && (
                    <span style={{ marginLeft: "8px", color: "var(--muted)" }}>
                      · Ph: {item.assigned_to_phone}
                    </span>
                  )}
                </div>

                {item.note && (
                  <div
                    style={{
                      background: "#f1f5f9",
                      padding: "6px 8px",
                      borderRadius: "2px",
                      fontSize: "10.5px",
                      color: "#334155",
                      fontStyle: "italic",
                      marginTop: "6px",
                      borderLeft: "2px solid #94a3b8",
                    }}
                  >
                    "{item.note}"
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <footer className="modal-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
          >
            Close
          </button>
        </footer>
      </div>
    </Modal>
  );
}
