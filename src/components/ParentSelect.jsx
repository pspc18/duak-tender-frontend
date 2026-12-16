import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

const roleGroupLabels = {
  ADMIN: 'Admin',
  STATE_DISTRIBUTOR: 'State Circle',
  DISTRICT_DISTRIBUTOR: 'District Circle',
  DEALER: 'Division',
  RM: 'Sub Division',
  SUPERVISOR: 'Feeder',
  INSTALLER: 'Installer',
  BANKER: 'Banker',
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

const getRoleLabel = (p) => {
  const code = String(p?.roleCode || p?.role_code || '').toUpperCase();
  return roleGroupLabels[code] || p?.roleName || p?.role_name || code;
};

const getRoleOrder = (code, fallbackRank = 99) => {
  return Object.prototype.hasOwnProperty.call(roleGroupOrder, code)
    ? roleGroupOrder[code]
    : 100 + Number(fallbackRank ?? 99);
};

const getUniqueId = (p) => {
  return p?.legacyUniqueId || p?.legacy_unique_id || p?.phone || (p?.id ? `ID:${p.id}` : '');
};

export default function ParentSelect({
  parents = [],
  value,
  fallbackParent = null,
  onChange,
  currentUserId,
  disabled = false,
  placeholder = 'Select parent hierarchy member...',
  selectStyle = {},
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Autofocus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Clean and filter valid hierarchy parent candidates:
  // 1. Exclude CLIENT and EMPLOYEE accounts
  // 2. Exclude the user being edited (cannot be their own parent)
  const validParents = useMemo(() => {
    return (parents || []).filter((p) => {
      const code = String(p.roleCode || p.role_code || '').toUpperCase();
      if (code === 'CLIENT' || code === 'EMPLOYEE' || code === 'BANKER') return false;
      if (currentUserId && Number(p.id) === Number(currentUserId)) return false;
      return true;
    });
  }, [parents, currentUserId]);

  // Real-time filter by name, unique ID, phone, firm, or role
  const filteredParents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return validParents;
    return validParents.filter((p) => {
      const name = String(p.name || '').toLowerCase();
      const phone = String(p.phone || '').toLowerCase();
      const firm = String(p.firmName || p.firm_name || '').toLowerCase();
      const roleName = String(p.roleName || p.role_name || getRoleLabel(p) || '').toLowerCase();
      const mappedRoleName = String(getRoleLabel(p) || '').toLowerCase();
      const uniqueId = String(getUniqueId(p)).toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q) ||
        firm.includes(q) ||
        roleName.includes(q) ||
        mappedRoleName.includes(q) ||
        uniqueId.includes(q)
      );
    });
  }, [validParents, searchQuery]);

  // Group filtered candidates by role, sorted in sidebar User Management sequence
  const groupedParents = useMemo(() => {
    const groups = {};
    for (const p of filteredParents) {
      const roleKey = String(p.roleCode || p.role_code || 'OTHER').toUpperCase();
      const roleName = getRoleLabel(p);
      const roleRank = Number(p.roleRank ?? p.role_rank ?? 99);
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
      groups[roleKey].members.push(p);
    }

    // Sort groups by sidebar User Management order: Admin -> State Circle -> District Circle -> Division -> Sub Division -> Feeder -> Installer -> Banker
    return Object.values(groups).sort((a, b) => a.sortOrder - b.sortOrder || a.roleRank - b.roleRank || a.roleName.localeCompare(b.roleName));
  }, [filteredParents]);

  const selectedParent = useMemo(() => {
    const found = validParents.find((p) => String(p.id) === String(value));
    if (found) return found;
    if (value && fallbackParent && String(fallbackParent.id || fallbackParent.value) === String(value)) {
      return fallbackParent;
    }
    return null;
  }, [validParents, value, fallbackParent]);

  const handleSelect = (p) => {
    onChange?.(p ? String(p.id) : '');
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        zIndex: isOpen ? 100 : 1,
      }}
    >
      {/* Hidden input to ensure form accessibility/value binding */}
      <input type="hidden" name="parentId" value={value || ''} />

      {/* Main Select Button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            !disabled && setIsOpen(!isOpen);
          } else if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          minHeight: '31px',
          height: '31px',
          padding: '4px 8px',
          border: isOpen ? '1px solid #2563eb' : '1px solid #cbd5e1',
          borderRadius: '2px',
          backgroundColor: disabled ? '#f0f2f5' : '#fff',
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontSize: '10px',
          boxShadow: isOpen ? '0 0 0 2px rgba(37,99,235,.08)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
          userSelect: 'none',
          overflow: 'hidden',
          ...selectStyle,
        }}
      >
        {selectedParent ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              minWidth: 0,
              flex: 1,
              overflow: 'hidden',
              fontSize: selectStyle.fontSize || '10px',
            }}
          >
            <span
              style={{
                fontWeight: 600,
                color: '#1e293b',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
                flex: '1 1 auto',
              }}
              title={`${selectedParent.name} (${getUniqueId(selectedParent)})`}
            >
              {selectedParent.name} <span style={{ fontWeight: 500, color: '#475569' }}>({getUniqueId(selectedParent)})</span>
            </span>
            {getRoleLabel(selectedParent) && (
              <span
                style={{
                  fontSize: '9px',
                  fontWeight: 600,
                  color: '#2563eb',
                  backgroundColor: '#eff6ff',
                  padding: '1px 4px',
                  borderRadius: '3px',
                  border: '1px solid #dbeafe',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  maxWidth: '100px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={getRoleLabel(selectedParent)}
              >
                {getRoleLabel(selectedParent)}
              </span>
            )}
            {(selectedParent.firmName || selectedParent.firm_name) && (
              <span
                style={{
                  fontSize: '9px',
                  color: '#0284c7',
                  backgroundColor: '#f0f9ff',
                  padding: '1px 4px',
                  borderRadius: '2px',
                  border: '1px solid #bae6fd',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  maxWidth: '80px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={selectedParent.firmName || selectedParent.firm_name}
              >
                {selectedParent.firmName || selectedParent.firm_name}
              </span>
            )}
          </div>
        ) : (
          <span
            style={{
              color: '#94a3b8',
              fontSize: selectStyle.fontSize || '10px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              flex: 1,
              minWidth: 0,
            }}
          >
            {placeholder}
          </span>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexShrink: 0, marginLeft: '4px' }}>
          {selectedParent && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              title="Clear parent"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '16px',
                height: '16px',
                borderRadius: '50%',
                backgroundColor: '#f1f5f9',
                color: '#64748b',
                cursor: 'pointer',
              }}
            >
              <X size={10} />
            </span>
          )}
          <ChevronDown
            size={12}
            style={{
              color: '#64748b',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s',
            }}
          />
        </div>
      </div>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 3px)',
            left: 0,
            right: 0,
            zIndex: 9999,
            backgroundColor: '#fff',
            borderRadius: '4px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
            overflow: 'hidden',
            minWidth: '280px',
          }}
        >
          {/* Real-time search bar */}
          <div
            style={{
              padding: '6px 8px',
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Search size={12} style={{ color: '#64748b', flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, unique ID, phone or role..."
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                height: '26px',
                border: '1px solid #cbd5e1',
                borderRadius: '3px',
                padding: '2px 6px',
                fontSize: '10px',
                backgroundColor: '#fff',
                outline: 'none',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  color: '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Grouped & Filtered List */}
          <div
            style={{
              maxHeight: '230px',
              overflowY: 'auto',
              padding: '4px 0',
            }}
          >
            {groupedParents.length === 0 ? (
              <div
                style={{
                  padding: '14px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '10px',
                }}
              >
                {searchQuery
                  ? `No hierarchy members matching "${searchQuery}"`
                  : 'No hierarchy members available'}
              </div>
            ) : (
              groupedParents.map((group) => (
                <div key={group.roleKey} style={{ marginBottom: '2px' }}>
                  {/* Optgroup style Role Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '4px 10px',
                      backgroundColor: '#f1f5f9',
                      color: '#1e293b',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      letterSpacing: '0.2px',
                      position: 'sticky',
                      top: 0,
                      zIndex: 2,
                    }}
                  >
                    <span>{group.roleName}</span>
                    <span
                      style={{
                        padding: '1px 5px',
                        borderRadius: '10px',
                        backgroundColor: '#e2e8f0',
                        color: '#475569',
                        fontSize: '8.5px',
                        fontWeight: 600,
                      }}
                    >
                      {group.members.length}
                    </span>
                  </div>

                  {/* Member items */}
                  {group.members.map((p) => {
                    const isSelected = String(p.id) === String(value);
                    const uid = getUniqueId(p);
                    return (
                      <div
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelect(p)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 10px',
                          cursor: 'pointer',
                          backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                          borderLeft: isSelected ? '3px solid #2563eb' : '3px solid transparent',
                          transition: 'background-color 0.1s',
                          fontSize: '10px',
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc';
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>
                            {p.name} <span style={{ fontWeight: 400, color: '#475569' }}>({uid})</span>
                          </span>
                          {p.firmName && (
                            <span
                              style={{
                                fontSize: '8.5px',
                                color: '#0284c7',
                                backgroundColor: '#f0f9ff',
                                padding: '0 4px',
                                borderRadius: '2px',
                                fontWeight: 500,
                              }}
                            >
                              {p.firmName}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          <span
                            style={{
                              fontSize: '8.5px',
                              fontWeight: 600,
                              color: '#2563eb',
                              backgroundColor: '#eff6ff',
                              padding: '1px 5px',
                              borderRadius: '3px',
                              border: '1px solid #dbeafe',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {group.roleName}
                          </span>
                          {isSelected && (
                            <Check size={13} style={{ color: '#2563eb', flexShrink: 0 }} />
                          )}
                        </div>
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
