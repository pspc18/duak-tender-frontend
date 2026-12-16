import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, Users, X } from "lucide-react";

const roleGroupLabels = {
  ADMIN: "Admin",
  STATE_DISTRIBUTOR: "State Circle",
  DISTRICT_DISTRIBUTOR: "District Circle",
  DEALER: "Division",
  RM: "Sub Division",
  SUPERVISOR: "Feeder",
  INSTALLER: "Installer",
  BANKER: "Banker",
};

const roleGroupOrder = {
  ADMIN: 0,
  STATE_DISTRIBUTOR: 1,
  DISTRICT_DISTRIBUTOR: 2,
  DEALER: 3,
  RM: 4,
  SUPERVISOR: 5,
  INSTALLER: 6,
  BANKER: 7,
  EMPLOYEE: 8,
  CLIENT: 9,
};

const getRoleLabel = (u) => {
  const code = String(u?.roleCode || u?.role_code || "").toUpperCase();
  return roleGroupLabels[code] || u?.roleName || u?.role_name || code;
};

const getRoleOrder = (code, fallbackRank = 99) => {
  return Object.prototype.hasOwnProperty.call(roleGroupOrder, code)
    ? roleGroupOrder[code]
    : 100 + Number(fallbackRank ?? 99);
};

const getUniqueId = (p) => {
  return p?.legacyUniqueId || p?.legacy_unique_id || p?.phone || (p?.id ? `ID:${p.id}` : "");
};

const getUserDisplayName = (u) => {
  if (!u) return "";
  const name = (u.name || u.username || u.fullName || "").trim();
  if (name) return name;
  const uid = getUniqueId(u);
  return uid ? `User (${uid})` : `User #${u.id}`;
};

export default function HierarchyUserSelect({
  users = [],
  value,
  onChange,
  disabled = false,
  placeholder = "All Downline Users",
  isActive = false,
  excludeEmployees = false,
  showAllOption = true,
  allOptionLabel,
  searchPlaceholder = "Search downline by name, mobile, role...",
  emptyText = "No hierarchy members available",
  triggerHeight = "31px",
  triggerFontSize = "9.5px",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Autofocus search field when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery("");
    }
  }, [isOpen]);

  // Filter valid downline hierarchy members (exclude clients and optionally employees)
  const validUsers = useMemo(() => {
    return (users || []).filter((u) => {
      const code = String(u.roleCode || u.role_code || "").toUpperCase();
      if (code === "CLIENT" || code === "BANKER") return false;
      if (excludeEmployees && code === "EMPLOYEE") return false;
      return true;
    });
  }, [users, excludeEmployees]);

  // Real-time search by name, phone, firm, unique ID, or role
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return validUsers;
    return validUsers.filter((u) => {
      const name = String(u.name || "").toLowerCase();
      const phone = String(u.phone || "").toLowerCase();
      const firm = String(u.firmName || u.firm_name || "").toLowerCase();
      const roleName = String(u.roleName || u.role_name || "").toLowerCase();
      const mappedRoleName = String(getRoleLabel(u) || "").toLowerCase();
      const uniqueId = String(getUniqueId(u)).toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q) ||
        firm.includes(q) ||
        roleName.includes(q) ||
        mappedRoleName.includes(q) ||
        uniqueId.includes(q)
      );
    });
  }, [validUsers, searchQuery]);

  // Group filtered downline users by sidebar User Management sequence
  const groupedUsers = useMemo(() => {
    const groups = {};
    for (const u of filteredUsers) {
      const roleKey = String(u.roleCode || u.role_code || "OTHER").toUpperCase();
      const roleName = getRoleLabel(u);
      const roleRank = Number(u.roleRank ?? u.role_rank ?? 99);
      const sortOrder = getRoleOrder(roleKey, roleRank);

      if (!groups[roleKey]) {
        groups[roleKey] = {
          roleKey,
          roleName,
          roleRank,
          sortOrder,
          members: [],
        };
      }
      groups[roleKey].members.push(u);
    }

    return Object.values(groups).sort((a, b) => a.sortOrder - b.sortOrder || a.roleRank - b.roleRank || a.roleName.localeCompare(b.roleName));
  }, [filteredUsers]);

  const selectedUser = useMemo(() => {
    if (!value) return null;
    return validUsers.find((u) => String(u.id) === String(value));
  }, [validUsers, value]);

  const handleSelect = (u) => {
    onChange?.(u ? String(u.id) : "");
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.("");
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        minWidth: 0,
        zIndex: isOpen ? 100 : 1,
      }}
    >
      {/* Select Control Button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            !disabled && setIsOpen(!isOpen);
          } else if (e.key === "Escape") {
            setIsOpen(false);
          }
        }}
        className={`hierarchy-select-trigger ${isActive ? "is-active-filter" : ""}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: triggerHeight,
          minHeight: triggerHeight,
          boxSizing: "border-box",
          padding: triggerHeight === "31px" ? "3px 8px" : "5px 10px",
          border: isOpen
            ? "1px solid #2563eb"
            : isActive
            ? "1.5px solid #16a34a"
            : "1px solid #dce1e9",
          borderRadius: "4px",
          backgroundColor: disabled
            ? "#f1f5f9"
            : isActive
            ? "#f0fdf4"
            : "#ffffff",
          cursor: disabled ? "not-allowed" : "pointer",
          fontSize: triggerFontSize,
          boxShadow: isOpen
            ? "0 0 0 2px rgba(37,99,235,.1)"
            : isActive
            ? "0 0 0 2px rgba(22,163,74,.1)"
            : "none",
          transition: "all 0.15s ease",
          userSelect: "none",
        }}
      >
        {selectedUser ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              minWidth: 0,
              overflow: "hidden",
              flex: 1,
              fontSize: triggerFontSize,
              lineHeight: 1.2,
            }}
            title={`${getUserDisplayName(selectedUser)} (${getUniqueId(selectedUser)}) - ${selectedUser.role_name || selectedUser.roleName || ""}${selectedUser.firm_name ? ` · ${selectedUser.firm_name}` : ""}`}
          >
            <span
              style={{
                fontWeight: 700,
                color: isActive ? "#166534" : "#0f172a",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                width: "100%",
              }}
            >
              {getUserDisplayName(selectedUser)}
              {getUniqueId(selectedUser) && (
                <span style={{ fontWeight: 500, color: "#64748b", marginLeft: "4px" }}>
                  ({getUniqueId(selectedUser)})
                </span>
              )}
              {(selectedUser.role_name || selectedUser.roleName) && (
                <span style={{ fontWeight: 600, color: "#2563eb", marginLeft: "4px" }}>
                  · {selectedUser.role_name || selectedUser.roleName}
                </span>
              )}
              {selectedUser.firm_name && (
                <span style={{ fontWeight: 500, color: "#0284c7", marginLeft: "4px" }}>
                  · {selectedUser.firm_name}
                </span>
              )}
            </span>
          </div>
        ) : (
          <span style={{ color: "#94a3b8", fontSize: "9px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {placeholder}
          </span>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "3px", flexShrink: 0, marginLeft: "4px" }}>
          {selectedUser && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              title="Clear user filter"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "14px",
                height: "14px",
                borderRadius: "50%",
                backgroundColor: "#f1f5f9",
                color: "#64748b",
                cursor: "pointer",
                transition: "background-color 0.15s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#fee2e2";
                e.currentTarget.style.color = "#dc2626";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#f1f5f9";
                e.currentTarget.style.color = "#64748b";
              }}
            >
              <X size={9} />
            </span>
          )}
          <ChevronDown
            size={12}
            style={{
              color: "#64748b",
              transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.15s",
            }}
          />
        </div>
      </div>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 9999,
            backgroundColor: "#fff",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            boxShadow: "0 10px 25px -5px rgba(15,23,42,0.18), 0 8px 10px -6px rgba(15,23,42,0.08)",
            overflow: "hidden",
            width: "max(100%, 300px)",
            minWidth: "260px",
          }}
        >
          {/* Keyword Search Input */}
          <div
            style={{
              padding: "6px 8px",
              borderBottom: "1px solid #e2e8f0",
              backgroundColor: "#f8fafc",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Search size={13} style={{ color: "#64748b", flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                height: "26px",
                border: "1px solid #cbd5e1",
                borderRadius: "4px",
                padding: "2px 7px",
                fontSize: "11px",
                backgroundColor: "#fff",
                outline: "none",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                style={{
                  background: "none",
                  border: "none",
                  padding: "2px",
                  cursor: "pointer",
                  color: "#94a3b8",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Quick Option: All Users */}
          {showAllOption && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelect(null)}
              style={{
                padding: "7px 10px",
                borderBottom: "1px solid #f1f5f9",
                cursor: "pointer",
                backgroundColor: !value ? "#eff6ff" : "transparent",
                color: !value ? "#1d4ed8" : "#475569",
                fontSize: "11px",
                fontWeight: !value ? 700 : 500,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
              onMouseEnter={(e) => {
                if (value) e.currentTarget.style.backgroundColor = "#f8fafc";
              }}
              onMouseLeave={(e) => {
                if (value) e.currentTarget.style.backgroundColor = "transparent";
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Users size={12} color={!value ? "#2563eb" : "#64748b"} />
                <span>{allOptionLabel || placeholder}</span>
              </div>
              {!value && <Check size={12} color="#2563eb" />}
            </div>
          )}

          {/* Grouped & Filtered List */}
          <div
            style={{
              maxHeight: "240px",
              overflowY: "auto",
              padding: "2px 0",
            }}
          >
            {groupedUsers.length === 0 ? (
              <div
                style={{
                  padding: "16px",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "11px",
                }}
              >
                {searchQuery
                  ? `No matches for "${searchQuery}"`
                  : emptyText}
              </div>
            ) : (
              groupedUsers.map((group) => (
                <div key={group.roleKey} style={{ marginBottom: "2px" }}>
                  {/* Group Header */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "4px 10px",
                      backgroundColor: "#f1f5f9",
                      color: "#1e293b",
                      fontSize: "10px",
                      fontWeight: 800,
                      letterSpacing: "0.2px",
                      position: "sticky",
                      top: 0,
                      zIndex: 2,
                    }}
                  >
                    <span>{group.roleName}</span>
                    <span
                      style={{
                        padding: "1px 5px",
                        borderRadius: "10px",
                        backgroundColor: "#e2e8f0",
                        color: "#475569",
                        fontSize: "9px",
                        fontWeight: 700,
                      }}
                    >
                      {group.members.length}
                    </span>
                  </div>

                  {/* Member items */}
                  {group.members.map((u) => {
                    const isSelected = String(u.id) === String(value);
                    const uid = getUniqueId(u);
                    return (
                      <div
                        key={u.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelect(u)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 10px",
                          cursor: "pointer",
                          backgroundColor: isSelected ? "#eff6ff" : "transparent",
                          borderLeft: isSelected ? "3px solid #2563eb" : "3px solid transparent",
                          transition: "background-color 0.1s",
                          fontSize: "11px",
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = "#f8fafc";
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                          <span style={{ fontWeight: 600, color: "#0f172a" }}>
                            {getUserDisplayName(u)}
                          </span>
                          {uid && (
                            <span style={{ fontWeight: 500, color: "#64748b", fontSize: "10px" }}>
                              ({uid})
                            </span>
                          )}
                          {u.firm_name && (
                            <span
                              style={{
                                fontSize: "9px",
                                color: "#0284c7",
                                backgroundColor: "#f0f9ff",
                                padding: "0 4px",
                                borderRadius: "2px",
                                fontWeight: 500,
                                border: "1px solid #bae6fd",
                              }}
                            >
                              {u.firm_name}
                            </span>
                          )}
                        </div>

                        {isSelected && (
                          <Check size={13} style={{ color: "#2563eb", flexShrink: 0 }} />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
