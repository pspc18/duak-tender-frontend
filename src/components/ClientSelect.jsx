import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Search, User, Zap, X } from 'lucide-react';

export default function ClientSelect({
  clients = [],
  value,
  onChange,
  disabled = false,
  placeholder = '-- Search & Choose Client Site (Name, Phone, City, Capacity) --',
  selectStyle = {},
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(80);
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

  // Reset states when closed
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setIsPreparing(false);
      setVisibleLimit(80);
    }
  }, [isOpen]);

  // Instant opening with smooth deferred list mount and focus
  const handleToggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      setIsPreparing(true);
      setVisibleLimit(80);
      setIsOpen(true);
      setTimeout(() => {
        setIsPreparing(false);
        searchInputRef.current?.focus();
      }, 40);
    } else {
      setIsOpen(false);
    }
  };

  // Real-time filter by name, phone, city, state, system capacity, lead number, or owner details
  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients || [];
    return (clients || []).filter((c) => {
      const name = String(c.name || '').toLowerCase();
      const phone = String(c.phone || '').toLowerCase();
      const city = String(c.city || '').toLowerCase();
      const state = String(c.state || '').toLowerCase();
      const cap = String(c.system_capacity || '').toLowerCase();
      const leadNo = String(c.lead_number || '').toLowerCase();
      const id = String(c.id || '').toLowerCase();
      const ownerName = String(c.owner_name || '').toLowerCase();
      const ownerRole = String(c.owner_role_name || '').toLowerCase();
      const ownerFirm = String(c.owner_firm_name || '').toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q) ||
        city.includes(q) ||
        state.includes(q) ||
        cap.includes(q) ||
        leadNo.includes(q) ||
        id.includes(q) ||
        ownerName.includes(q) ||
        ownerRole.includes(q) ||
        ownerFirm.includes(q)
      );
    });
  }, [clients, searchQuery]);

  // Slice visible items to prevent browser lag with 700+ DOM nodes
  const visibleClients = useMemo(() => {
    return filteredClients.slice(0, visibleLimit);
  }, [filteredClients, visibleLimit]);

  // Group visible client sites by Lead Owner (optgroup)
  const groupedClients = useMemo(() => {
    const groups = new Map();
    for (const c of visibleClients) {
      const ownerId = c.lead_owner_id || 0;
      const ownerName = c.owner_name || 'Unassigned';
      const ownerRole = c.owner_role_name || '';
      const ownerFirm = c.owner_firm_name || '';
      const ownerRank = Number(c.owner_role_rank ?? 99);
      const groupKey = `${ownerId}_${ownerName}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          groupKey,
          ownerId,
          ownerName,
          ownerRole,
          ownerFirm,
          ownerRank,
          clients: [],
        });
      }
      groups.get(groupKey).clients.push(c);
    }
    return Array.from(groups.values()).sort((a, b) => {
      if (a.ownerRank !== b.ownerRank) return a.ownerRank - b.ownerRank;
      return a.ownerName.localeCompare(b.ownerName);
    });
  }, [visibleClients]);

  // Load more items as user scrolls
  const handleScroll = (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 80) {
      if (visibleLimit < filteredClients.length) {
        setVisibleLimit((prev) => Math.min(prev + 60, filteredClients.length));
      }
    }
  };

  const selectedClient = useMemo(() => {
    if (!value) return null;
    return (clients || []).find((c) => String(c.id) === String(value));
  }, [clients, value]);

  const handleSelect = (c) => {
    onChange?.(c ? String(c.id) : '');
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
      }}
    >
      {/* Hidden input to ensure accessibility and form binding */}
      <input type="hidden" name="buyerClientId" value={value || ''} />

      {/* Main Select Button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={handleToggleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggleOpen();
          } else if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: '38px',
          height: '38px',
          padding: '4px 10px',
          border: isOpen ? '1px solid #2563eb' : '1px solid #cbd5e1',
          borderRadius: '6px',
          backgroundColor: disabled ? '#f0f2f5' : '#fff',
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontSize: '12px',
          boxShadow: isOpen ? '0 0 0 2px rgba(37,99,235,.08)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
          userSelect: 'none',
          boxSizing: 'border-box',
          ...selectStyle,
        }}
      >
        {selectedClient ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              minWidth: 0,
              overflow: 'hidden',
              flex: 1,
            }}
          >
            <User size={13} style={{ color: '#2563eb', flexShrink: 0 }} />
            <span
              style={{
                fontWeight: 600,
                color: '#1e293b',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {selectedClient.name} {selectedClient.phone && <span style={{ fontWeight: 400, color: '#64748b' }}>({selectedClient.phone})</span>}
            </span>

            {selectedClient.owner_name && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: '9px',
                  fontWeight: 700,
                  color: '#0369a1',
                  backgroundColor: '#e0f2fe',
                  padding: '1px 5px',
                  borderRadius: '3px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                Owner: {selectedClient.owner_name}
              </span>
            )}

            {selectedClient.city && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                  fontSize: '9.5px',
                  color: '#475569',
                  backgroundColor: '#f1f5f9',
                  padding: '1px 5px',
                  borderRadius: '3px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <MapPin size={9} />
                {selectedClient.city}
              </span>
            )}

            {selectedClient.system_capacity && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  color: '#ea580c',
                  backgroundColor: '#fff7ed',
                  padding: '1px 6px',
                  borderRadius: '3px',
                  border: '1px solid #ffedd5',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <Zap size={9} />
                {selectedClient.system_capacity} kW
              </span>
            )}
          </div>
        ) : (
          <span style={{ color: '#94a3b8', fontSize: '12px' }}>
            {placeholder}
          </span>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, marginLeft: '6px' }}>
          {selectedClient && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              title="Clear client selection"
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
                transition: 'background-color 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#fee2e2';
                e.currentTarget.style.color = '#dc2626';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f5f9';
                e.currentTarget.style.color = '#64748b';
              }}
            >
              <X size={10} />
            </span>
          )}
          <ChevronDown
            size={14}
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
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 9999,
            backgroundColor: '#fff',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 10px 25px -5px rgba(15,23,42,0.18), 0 8px 10px -6px rgba(15,23,42,0.08)',
            overflow: 'hidden',
            minWidth: '320px',
          }}
        >
          {/* Search bar */}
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
            <Search size={13} style={{ color: '#64748b', flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client site by name, phone, city, kW, or lead owner..."
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                height: '28px',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                padding: '2px 8px',
                fontSize: '11px',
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

          {/* Sub-header with result counts */}
          <div
            style={{
              padding: '4px 10px',
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #f1f5f9',
              fontSize: '10px',
              color: '#64748b',
              fontWeight: 600,
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Eligible Client Sites (Grouped by Lead Owner)</span>
            <span>{filteredClients.length} of {clients?.length || 0} sites</span>
          </div>

          {/* Client Items List Grouped by Lead Owner */}
          <div
            onScroll={handleScroll}
            style={{
              maxHeight: '260px',
              overflowY: 'auto',
              padding: '2px 0',
            }}
          >
            {isPreparing ? (
              <div
                style={{
                  padding: '28px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  color: '#64748b',
                }}
              >
                <div
                  style={{
                    width: '22px',
                    height: '22px',
                    border: '2.5px solid #cbd5e1',
                    borderTopColor: '#2563eb',
                    borderRadius: '50%',
                    animation: 'spin 0.7s linear infinite',
                  }}
                />
                <span style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
                  Loading client sites...
                </span>
                <span style={{ fontSize: '9.5px', color: '#94a3b8' }}>
                  Organizing {clients?.length || 0} sites by lead owner
                </span>
              </div>
            ) : groupedClients.length === 0 ? (
              <div
                style={{
                  padding: '16px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '11px',
                }}
              >
                {searchQuery
                  ? `No client sites matching "${searchQuery}"`
                  : 'No client sites available'}
              </div>
            ) : (
              <>
                {groupedClients.map((group) => (
                  <div key={group.groupKey} style={{ marginBottom: '2px' }}>
                    {/* Optgroup Header for Lead Owner */}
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
                        borderTop: '1px solid #e2e8f0',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: '#64748b', fontWeight: 600, fontSize: '8.5px', textTransform: 'uppercase' }}>
                          Lead Owner:
                        </span>
                        <span style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {group.ownerName}
                        </span>
                        {group.ownerRole && (
                          <span
                            style={{
                              padding: '1px 5px',
                              borderRadius: '3px',
                              backgroundColor: '#e0f2fe',
                              color: '#0369a1',
                              fontSize: '8.5px',
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {group.ownerRole}
                          </span>
                        )}
                        {group.ownerFirm && (
                          <span
                            style={{
                              fontSize: '9px',
                              color: '#64748b',
                              fontWeight: 500,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            • {group.ownerFirm}
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          padding: '1px 5px',
                          borderRadius: '10px',
                          backgroundColor: '#e2e8f0',
                          color: '#475569',
                          fontSize: '8.5px',
                          fontWeight: 600,
                          flexShrink: 0,
                          marginLeft: '6px',
                        }}
                      >
                        {group.clients.length} {group.clients.length === 1 ? 'site' : 'sites'}
                      </span>
                    </div>

                    {/* Client Items under this Lead Owner */}
                    <div style={{ padding: '1px 0' }}>
                      {group.clients.map((c) => {
                        const isSelected = String(c.id) === String(value);
                        return (
                          <div
                            key={c.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelect(c)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '7px 12px',
                              cursor: 'pointer',
                              backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                              borderLeft: isSelected ? '3px solid #2563eb' : '3px solid transparent',
                              transition: 'background-color 0.1s',
                              fontSize: '11px',
                              gap: '8px',
                            }}
                            onMouseEnter={(e) => {
                              if (!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc';
                            }}
                            onMouseLeave={(e) => {
                              if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                  {c.name}
                                </span>
                                {c.phone && (
                                  <span style={{ fontWeight: 400, color: '#64748b', fontSize: '10.5px' }}>
                                    ({c.phone})
                                  </span>
                                )}
                                {c.system_capacity && (
                                  <span
                                    style={{
                                      fontSize: '9px',
                                      fontWeight: 700,
                                      color: '#ea580c',
                                      backgroundColor: '#fff7ed',
                                      padding: '1px 5px',
                                      borderRadius: '3px',
                                      border: '1px solid #ffedd5',
                                    }}
                                  >
                                    {c.system_capacity} kW
                                  </span>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#64748b' }}>
                                {c.city && (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                    <MapPin size={9} /> {c.city}{c.state ? `, ${c.state}` : ''}
                                  </span>
                                )}
                                {c.lead_number && (
                                  <span>· App #: {c.lead_number}</span>
                                )}
                              </div>
                            </div>

                            {isSelected && (
                              <Check size={14} style={{ color: '#2563eb', flexShrink: 0 }} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {visibleLimit < filteredClients.length && (
                  <div
                    style={{
                      padding: '8px 12px',
                      textAlign: 'center',
                      fontSize: '10px',
                      color: '#64748b',
                      backgroundColor: '#f8fafc',
                      borderTop: '1px solid #e2e8f0',
                      fontWeight: 600,
                    }}
                  >
                    Showing {visibleClients.length} of {filteredClients.length} sites — scroll down to load more
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
