import { useMemo, useState } from 'react';
import { Check, Loader2, RotateCcw, Search, X } from 'lucide-react';
import Modal from './Modal';

export default function TableColumnCustomizerModal({
  isOpen,
  onClose,
  groupTitle = 'Table',
  columns = [],
  visibleKeys = [],
  onSave,
  onReset,
  isSaving = false,
}) {
  const [selectedKeys, setSelectedKeys] = useState(() => new Set(visibleKeys || []));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Sync initial state whenever modal opens or visibleKeys changes
  const [prevVisibleKeys, setPrevVisibleKeys] = useState(visibleKeys);
  if (visibleKeys !== prevVisibleKeys) {
    setPrevVisibleKeys(visibleKeys);
    setSelectedKeys(new Set(visibleKeys || []));
  }

  // Derive unique categories present in these columns
  const categories = useMemo(() => {
    const set = new Set();
    columns.forEach((col) => {
      if (col.category) set.add(col.category);
    });
    return ['All', ...Array.from(set)];
  }, [columns]);

  // Filter columns by search term and selected category
  const filteredColumns = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return columns.filter((col) => {
      const matchesSearch =
        !term ||
        col.label.toLowerCase().includes(term) ||
        (col.category && col.category.toLowerCase().includes(term));
      const matchesCategory = selectedCategory === 'All' || col.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [columns, searchTerm, selectedCategory]);

  const toggleColumn = (id) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size <= 1) {
          alert('At least one column must remain visible.');
          return prev;
        }
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedKeys(new Set(columns.map((col) => col.id)));
  };

  const deselectAllFiltered = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      filteredColumns.forEach((col) => next.delete(col.id));
      if (next.size === 0 && columns.length > 0) {
        next.add(columns[0].id);
      }
      return next;
    });
  };

  const handleSave = () => {
    const ordered = columns.filter((col) => selectedKeys.has(col.id)).map((col) => col.id);
    onSave(ordered);
  };

  const handleReset = () => {
    if (window.confirm('Reset all columns to default visibility?')) {
      onReset();
    }
  };

  if (!isOpen) return null;

  const totalVisibleCount = columns.filter((c) => selectedKeys.has(c.id)).length;

  return (
    <Modal
      title={`Customize Columns — ${groupTitle}`}
      subtitle="Select the columns you want to view. Your preferences are saved to your account and automatically synced across all devices."
      width="880px"
      className="column-customizer-modal"
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflow: 'hidden' }}>
        {/* Top Controls Bar */}
        <div
          style={{
            padding: '14px 22px 12px 22px',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #eef2f6',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '340px' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="text"
                placeholder="Search columns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 28px 6px 30px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  outline: 'none',
                  backgroundColor: '#f8fafc',
                }}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '2px',
                    color: '#94a3b8',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Quick Action Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: '#0284c7',
                  backgroundColor: '#f0f9ff',
                  border: '1px solid #bae6fd',
                  borderRadius: '6px',
                  padding: '4px 9px',
                  whiteSpace: 'nowrap',
                }}
              >
                {totalVisibleCount} of {columns.length} Active
              </span>

              <button
                type="button"
                onClick={selectAll}
                style={{
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#1e293b',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                Select All
              </button>

              <button
                type="button"
                onClick={deselectAllFiltered}
                style={{
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#64748b',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>

              <button
                type="button"
                onClick={handleReset}
                title="Reset to default columns"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#b45309',
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fde68a',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={11} />
                Reset
              </button>
            </div>
          </div>

          {/* Category Filter Pills */}
          {categories.length > 2 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '2.5px 9px',
                      fontSize: '10.5px',
                      fontWeight: active ? 700 : 500,
                      borderRadius: '12px',
                      border: active ? '1px solid #0284c7' : '1px solid #e2e8f0',
                      backgroundColor: active ? '#0284c7' : '#f8fafc',
                      color: active ? '#ffffff' : '#475569',
                      cursor: 'pointer',
                      transition: 'all 0.12s ease',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Columns Grid */}
        <div
          style={{
            flex: 1,
            maxHeight: '440px',
            overflowY: 'auto',
            padding: '16px 22px 20px 22px',
            backgroundColor: '#f8fafc',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '9px',
            alignContent: 'start',
          }}
        >
          {filteredColumns.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', padding: '36px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              No columns match your filter "{searchTerm}".
            </div>
          ) : (
            filteredColumns.map((col) => {
              const isChecked = selectedKeys.has(col.id);
              return (
                <div
                  key={col.id}
                  className="column-customizer-card"
                  onClick={() => toggleColumn(col.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 11px',
                    borderRadius: '8px',
                    border: isChecked ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                    backgroundColor: isChecked ? '#f0f9ff' : '#ffffff',
                    boxShadow: isChecked ? '0 1px 3px rgba(2, 132, 199, 0.12)' : '0 1px 2px rgba(0, 0, 0, 0.03)',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '16px',
                        height: '16px',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isChecked ? '#0284c7' : '#ffffff',
                        border: isChecked ? '1px solid #0284c7' : '1px solid #cbd5e1',
                        color: '#ffffff',
                        flexShrink: 0,
                      }}
                    >
                      {isChecked && <Check size={11} strokeWidth={3} />}
                    </div>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: isChecked ? 600 : 500,
                        color: isChecked ? '#0f172a' : '#475569',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={col.label}
                    >
                      {col.label}
                    </span>
                  </div>

                  {col.category && (
                    <span
                      style={{
                        fontSize: '9px',
                        fontWeight: 600,
                        color: isChecked ? '#0284c7' : '#94a3b8',
                        backgroundColor: isChecked ? '#e0f2fe' : '#f1f5f9',
                        padding: '1.5px 5px',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      {col.category}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Bottom Footer Actions */}
        <div
          style={{
            padding: '12px 22px',
            backgroundColor: '#ffffff',
            borderTop: '1px solid #e2e8f0',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '11px', color: '#64748b' }}>
            💾 Syncs across all systems when logged in.
          </span>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={isSaving}
              style={{
                padding: '6px 14px',
                fontSize: '12px',
                borderRadius: '6px',
                height: '34px',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleSave}
              disabled={isSaving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 18px',
                fontSize: '12px',
                fontWeight: 700,
                borderRadius: '6px',
                backgroundColor: '#0284c7',
                height: '34px',
              }}
            >
              {isSaving ? <Loader2 size={13} className="spin" /> : <Check size={13} />}
              <span>{isSaving ? 'Saving...' : 'Apply & Save Columns'}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
