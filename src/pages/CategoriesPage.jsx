import { useEffect, useMemo, useState } from 'react'
import {
  Grid,
  Plus,
  RotateCcw,
  Search,
  Pencil,
  Trash2,
  ShieldCheck,
  Package,
  Layers,
  CheckCircle2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'

export default function CategoriesPage() {
  useEffect(() => {
    document.title = "Product Categories | Duak Energy Pvt Ltd";
  }, []);

  const { can } = useAuth()

  const [categories, setCategories] = useState([])
  const [stats, setStats] = useState({ totalCategories: 0, serialTracked: 0, nonSerial: 0, active: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [serialFilter, setSerialFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    measurement_type: 'unit',
    unit_label: 'Nos',
    requires_serials: 0,
    sort_order: 0,
    is_active: 1,
  })

  const loadCategories = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api('/categories')
      setCategories(res.data || [])
      setStats(res.stats || { totalCategories: 0, serialTracked: 0, nonSerial: 0, active: 0 })
    } catch (err) {
      setError(err.message || 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  const filteredCategories = useMemo(() => {
    return categories.filter((c) => {
      if (serialFilter !== '') {
        const isSerial = serialFilter === '1'
        if (Boolean(c.requires_serials) !== isSerial) return false
      }
      if (statusFilter !== '') {
        const isAct = statusFilter === '1'
        if (Boolean(c.is_active) !== isAct) return false
      }
      if (search) {
        const s = search.toLowerCase()
        const matchName = c.name?.toLowerCase().includes(s)
        const matchCode = c.code?.toLowerCase().includes(s)
        const matchDesc = c.description?.toLowerCase().includes(s)
        if (!matchName && !matchCode && !matchDesc) return false
      }
      return true
    })
  }, [categories, serialFilter, statusFilter, search])

  const handleOpenAdd = () => {
    setEditingCategory(null)
    setFormError('')
    setForm({
      name: '',
      code: '',
      description: '',
      measurement_type: 'unit',
      unit_label: 'Nos',
      requires_serials: 0,
      sort_order: categories.length + 1,
      is_active: 1,
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (cat) => {
    setEditingCategory(cat)
    setFormError('')
    setForm({
      name: cat.name || '',
      code: cat.code || '',
      description: cat.description || '',
      measurement_type: cat.measurement_type || 'unit',
      unit_label: cat.unit_label || 'Nos',
      requires_serials: cat.requires_serials ? 1 : 0,
      sort_order: cat.sort_order || 0,
      is_active: cat.is_active ? 1 : 0,
    })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const payload = {
        name: (form.name || '').trim(),
        code: (form.code || '').trim() || undefined,
        description: (form.description || '').trim() || null,
        measurement_type: form.measurement_type,
        unit_label: (form.unit_label || '').trim() || 'Nos',
        requires_serials: form.requires_serials ? 1 : 0,
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active ? 1 : 0,
      }

      if (editingCategory) {
        await api('/categories/' + editingCategory.id, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await api('/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      setModalOpen(false)
      loadCategories()
    } catch (err) {
      setFormError(err.message || 'Failed to save category')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, name) => {
    if (!window.confirm('Are you sure you want to delete category "' + name + '"?')) return
    try {
      await api('/categories/' + id, { method: 'DELETE' })
      loadCategories()
    } catch (err) {
      alert(err.message || 'Failed to delete category')
    }
  }

  const resetFilters = () => {
    setSearch('')
    setSerialFilter('')
    setStatusFilter('')
  }

  return (
    <section className="page">
      {/* Page Heading matching Theme */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Product management</p>
          <h1>Product Categories</h1>
          <p>Configure solar equipment categories, units of measurement, and serial tracking requirements.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link to="/products" className="secondary-button" style={{ textDecoration: 'none' }}>
            <Package size={16} />
            View Products & Kits
          </Link>
          <button className="secondary-button" onClick={loadCategories} title="Refresh categories">
            <RotateCcw size={16} />
            Refresh
          </button>
          {can('categories.manage') && (
            <button className="primary-button" onClick={handleOpenAdd}>
              <Plus size={18} />
              Add Category
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Row matching Theme */}
      <div className="stats-row">
        <div className="stat">
          <span><Grid size={20} /></span>
          <div>
            <strong>{stats.totalCategories || 0}</strong>
            <small>Total Categories</small>
          </div>
        </div>
        <div className="stat">
          <span className="green"><ShieldCheck size={20} /></span>
          <div>
            <strong>{stats.serialTracked || 0}</strong>
            <small>Serial Tracked</small>
          </div>
        </div>
        <div className="stat">
          <span><Layers size={20} /></span>
          <div>
            <strong>{stats.nonSerial || 0}</strong>
            <small>Bulk Non-Serial</small>
          </div>
        </div>
        <div className="stat">
          <span className="green"><CheckCircle2 size={20} /></span>
          <div>
            <strong>{stats.active || 0}</strong>
            <small>Active Categories</small>
          </div>
        </div>
      </div>

      {/* Main Panel with Filter Controls and Table */}
      <div className="panel">
        <div className="rm-filter-panel" style={{ gridTemplateColumns: '170px 140px minmax(220px, 1.4fr) auto' }}>
          <label>
            <span>Tracking Mode</span>
            <select value={serialFilter} onChange={(e) => setSerialFilter(e.target.value)}>
              <option value="">All Tracking Types</option>
              <option value="1">Serial Tracked Only</option>
              <option value="0">Bulk Non-Serial Only</option>
            </select>
          </label>

          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All</option>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </label>

          <label className="rm-keyword">
            <span>Search by keyword</span>
            <div className="search">
              <Search size={14} />
              <input
                placeholder="Category name, system code, description…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </label>

          <button
            type="button"
            className="secondary-button rm-search-button"
            onClick={resetFilters}
            title="Reset filters"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>

        {/* Data Table */}
        {loading ? (
          <div className="table-empty">
            <span className="spinner" />
            Loading product categories…
          </div>
        ) : error ? (
          <div className="alert error table-alert">{error}</div>
        ) : filteredCategories.length === 0 ? (
          <div className="table-empty">
            No matching categories found.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '45px' }}>#</th>
                  <th>Category Name</th>
                  <th>System Code</th>
                  <th>Unit of Measure</th>
                  <th>Tracking Mode</th>
                  <th>Linked Products</th>
                  <th>Status</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((c, idx) => (
                  <tr key={c.id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          minWidth: '22px',
                          height: '22px',
                          padding: '0 5px',
                          borderRadius: '4px',
                          backgroundColor: '#f1f5f9',
                          color: '#475569',
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td>
                      <div className="user-cell">
                        <div>
                          <strong>{c.name}</strong>
                          {c.description && <small className="cell-sub">{c.description}</small>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <code style={{ fontSize: '10px', color: '#0e62ab', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '2px 5px', borderRadius: '3px', fontWeight: 600 }}>
                        {c.code}
                      </code>
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', color: '#253047', fontWeight: 600 }}>
                        {c.unit_label || 'Nos'} <small style={{ color: '#8a94a4', fontWeight: 400 }}>({c.measurement_type})</small>
                      </span>
                    </td>
                    <td>
                      {c.requires_serials ? (
                        <span className="role-badge rank-4" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <ShieldCheck size={11} /> Serial Tracked
                        </span>
                      ) : (
                        <span className="role-badge" style={{ color: '#64748b', background: '#f1f5f9' }}>
                          Bulk Non-Serial
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="role-badge rank-0" style={{ fontWeight: 700 }}>
                        {c.product_count || 0} items
                      </span>
                    </td>
                    <td>
                      <span className={'status ' + (c.is_active ? 'active' : 'inactive')}>
                        <i />
                        {c.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="actions-column">
                      <div className="row-actions">
                        {can('categories.manage') && (
                          <>
                            <button
                              type="button"
                              className="icon-button edit-action"
                              title="Edit Category"
                              onClick={() => handleOpenEdit(c)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-button delete-action"
                              title="Delete Category"
                              onClick={() => handleDelete(c.id, c.name)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Category Modal matching Theme with Perfect Layout */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingCategory ? 'Edit Category: ' + editingCategory.name : 'Add New Category'}
          width="540px"
        >
          <form onSubmit={handleSave} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {formError && (
              <div className="alert error table-alert">{formError}</div>
            )}

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Category Name <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Solar PV Modules / Panels"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>System Code</span>
                  <small style={{ fontSize: '10px', color: 'var(--muted)', fontWeight: 400, textTransform: 'none' }}>(Auto if blank)</small>
                </span>
                <input
                  type="text"
                  placeholder="e.g. SOLAR_PANELS"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Measurement Type <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <select
                  required
                  value={form.measurement_type}
                  onChange={(e) => {
                    const mType = e.target.value
                    let defaultUnit = 'Nos'
                    if (mType === 'meter' || mType === 'foot') defaultUnit = 'Mtrs'
                    if (mType === 'set') defaultUnit = 'Sets'
                    if (mType === 'watt') defaultUnit = 'Wp'
                    if (mType === 'kw') defaultUnit = 'kW'
                    if (mType === 'kg') defaultUnit = 'Kg'
                    if (mType === 'packet') defaultUnit = 'Packets'
                    setForm({
                      ...form,
                      measurement_type: mType,
                      unit_label: defaultUnit,
                    })
                  }}
                >
                  <option value="unit">Pieces / Count (Nos)</option>
                  <option value="meter">Length (Meters)</option>
                  <option value="foot">Length (Feet)</option>
                  <option value="set">Assembly Sets (Sets)</option>
                  <option value="watt">Power Rating (Wp)</option>
                  <option value="kw">Power Rating (kW)</option>
                  <option value="kg">Weight (Kg)</option>
                  <option value="packet">Packets / Boxes</option>
                </select>
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Unit Label <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nos, Mtrs, Sets, Wp"
                  value={form.unit_label}
                  onChange={(e) => setForm({ ...form, unit_label: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Sort Order</span>
                <input
                  type="number"
                  min="0"
                  value={form.sort_order}
                  onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) || 0 })}
                />
              </label>
            </div>

            {/* Serial Tracking Checkbox Card */}
            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '12px 14px' }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontWeight: 'normal', color: 'inherit' }}>
                <input
                  type="checkbox"
                  style={{ marginTop: '2px', width: '16px', height: '16px', accentColor: 'var(--blue)' }}
                  checked={Boolean(form.requires_serials)}
                  onChange={(e) => setForm({ ...form, requires_serials: e.target.checked ? 1 : 0 })}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <strong style={{ fontSize: '12.5px', color: '#253047', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <ShieldCheck size={14} color="#097a4c" /> Requires Serial Number Tracking
                  </strong>
                  <p style={{ fontSize: '10.5px', color: 'var(--muted)', margin: 0, lineHeight: 1.35 }}>
                    Enable for high-value items (Panels, Inverters, Batteries, Net Meters) to mandate barcode / serial scanning during inward, distribution, and site installation.
                  </p>
                </div>
              </label>
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Description</span>
              <textarea
                rows={2}
                placeholder="Optional description of equipment in this category..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', color: '#334155', fontWeight: 'normal' }}>
                <input
                  type="checkbox"
                  style={{ width: '16px', height: '16px', accentColor: 'var(--blue)' }}
                  checked={Boolean(form.is_active)}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked ? 1 : 0 })}
                />
                <span><b>Active Status</b> (Available for product creation and BOMs)</span>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? 'Saving…' : editingCategory ? 'Update Category' : 'Create Category'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}
