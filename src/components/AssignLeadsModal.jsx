import { useEffect, useMemo, useState } from "react";
import { Check, LoaderCircle, Search, X } from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";

export default function AssignLeadsModal({ leadIds = [], onClose, onAssigned }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({ roles: [], users: [] });
  const [selectedRoleId, setSelectedRoleId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    let mounted = true;
    api("/leads/assignable-users")
      .then((res) => {
        if (!mounted) return;
        setData({
          roles: Array.isArray(res?.roles) ? res.roles : [],
          users: Array.isArray(res?.users) ? res.users : [],
        });
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load assignable users");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const roleCounts = useMemo(() => {
    const counts = {};
    for (const u of data.users) {
      const rid = String(u.role_id);
      counts[rid] = (counts[rid] || 0) + 1;
    }
    return counts;
  }, [data.users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      if (selectedRoleId !== "all" && String(u.role_id) !== String(selectedRoleId)) {
        return false;
      }
      if (!q) return true;
      return (
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.phone || "").toLowerCase().includes(q) ||
        String(u.role_name || "").toLowerCase().includes(q)
      );
    });
  }, [data.users, selectedRoleId, searchQuery]);

  const selectedSet = useMemo(() => new Set(selectedUserIds.map(String)), [selectedUserIds]);

  const selectedUsers = useMemo(() => {
    return data.users.filter((u) => selectedSet.has(String(u.id)));
  }, [data.users, selectedSet]);

  const toggleUser = (userId) => {
    const key = String(userId);
    setSelectedUserIds((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]
    );
  };

  const allFilteredSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => selectedSet.has(String(u.id)));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const visibleKeys = new Set(filteredUsers.map((u) => String(u.id)));
      setSelectedUserIds((prev) => prev.filter((id) => !visibleKeys.has(id)));
    } else {
      const next = new Set(selectedUserIds.map(String));
      for (const u of filteredUsers) next.add(String(u.id));
      setSelectedUserIds(Array.from(next));
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (selectedUserIds.length === 0) {
      setError("Please select at least one user to assign");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api("/leads/bulk-assign", {
        method: "POST",
        body: JSON.stringify({
          leadIds,
          assignedToIds: selectedUserIds.map(Number),
          note: note.trim() || undefined,
        }),
      });
      onAssigned(res.message);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to assign leads");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Assign Lead(s) — Multi-Level"
      subtitle={`Assign ${leadIds.length} selected lead(s) across hierarchy members (Circle → Division → Sub Division → Feeder)`}
      onClose={() => !saving && onClose()}
    >
      <form className="modal-body" onSubmit={handleAssign}>
        {error && <div className="alert error" style={{ marginBottom: "12px" }}>{error}</div>}

        {loading ? (
          <div className="table-empty" style={{ padding: "20px 0" }}>
            <LoaderCircle className="spin" />
            <span>Loading assignable users…</span>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "12px", marginBottom: "4px" }}>
            {/* Hierarchy Level Filter Pills */}
            <div style={{ display: "grid", gap: "6px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700 }}>
                Filter by Hierarchy Level
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => setSelectedRoleId("all")}
                  disabled={saving}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "999px",
                    fontSize: "11px",
                    fontWeight: 600,
                    border: selectedRoleId === "all" ? "1px solid #2563eb" : "1px solid var(--border, #d1d5db)",
                    background: selectedRoleId === "all" ? "#eff6ff" : "#fff",
                    color: selectedRoleId === "all" ? "#1d4ed8" : "#374151",
                    cursor: "pointer",
                  }}
                >
                  All Levels ({data.users.length})
                </button>
                {data.roles.map((r) => {
                  const isActive = String(selectedRoleId) === String(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRoleId(String(r.id))}
                      disabled={saving}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "999px",
                        fontSize: "11px",
                        fontWeight: 600,
                        border: isActive ? "1px solid #2563eb" : "1px solid var(--border, #d1d5db)",
                        background: isActive ? "#eff6ff" : "#fff",
                        color: isActive ? "#1d4ed8" : "#374151",
                        cursor: "pointer",
                      }}
                    >
                      {r.name} ({roleCounts[String(r.id)] || 0})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Members Summary */}
            {selectedUsers.length > 0 && (
              <div
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  display: "grid",
                  gap: "6px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "#0f172a" }}>
                    Selected Assignees ({selectedUsers.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedUserIds([])}
                    disabled={saving}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#dc2626",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Clear All
                  </button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", maxHeight: "76px", overflowY: "auto" }}>
                  {selectedUsers.map((u) => (
                    <span
                      key={u.id}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "3px 8px",
                        borderRadius: "999px",
                        background: "#dbeafe",
                        color: "#1e40af",
                        fontSize: "11px",
                        fontWeight: 600,
                      }}
                    >
                      <span>{u.name} · {u.role_name}</span>
                      <button
                        type="button"
                        onClick={() => toggleUser(u.id)}
                        disabled={saving}
                        aria-label={`Remove ${u.name}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          background: "none",
                          border: "none",
                          color: "#1e40af",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Search & Multi-select Checklist */}
            <div style={{ display: "grid", gap: "6px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700 }}>
                  Select Assignees (Multiple Allowed) <b style={{ color: "#ef4444" }}>*</b>
                </span>
                {filteredUsers.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    disabled={saving}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#2563eb",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {allFilteredSelected ? "Unselect Visible" : `Select Visible (${filteredUsers.length})`}
                  </button>
                )}
              </div>

              <div className="search" style={{ display: "flex", alignItems: "center", gap: "6px", padding: "0 10px", border: "1px solid var(--border, #d1d5db)", borderRadius: "8px", background: "#fff" }}>
                <Search size={14} style={{ color: "var(--muted)" }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, mobile, or role..."
                  disabled={saving}
                  style={{ border: "none", outline: "none", width: "100%", padding: "7px 0", fontSize: "12px" }}
                />
              </div>

              <div
                style={{
                  border: "1px solid var(--border, #d1d5db)",
                  borderRadius: "8px",
                  maxHeight: "220px",
                  overflowY: "auto",
                  background: "#fff",
                }}
              >
                {filteredUsers.length === 0 ? (
                  <div style={{ padding: "16px", textAlign: "center", color: "var(--muted)", fontSize: "12px" }}>
                    No active users found for this filter.
                  </div>
                ) : (
                  filteredUsers.map((u) => {
                    const checked = selectedSet.has(String(u.id));
                    return (
                      <label
                        key={u.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "10px",
                          padding: "8px 12px",
                          borderBottom: "1px solid #f1f5f9",
                          cursor: saving ? "not-allowed" : "pointer",
                          background: checked ? "#eff6ff" : "transparent",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUser(u.id)}
                            disabled={saving}
                            style={{ width: "15px", height: "15px", cursor: "pointer" }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "12px", fontWeight: 600, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {u.name}
                            </div>
                            {u.phone && (
                              <div style={{ fontSize: "10.5px", color: "var(--muted)" }}>
                                {u.phone}
                              </div>
                            )}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: "999px",
                            background: "#f1f5f9",
                            color: "#334155",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {u.role_name}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <label style={{ display: "grid", gap: "5px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700 }}>
                Assignment Note / Remarks <small style={{ fontWeight: 400, color: "var(--muted)" }}>(Optional)</small>
              </span>
              <textarea
                rows="2"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason or instructions for this assignment…"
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
            disabled={saving || selectedUserIds.length === 0 || loading}
          >
            {saving ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}
            {saving
              ? "Assigning…"
              : `Confirm Assign (${leadIds.length} lead${leadIds.length === 1 ? "" : "s"} → ${selectedUserIds.length} member${selectedUserIds.length === 1 ? "" : "s"})`}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
