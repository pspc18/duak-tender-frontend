import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  LoaderCircle,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { api } from "../api/client";
import { useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import TicketStatusModal from "../components/TicketStatusModal";
import TicketAssignModal from "../components/TicketAssignModal";
import CreateTicketModal from "../components/CreateTicketModal";
import { formatIndianDateTime } from "../utils/dateTime";

const priorityColors = {
  Low: { bg: "#ecfdf5", color: "#065f46", border: "#a7f3d0" },
  Medium: { bg: "#fffbeb", color: "#92400e", border: "#fde68a" },
  High: { bg: "#fef2f2", color: "#991b1b", border: "#fecaca" },
  Urgent: { bg: "#1e293b", color: "#ffffff", border: "#0f172a" },
};

function TicketDescriptionCell({ description }) {
  const [expanded, setExpanded] = useState(false);
  const CHAR_LIMIT = 60;

  if (!description || description === "-") {
    return <span style={{ color: "#94a3b8" }}>-</span>;
  }

  const trimmed = String(description).trim();
  const isLong = trimmed.length > CHAR_LIMIT;
  const displayText = !isLong || expanded ? trimmed : `${trimmed.slice(0, CHAR_LIMIT)}...`;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "3px",
        fontSize: "8.5px",
        color: "#475569",
        lineHeight: "1.4",
        wordBreak: "break-word",
        overflowWrap: "anywhere",
        whiteSpace: "normal",
        width: "100%",
        boxSizing: "border-box",
      }}
      title={isLong && !expanded ? trimmed : undefined}
    >
      <span style={{ width: "100%", wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "normal" }}>
        {displayText}
      </span>
      {isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            margin: "2px 0 0 0",
            fontSize: "8.5px",
            fontWeight: 700,
            color: "#0e62ab",
            cursor: "pointer",
            textDecoration: "underline",
            display: "inline-flex",
            alignItems: "center",
            gap: "2px",
            lineHeight: "1.2",
            alignSelf: "flex-start",
          }}
        >
          {expanded ? "View Less" : "View More"}
        </button>
      )}
    </div>
  );
}

export default function TicketsPage() {
  const [searchParams] = useSearchParams();
  useEffect(() => {
    document.title = "Tickets & Helpdesk | Duak Energy Pvt Ltd";
  }, []);

  const { user, can } = useAuth();
  const isAdmin = user?.roleCode === "ADMIN" || user?.role?.code === "ADMIN";
  const [data, setData] = useState({ tickets: [], pagination: { total: 0, page: 1, pageSize: 25, totalPages: 1 }, summary: { total: 0, statuses: [] } });
  const [meta, setMeta] = useState({ statuses: [], priorities: [], states: [], districts: [], users: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTicketForStatus, setActiveTicketForStatus] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Filters State
  const [filters, setFilters] = useState({
    keyword: searchParams.get("keyword") || "",
    status: searchParams.get("status") || "",
    priority: searchParams.get("priority") || "",
    stateId: searchParams.get("stateId") || "",
    districtId: searchParams.get("districtId") || "",
    assignedTo: searchParams.get("assignedTo") || "",
    page: Number(searchParams.get("page")) || 1,
    pageSize: Number(searchParams.get("pageSize")) || 25,
    sort: searchParams.get("sort") || "id",
    order: searchParams.get("order") || "desc",
    ticketId: searchParams.get("ticketId") || "",
  });

  // Keep filters in sync when URL query parameters change (e.g. navigation from dashboard)
  useEffect(() => {
    const nextStatus = searchParams.get("status") || "";
    const nextPriority = searchParams.get("priority") || "";
    const nextKeyword = searchParams.get("keyword") || "";
    const nextStateId = searchParams.get("stateId") || "";
    const nextDistrictId = searchParams.get("districtId") || "";
    const nextAssignedTo = searchParams.get("assignedTo") || "";
    const nextTicketId = searchParams.get("ticketId") || "";
    const nextPage = Number(searchParams.get("page")) || 1;

    setFilters((prev) => {
      if (
        prev.status === nextStatus &&
        prev.priority === nextPriority &&
        prev.keyword === nextKeyword &&
        prev.stateId === nextStateId &&
        prev.districtId === nextDistrictId &&
        prev.assignedTo === nextAssignedTo &&
        prev.ticketId === nextTicketId &&
        prev.page === nextPage
      ) {
        return prev;
      }
      return {
        ...prev,
        status: nextStatus,
        priority: nextPriority,
        keyword: nextKeyword,
        stateId: nextStateId,
        districtId: nextDistrictId,
        assignedTo: nextAssignedTo,
        ticketId: nextTicketId,
        page: nextPage,
      };
    });
  }, [searchParams]);

  const loadMeta = async () => {
    try {
      const res = await api("/tickets/meta");
      setMeta(res);
    } catch (e) {
      console.error(e);
    }
  };

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (filters.keyword) q.set("keyword", filters.keyword);
      if (filters.status) q.set("status", filters.status);
      if (filters.priority) q.set("priority", filters.priority);
      if (filters.stateId) q.set("stateId", filters.stateId);
      if (filters.districtId) q.set("districtId", filters.districtId);
      if (filters.assignedTo) q.set("assignedTo", filters.assignedTo);
      if (filters.ticketId) q.set("ticketId", filters.ticketId);
      q.set("page", filters.page);
      q.set("pageSize", filters.pageSize);
      q.set("sort", filters.sort);
      q.set("order", filters.order);

      const res = await api(`/tickets?${q.toString()}`);
      setData(res);
      const visibleIds = new Set((res.tickets || []).map((ticket) => Number(ticket.id)));
      setSelectedIds((current) => current.filter((id) => visibleIds.has(Number(id))));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    const refreshTickets = () => loadTickets();
    window.addEventListener("duak:tickets-changed", refreshTickets);
    return () => window.removeEventListener("duak:tickets-changed", refreshTickets);
  }, [loadTickets]);

  // Handle dependent districts
  const filteredDistricts = useMemo(() => {
    if (!filters.stateId) return meta.districts;
    return meta.districts.filter((d) => String(d.state_id) === String(filters.stateId));
  }, [filters.stateId, meta.districts]);

  // Checkbox handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(data.tickets.map((t) => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setFilters({
      keyword: "",
      status: "",
      priority: "",
      stateId: "",
      districtId: "",
      assignedTo: "",
      page: 1,
      pageSize: 25,
      sort: "id",
      order: "desc",
    });
    setSelectedIds([]);
  };

  const deleteTicket = async (ticket) => {
    if (!window.confirm(`Are you sure you want to delete ticket ${ticket.ticketNumber}?`)) return;
    try {
      await api(`/tickets/${ticket.id}`, { method: "DELETE" });
      loadTickets();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <section className="page tickets-page">
      {/* Page Header */}
      <div className="page-heading">
        <div className="page-heading-info">
          <p className="eyebrow">Customer Support / Tickets</p>
          <h1>Ticket Management</h1>
          <p>
            Total {data.pagination.total} Tickets · Live Support Pipeline
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {(can("tickets.create") || can("tickets.view") || isAdmin) && (
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowCreateModal(true)}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              title="Raise support ticket on behalf of a customer"
            >
              <PlusCircle size={14} />
              Raise Ticket
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={loadTickets}
          >
            <RefreshCw className={loading ? "spin" : ""} size={13} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="stats-row" style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
        <div
          role="button"
          tabIndex={0}
          title={!filters.status ? "Currently showing all tickets" : "Click to show all tickets"}
          onClick={() => setFilters((prev) => ({ ...prev, status: "", page: 1 }))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "", page: 1 }));
            }
          }}
          className={`stat ${!filters.status ? "active" : ""}`}
          style={{
            flex: "1 1 120px",
            minWidth: "120px",
            padding: "8px 12px",
            borderLeft: "3px solid #0e62ab",
            cursor: "pointer",
            background: !filters.status ? "#f0f7ff" : "#ffffff",
            boxShadow: !filters.status ? "0 0 0 2px #0e62ab44, 0 2px 4px rgba(0,0,0,0.05)" : "none",
            borderRadius: "4px",
            transition: "all 0.15s ease-in-out",
            userSelect: "none",
          }}
        >
          <div>
            <small style={{ color: "#64748b", textTransform: "uppercase", fontSize: "8.5px", fontWeight: 700, display: "block" }}>Total Tickets</small>
            <strong style={{ display: "block", fontSize: "15px", color: "#0e62ab", marginTop: "1px" }}>{data.summary.total}</strong>
          </div>
        </div>
        {data.summary.statuses?.map((s) => {
          const isSelected = String(filters.status) === String(s.id);
          const color = s.color || "#0e62ab";
          return (
            <div
              key={s.id}
              role="button"
              tabIndex={0}
              title={isSelected ? `Active filter: ${s.name} (Click to clear)` : `Filter by ${s.name}`}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  status: isSelected ? "" : String(s.id),
                  page: 1,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFilters((prev) => ({
                    ...prev,
                    status: isSelected ? "" : String(s.id),
                    page: 1,
                  }));
                }
              }}
              className={`stat ${isSelected ? "active" : ""}`}
              style={{
                flex: "1 1 120px",
                minWidth: "120px",
                padding: "8px 12px",
                borderLeft: `3px solid ${color}`,
                cursor: "pointer",
                background: isSelected ? `${color}18` : "#ffffff",
                boxShadow: isSelected ? `0 0 0 2px ${color}55, 0 2px 4px rgba(0,0,0,0.05)` : "none",
                borderRadius: "4px",
                transition: "all 0.15s ease-in-out",
                userSelect: "none",
              }}
            >
              <div>
                <small style={{ color: isSelected ? color : "#64748b", textTransform: "uppercase", fontSize: "8.5px", fontWeight: 700, display: "block" }}>{s.name}</small>
                <strong style={{ display: "block", fontSize: "15px", color: color, marginTop: "1px" }}>{s.count}</strong>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Section */}
      <div className="panel ticket-filters">
        <label>
          <span>Keyword Search</span>
          <div className="search">
            <Search />
            <input
              type="text"
              placeholder="Ticket #, Client, Subject…"
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value, page: 1 })}
            />
          </div>
        </label>

        <label>
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          >
            <option value="">All Statuses</option>
            {meta.statuses?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Priority</span>
          <select
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value, page: 1 })}
          >
            <option value="">All Priorities</option>
            {meta.priorities?.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>State</span>
          <select
            value={filters.stateId}
            onChange={(e) => setFilters({ ...filters, stateId: e.target.value, districtId: "", page: 1 })}
          >
            <option value="">All States</option>
            {meta.states?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>District</span>
          <select
            value={filters.districtId}
            onChange={(e) => setFilters({ ...filters, districtId: e.target.value, page: 1 })}
          >
            <option value="">All Districts</option>
            {filteredDistricts?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Assigned To</span>
          <select
            value={filters.assignedTo}
            onChange={(e) => setFilters({ ...filters, assignedTo: e.target.value, page: 1 })}
          >
            <option value="">All Assignees</option>
            {meta.users?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role_name})
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="secondary-button reset-btn"
          onClick={resetFilters}
          title="Reset Filters"
        >
          <RotateCcw size={12} />
          Reset
        </button>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.length > 0 && can("tickets.assign") && (
        <div style={{
          background: "#eff6ff",
          border: "1px solid #bfdbfe",
          borderRadius: "4px",
          padding: "6px 12px",
          marginBottom: "10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
        }}>
          <span style={{ fontSize: "10px", fontWeight: 800, color: "#1d4ed8" }}>
            {selectedIds.length} Ticket(s) Selected
          </span>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowAssignModal(true)}
              style={{ height: "26px", padding: "0 10px", fontSize: "9px" }}
            >
              <UserPlus style={{ width: "12px", height: "12px" }} />
              Assign Selected
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setSelectedIds([])}
              style={{ height: "26px", padding: "0 8px", fontSize: "9px" }}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Main Table */}
      <div className="panel table-wrapper" style={{ overflowX: "auto" }}>
        {error && <div className="alert error">{error}</div>}

        <table className="data-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.5px" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "2px solid #0e62ab" }}>
              <th style={{ width: "30px", textAlign: "center", padding: "8px 6px" }}>
                <input
                  type="checkbox"
                  disabled={!can("tickets.assign")}
                  checked={data.tickets.length > 0 && selectedIds.length === data.tickets.length}
                  onChange={handleSelectAll}
                />
              </th>
              <th style={{ width: "40px", textAlign: "center", padding: "8px 6px" }}>SR.NO</th>
              <th style={{ padding: "8px 8px" }}>Ticket #</th>
              <th style={{ padding: "8px 8px" }}>Client</th>
              <th style={{ padding: "8px 8px" }}>Assigned To</th>
              <th style={{ padding: "8px 8px" }}>Priority</th>
              <th style={{ padding: "8px 8px" }}>Subject</th>
              <th style={{ padding: "8px 8px" }}>State / District</th>
              <th style={{ padding: "8px 8px", width: "220px", minWidth: "220px", maxWidth: "220px" }}>Description</th>
              <th style={{ padding: "8px 8px", textAlign: "center" }}>Attachment</th>
              <th style={{ padding: "8px 8px" }}>Status</th>
              <th style={{ padding: "8px 8px" }}>Next Follow Up & Remarks</th>
              <th style={{ padding: "8px 8px", textAlign: "center", minWidth: "70px" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="13" style={{ textAlign: "center", padding: "40px 10px", color: "#64748b" }}>
                  <LoaderCircle className="spin" style={{ margin: "0 auto 8px" }} />
                  Loading tickets…
                </td>
              </tr>
            ) : data.tickets.length === 0 ? (
              <tr>
                <td colSpan="13" style={{ textAlign: "center", padding: "40px 10px", color: "#94a3b8" }}>
                  No tickets found matching the search criteria.
                </td>
              </tr>
            ) : (
              data.tickets.map((item, idx) => {
                const srNo = (filters.page - 1) * filters.pageSize + (idx + 1);
                const priorityStyle = priorityColors[item.priority] || priorityColors.Medium;
                const isSelected = selectedIds.includes(item.id);

                return (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: "1px solid #f1f5f9",
                      background: isSelected ? "#f0f9ff" : undefined,
                    }}
                  >
                    <td style={{ textAlign: "center", padding: "6px" }}>
                      <input
                        type="checkbox"
                        disabled={!can("tickets.assign")}
                        checked={isSelected}
                        onChange={() => handleSelectOne(item.id)}
                      />
                    </td>
                    <td style={{ textAlign: "center", color: "#64748b", fontWeight: 700, padding: "6px" }}>
                      {srNo}
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <strong style={{ color: "#0e62ab", fontSize: "10px" }}>
                        {item.ticketNumber}
                      </strong>
                      <div style={{ fontSize: "8px", color: "#94a3b8" }}>{item.createdAt}</div>
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      {item.leadId ? (
                        <Link
                          to={`/leads/${item.leadId}/workflow`}
                          style={{
                            fontWeight: 700,
                            color: "#0e62ab",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                          title={`View Lead #${item.leadId}`}
                        >
                          <span>{item.clientName && item.clientName !== '-' ? item.clientName : (item.leadName || `Lead #${item.leadId}`)}</span>
                          <span
                            style={{
                              fontSize: "8.5px",
                              background: "#eff6ff",
                              color: "#0e62ab",
                              padding: "1px 4px",
                              borderRadius: "4px",
                              border: "1px solid #bae6fd",
                              fontWeight: 600,
                            }}
                          >
                            Lead
                          </span>
                        </Link>
                      ) : (
                        <div style={{ fontWeight: 700, color: "#1e293b" }}>{item.clientName || "-"}</div>
                      )}
                      {item.clientPhone && (
                        <small style={{ color: "#64748b", fontSize: "8px", display: "block" }}>{item.clientPhone}</small>
                      )}
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      {item.assignedUserName ? (
                        <div>
                          <b style={{ color: "#334155" }}>{item.assignedUserName}</b>
                          {item.assignedUserRole && (
                            <div style={{ fontSize: "7.5px", color: "#64748b" }}>{item.assignedUserRole}</div>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: "#94a3b8", fontStyle: "italic", fontSize: "8.5px" }}>Unassigned</span>
                      )}
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <span
                        style={{
                          fontSize: "8px",
                          fontWeight: 800,
                          padding: "2px 6px",
                          borderRadius: "2px",
                          background: priorityStyle.bg,
                          color: priorityStyle.color,
                          border: `1px solid ${priorityStyle.border}`,
                        }}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td style={{ padding: "6px 8px", fontWeight: 600, color: "#1e293b" }}>
                      {item.subject}
                    </td>
                    <td style={{ padding: "6px 8px", color: "#64748b", fontSize: "8.5px" }}>
                      {item.stateName ? `${item.stateName}${item.districtName ? ` / ${item.districtName}` : ""}` : "-"}
                    </td>
                    <td style={{ padding: "6px 8px", width: "220px", minWidth: "220px", maxWidth: "220px", verticalAlign: "top" }}>
                      <TicketDescriptionCell description={item.description} />
                    </td>
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      {item.attachment ? (
                        <a
                          href={item.attachment}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "3px 6px",
                            borderRadius: "3px",
                            background: "#f0f9ff",
                            border: "1px solid #bae6fd",
                            textDecoration: "none"
                          }}
                          title="Open / View Attachment"
                        >
                          {String(item.attachment).toLowerCase().endsWith(".pdf") ? (
                            <FileText style={{ width: "13px", height: "13px", color: "#dc2626" }} />
                          ) : (
                            <ImageIcon style={{ width: "13px", height: "13px", color: "#0284c7" }} />
                          )}
                        </a>
                      ) : (
                        <span style={{ color: "#cbd5e1" }}>-</span>
                      )}
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <span
                        style={{
                          fontSize: "8px",
                          fontWeight: 800,
                          padding: "2px 6px",
                          borderRadius: "2px",
                          background: item.statusColor || "#007bff",
                          color: "#fff",
                        }}
                      >
                        {item.statusName || "Open"}
                      </span>
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      {item.nextFollowUp && (
                        <div style={{ color: "#d97706", fontWeight: 700, fontSize: "8px", display: "flex", alignItems: "center", gap: "2px" }}>
                          <Clock style={{ width: "9px", height: "9px" }} />
                          Next: {formatIndianDateTime(item.nextFollowUp)}
                        </div>
                      )}
                      {item.remarks && (
                        <div style={{ fontSize: "8px", color: "#64748b", marginTop: "2px", fontStyle: "italic" }}>
                          {item.remarks}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      <div style={{ display: "inline-flex", gap: "4px" }}>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTicketForStatus(item)}
                          title={can("tickets.update") ? "Update Status & History" : "View Ticket History"}
                          style={{ height: "24px", minWidth: "24px", padding: "0 5px", fontSize: "8px" }}
                        >
                          <History style={{ width: "12px", height: "12px", color: "#0e62ab" }} />
                        </button>
                        {can("tickets.delete") && (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => deleteTicket(item)}
                            title="Delete Ticket"
                            style={{ height: "24px", minWidth: "24px", padding: "0 5px", fontSize: "8px" }}
                          >
                            <Trash2 style={{ width: "12px", height: "12px", color: "#ef4444" }} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        {data.pagination.totalPages > 1 && (
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 12px",
            borderTop: "1px solid var(--line)",
            background: "#fafbfc",
            fontSize: "9.5px",
          }}>
            <span style={{ color: "#64748b" }}>
              Showing {((filters.page - 1) * filters.pageSize) + 1} to {Math.min(filters.page * filters.pageSize, data.pagination.total)} of {data.pagination.total} entries
            </span>
            <div style={{ display: "flex", gap: "4px" }}>
              <button
                type="button"
                className="secondary-button"
                disabled={filters.page <= 1}
                onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
                style={{ height: "24px", padding: "0 8px", fontSize: "8.5px" }}
              >
                Previous
              </button>
              {Array.from({ length: Math.min(5, data.pagination.totalPages) }, (_, i) => {
                const p = i + 1;
                return (
                  <button
                    key={p}
                    type="button"
                    className={filters.page === p ? "primary-button" : "secondary-button"}
                    onClick={() => setFilters({ ...filters, page: p })}
                    style={{ height: "24px", minWidth: "24px", padding: "0 6px", fontSize: "8.5px" }}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                type="button"
                className="secondary-button"
                disabled={filters.page >= data.pagination.totalPages}
                onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
                style={{ height: "24px", padding: "0 8px", fontSize: "8.5px" }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {activeTicketForStatus && (
        <TicketStatusModal
          ticket={activeTicketForStatus}
          statuses={meta.statuses}
          readOnly={!can("tickets.update")}
          onClose={() => setActiveTicketForStatus(null)}
          onUpdated={loadTickets}
        />
      )}

      {showAssignModal && (
        <TicketAssignModal
          selectedIds={selectedIds}
          users={meta.users}
          onClose={() => setShowAssignModal(false)}
          onAssigned={() => {
            setSelectedIds([]);
            loadTickets();
          }}
        />
      )}

      {showCreateModal && (
        <CreateTicketModal
          meta={meta}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false);
            loadTickets();
          }}
        />
      )}
    </section>
  );
}
