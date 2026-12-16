import { useEffect, useMemo, useState } from 'react'
import {
  ShieldCheck,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Package,
  Layers,
  CheckCircle2,
  Clock,
  MapPin,
  Upload,
  FileSpreadsheet,
  QrCode,
  Hash,
  Copy,
  Check,
  Download,
  AlertCircle,
  FileText,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'

export default function SerialsPage() {
  useEffect(() => {
    document.title = "Product Serials | Duak Energy Pvt Ltd";
  }, []);

  const { can } = useAuth()

  // Data States
  const [serials, setSerials] = useState([])
  const [meta, setMeta] = useState({ categories: [], products: [] })
  const [stats, setStats] = useState({ total: 0, inStock: 0, assigned: 0, installed: 0, returned: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [productIdFilter, setProductIdFilter] = useState('')
  const [categoryIdFilter, setCategoryIdFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Modals
  const [inwardModalOpen, setInwardModalOpen] = useState(false)
  const [uploadTab, setUploadTab] = useState('scan') // 'scan', 'range', 'csv'
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Inward Form State
  const [inwardForm, setInwardForm] = useState({
    productId: '',
    palletNo: '',
    warrantyYears: 25,
    remarks: '',
    // Tab 1: Paste/Scan
    rawText: '',
    // Tab 2: Range Generator
    prefix: 'DUAK-540-',
    startNum: 1001,
    endNum: 1050,
    padding: 4,
    // Tab 3: CSV
    csvFileName: '',
    csvSerials: [],
  })

  const [copiedId, setCopiedId] = useState(null)

  const loadMeta = async () => {
    try {
      const res = await api('/serials/meta')
      setMeta(res || { categories: [], products: [] })
    } catch (e) {
      console.error(e)
    }
  }

  const loadSerials = async () => {
    setLoading(true)
    setError('')
    try {
      const q = new URLSearchParams()
      if (productIdFilter) q.set('product_id', productIdFilter)
      if (categoryIdFilter) q.set('category_id', categoryIdFilter)
      if (statusFilter) q.set('status', statusFilter)
      if (search) q.set('search', search)

      const res = await api(`/serials?${q.toString()}`)
      setSerials(res.data || [])
      setStats(res.stats || { total: 0, inStock: 0, assigned: 0, installed: 0, returned: 0 })
    } catch (err) {
      setError(err.message || 'Failed to load serials')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMeta()
    loadSerials()
  }, [productIdFilter, categoryIdFilter, statusFilter])

  // Live parsed serials in Tab 1 (Scan/Paste)
  const parsedPastedSerials = useMemo(() => {
    if (!inwardForm.rawText.trim()) return []
    const lines = inwardForm.rawText.split(/[\r\n,]+/).map(s => s.trim()).filter(Boolean)
    return Array.from(new Set(lines))
  }, [inwardForm.rawText])

  // Live parsed serials in Tab 2 (Range Generator)
  const generatedRangeSerials = useMemo(() => {
    const prefix = String(inwardForm.prefix || '').trim()
    const start = parseInt(inwardForm.startNum, 10)
    const end = parseInt(inwardForm.endNum, 10)
    const padding = parseInt(inwardForm.padding || 0, 10)

    if (isNaN(start) || isNaN(end) || start > end) return []
    const count = end - start + 1
    if (count > 2000) return []

    const list = []
    for (let i = start; i <= end; i++) {
      const numStr = padding > 0 ? String(i).padStart(padding, '0') : String(i)
      list.push(`${prefix}${numStr}`)
    }
    return list
  }, [inwardForm.prefix, inwardForm.startNum, inwardForm.endNum, inwardForm.padding])

  const handleOpenBulkInward = () => {
    setFormError('')
    setSuccessMsg('')
    setInwardForm({
      productId: meta.products.length ? String(meta.products[0].id) : '',
      palletNo: `PL-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
      warrantyYears: 25,
      remarks: 'Bulk shipment inward',
      rawText: '',
      prefix: 'DUAK-540-',
      startNum: 1001,
      endNum: 1050,
      padding: 4,
      csvFileName: '',
      csvSerials: [],
    })
    setUploadTab('scan')
    setInwardModalOpen(true)
  }

  // CSV File Handler
  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target.result
      const lines = text.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean)
      
      const serialList = []
      lines.forEach((line, idx) => {
        // Skip header if contains 'serial'
        if (idx === 0 && line.toLowerCase().includes('serial')) return
        const parts = line.split(',')
        const s = parts[0]?.trim()
        if (s) serialList.push(s)
      })

      const uniqueList = Array.from(new Set(serialList))
      setInwardForm(prev => ({
        ...prev,
        csvFileName: file.name,
        csvSerials: uniqueList
      }))
    }
    reader.readAsText(file)
  }

  // Download Sample CSV
  const handleDownloadSampleCsv = () => {
    const csvContent = "data:text/csv;charset=utf-8,serial_no,pallet_no,warranty_years\nDUAK-540-1001,PL-2026-01,25\nDUAK-540-1002,PL-2026-01,25\nDUAK-540-1003,PL-2026-01,25"
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", "serial_inward_template.csv")
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Submit Inward
  const handleSubmitInward = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    setSuccessMsg('')

    try {
      let finalSerials = []
      if (uploadTab === 'scan') {
        finalSerials = parsedPastedSerials
      } else if (uploadTab === 'range') {
        finalSerials = generatedRangeSerials
      } else if (uploadTab === 'csv') {
        finalSerials = inwardForm.csvSerials
      }

      if (!finalSerials.length) {
        throw new Error('Please provide at least 1 valid serial number to inward')
      }

      const res = await api('/serials/bulk-inward', {
        method: 'POST',
        body: JSON.stringify({
          productId: Number(inwardForm.productId),
          palletNo: inwardForm.palletNo.trim() || undefined,
          warrantyYears: Number(inwardForm.warrantyYears) || 0,
          remarks: inwardForm.remarks.trim() || undefined,
          serialList: finalSerials,
        })
      })

      setSuccessMsg(res.message || `Successfully inwarded ${res.insertedCount} serials`)
      setTimeout(() => {
        setInwardModalOpen(false)
        loadSerials()
      }, 1400)
    } catch (err) {
      setFormError(err.message || 'Failed to inward serials')
    } finally {
      setSaving(false)
    }
  }

  // Delete Serial
  const handleDeleteSerial = async (id, serialNo) => {
    if (!window.confirm(`Are you sure you want to delete serial "${serialNo}" from stock?`)) return
    try {
      await api(`/serials/${id}`, { method: 'DELETE' })
      loadSerials()
    } catch (err) {
      alert(err.message || 'Failed to delete serial')
    }
  }

  const handleCopySerial = (serialNo, id) => {
    navigator.clipboard.writeText(serialNo)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  const resetFilters = () => {
    setSearch('')
    setProductIdFilter('')
    setCategoryIdFilter('')
    setStatusFilter('')
  }

  return (
    <section className="page">
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Product management</p>
          <h1>Serial Numbers Inventory</h1>
          <p>Manage inward equipment stock, bulk serial uploads, barcode scanning, and lifecycle tracking.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link to="/products" className="secondary-button" style={{ textDecoration: 'none' }}>
            <Package size={16} />
            Products Catalog
          </Link>
          <button className="secondary-button" onClick={loadSerials} title="Refresh serials">
            <RotateCcw size={16} />
            Refresh
          </button>
          {can('serials.inward') && (
            <button className="primary-button" onClick={handleOpenBulkInward}>
              <Upload size={17} />
              Bulk Inward Serials
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="stats-row">
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setStatusFilter('')}>
          <span><ShieldCheck size={20} /></span>
          <div>
            <strong>{stats.total || 0}</strong>
            <small>Total Serials Inwarded</small>
          </div>
        </div>
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setStatusFilter('in_stock')}>
          <span className="green"><CheckCircle2 size={20} /></span>
          <div>
            <strong>{stats.inStock || 0}</strong>
            <small>In Stock (Available)</small>
          </div>
        </div>
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setStatusFilter('assigned')}>
          <span><Clock size={20} /></span>
          <div>
            <strong>{stats.assigned || 0}</strong>
            <small>Assigned / Downline</small>
          </div>
        </div>
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setStatusFilter('installed')}>
          <span className="green"><MapPin size={20} /></span>
          <div>
            <strong>{stats.installed || 0}</strong>
            <small>Installed at Sites</small>
          </div>
        </div>
      </div>

      {/* Main Panel with Filter Controls and Table */}
      <div className="panel">
        <div className="rm-filter-panel" style={{ gridTemplateColumns: '170px 170px 140px minmax(220px, 1.4fr) auto' }}>
          <label>
            <span>Category</span>
            <select value={categoryIdFilter} onChange={(e) => setCategoryIdFilter(e.target.value)}>
              <option value="">All Categories</option>
              {meta.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Equipment / Product</span>
            <select value={productIdFilter} onChange={(e) => setProductIdFilter(e.target.value)}>
              <option value="">All Products</option>
              {meta.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="in_stock">In Stock</option>
              <option value="assigned">Assigned / In Transit</option>
              <option value="installed">Installed</option>
              <option value="returned">Returned</option>
            </select>
          </label>

          <label className="rm-keyword">
            <span>Search by keyword</span>
            <div className="search">
              <Search size={14} />
              <input
                placeholder="Serial #, pallet #, product, owner, client…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadSerials()}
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
            Loading serial inventory…
          </div>
        ) : error ? (
          <div className="alert error table-alert">{error}</div>
        ) : serials.length === 0 ? (
          <div className="table-empty">
            No matching serial numbers found.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '45px' }}>#</th>
                  <th>Serial Number</th>
                  <th>Product & Equipment</th>
                  <th>Category</th>
                  <th>Pallet / Batch</th>
                  <th>Warranty</th>
                  <th>Current Holder / Client</th>
                  <th>Status</th>
                  <th>Inward Date</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {serials.map((s, idx) => (
                  <tr key={s.id}>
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <code style={{ fontSize: '11.5px', color: '#0e62ab', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>
                          {s.serialNo}
                        </code>
                        <button
                          type="button"
                          className="action-button"
                          style={{ width: '22px', height: '22px', padding: 0 }}
                          title="Copy Serial Number"
                          onClick={() => handleCopySerial(s.serialNo, s.id)}
                        >
                          {copiedId === s.id ? <Check size={12} color="#15803d" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="user-cell">
                        <div>
                          <strong>{s.productName}</strong>
                          {s.wattCapacity && <small className="cell-sub">{s.wattCapacity} · {s.brand}</small>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#253047' }}>
                        {s.categoryName}
                      </span>
                    </td>
                    <td>
                      {s.palletNo ? (
                        <span style={{ fontSize: '11px', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '2px 6px', borderRadius: '3px', color: '#475569', fontFamily: 'monospace' }}>
                          {s.palletNo}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', color: '#334155', fontWeight: 600 }}>
                        {(s.warranty_unit === 'months' || s.warrantyUnit === 'months') ? `${s.warranty_value || s.warrantyValue || Math.round((s.warrantyYears || 1) * 12)} Mths` : (s.warrantyYears ? `${s.warranty_value || s.warrantyValue || s.warrantyYears} Yrs` : '—')}
                      </span>
                    </td>
                    <td>
                      {s.status === 'installed' && s.clientName ? (
                        <div>
                          <strong style={{ color: '#0f766e', fontSize: '12.5px' }}>Client: {s.clientName}</strong>
                          {s.clientPhone && <small className="cell-sub">Ph: {s.clientPhone}</small>}
                        </div>
                      ) : s.ownerName ? (
                        <div>
                          <strong style={{ color: '#253047', fontSize: '12.5px' }}>{s.ownerName}</strong>
                          {s.ownerPhone && <small className="cell-sub">{s.ownerPhone}</small>}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Admin Stock</span>
                      )}
                    </td>
                    <td>
                      {s.status === 'in_stock' ? (
                        <span className="role-badge rank-4">In Stock</span>
                      ) : s.status === 'installed' ? (
                        <span className="role-badge rank-0">Installed</span>
                      ) : s.status === 'assigned' ? (
                        <span className="role-badge rank-3">Assigned</span>
                      ) : (
                        <span className="role-badge" style={{ color: '#dc2626', background: '#fee2e2' }}>Returned</span>
                      )}
                    </td>
                    <td>
                      <small style={{ color: 'var(--muted)', fontSize: '11px' }}>
                        {s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-IN') : '—'}
                      </small>
                    </td>
                    <td className="actions-column">
                      <div className="row-actions">
                        {can('serials.manage') && s.status === 'in_stock' && (
                          <button
                            type="button"
                            className="icon-button delete-action"
                            title="Delete Serial from Stock"
                            onClick={() => handleDeleteSerial(s.id, s.serialNo)}
                          >
                            <Trash2 size={15} />
                          </button>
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

      {/* Bulk Inward Modal matching Theme */}
      {inwardModalOpen && (
        <Modal
          isOpen={inwardModalOpen}
          onClose={() => !saving && setInwardModalOpen(false)}
          title="Bulk Inward Equipment Serials"
          width="740px"
        >
          <form onSubmit={handleSubmitInward} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '84vh', overflowY: 'auto' }}>
            {formError && (
              <div className="alert error table-alert">{formError}</div>
            )}
            {successMsg && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '10px 14px', borderRadius: '6px', fontSize: '13px', fontWeight: 600 }}>
                ✓ {successMsg}
              </div>
            )}

            {/* General Equipment Inward Details Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 0.8fr', gap: '12px' }}>
              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Equipment / Product <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <select
                  required
                  value={inwardForm.productId}
                  onChange={(e) => setInwardForm({ ...inwardForm, productId: e.target.value })}
                >
                  <option value="">-- Select Serial-Tracked Product --</option>
                  {meta.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category_name})
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Pallet / Batch Number</span>
                <input
                  type="text"
                  placeholder="e.g. PL-2026-AUG-01"
                  value={inwardForm.palletNo}
                  onChange={(e) => setInwardForm({ ...inwardForm, palletNo: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Warranty (Years)</span>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={inwardForm.warrantyYears}
                  onChange={(e) => setInwardForm({ ...inwardForm, warrantyYears: Number(e.target.value) || 0 })}
                />
              </label>
            </div>

            {/* 3 Upload Mode Tabs */}
            <div style={{ border: '1px solid var(--line)', borderRadius: '8px', overflow: 'hidden' }}>
              <div style={{ display: 'flex', background: '#f8fafc', borderBottom: '1px solid var(--line)' }}>
                <button
                  type="button"
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    border: 'none',
                    background: uploadTab === 'scan' ? '#ffffff' : 'transparent',
                    borderBottom: uploadTab === 'scan' ? '2px solid var(--blue)' : '2px solid transparent',
                    color: uploadTab === 'scan' ? 'var(--blue)' : '#64748b',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                  onClick={() => setUploadTab('scan')}
                >
                  <QrCode size={15} /> Paste / Scan Barcodes ({parsedPastedSerials.length})
                </button>

                <button
                  type="button"
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    border: 'none',
                    background: uploadTab === 'range' ? '#ffffff' : 'transparent',
                    borderBottom: uploadTab === 'range' ? '2px solid var(--blue)' : '2px solid transparent',
                    color: uploadTab === 'range' ? 'var(--blue)' : '#64748b',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                  onClick={() => setUploadTab('range')}
                >
                  <Hash size={15} /> Sequence / Range Generator ({generatedRangeSerials.length})
                </button>

                <button
                  type="button"
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    border: 'none',
                    background: uploadTab === 'csv' ? '#ffffff' : 'transparent',
                    borderBottom: uploadTab === 'csv' ? '2px solid var(--blue)' : '2px solid transparent',
                    color: uploadTab === 'csv' ? 'var(--blue)' : '#64748b',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                  onClick={() => setUploadTab('csv')}
                >
                  <FileSpreadsheet size={15} /> CSV / Excel Upload ({inwardForm.csvSerials.length})
                </button>
              </div>

              {/* Tab 1: Paste / Scan Body */}
              {uploadTab === 'scan' && (
                <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#475569', fontWeight: 600 }}>
                      Paste barcode numbers (one serial per line or comma-separated) or scan continuously:
                    </span>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: parsedPastedSerials.length > 0 ? '#15803d' : '#64748b' }}>
                      {parsedPastedSerials.length} Valid Serials Detected
                    </span>
                  </div>

                  <textarea
                    rows={6}
                    placeholder="DUAK-540-1001&#10;DUAK-540-1002&#10;DUAK-540-1003&#10;DUAK-540-1004"
                    style={{ fontFamily: 'monospace', fontSize: '12.5px', lineHeight: 1.4 }}
                    value={inwardForm.rawText}
                    onChange={(e) => setInwardForm({ ...inwardForm, rawText: e.target.value })}
                  />
                  <small style={{ fontSize: '10.5px', color: 'var(--muted)' }}>
                    Tip: Handheld 2D/1D USB & Bluetooth scanners will automatically input into this box.
                  </small>
                </div>
              )}

              {/* Tab 2: Sequence / Range Generator Body */}
              {uploadTab === 'range' && (
                <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 0.8fr', gap: '10px' }}>
                    <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                      <span>Serial Prefix</span>
                      <input
                        type="text"
                        placeholder="e.g. DUAK-540-"
                        value={inwardForm.prefix}
                        onChange={(e) => setInwardForm({ ...inwardForm, prefix: e.target.value })}
                      />
                    </label>

                    <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                      <span>Start Number</span>
                      <input
                        type="number"
                        min="1"
                        value={inwardForm.startNum}
                        onChange={(e) => setInwardForm({ ...inwardForm, startNum: e.target.value })}
                      />
                    </label>

                    <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                      <span>End Number</span>
                      <input
                        type="number"
                        min="1"
                        value={inwardForm.endNum}
                        onChange={(e) => setInwardForm({ ...inwardForm, endNum: e.target.value })}
                      />
                    </label>

                    <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                      <span>Digits (Padding)</span>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={inwardForm.padding}
                        onChange={(e) => setInwardForm({ ...inwardForm, padding: e.target.value })}
                      />
                    </label>
                  </div>

                  {generatedRangeSerials.length > 0 && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 12px', borderRadius: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <strong style={{ fontSize: '12px', color: '#15803d' }}>
                          Will generate {generatedRangeSerials.length} serial numbers:
                        </strong>
                        <small style={{ color: '#166534', fontFamily: 'monospace' }}>
                          {generatedRangeSerials[0]} ... {generatedRangeSerials[generatedRangeSerials.length - 1]}
                        </small>
                      </div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', maxHeight: '70px', overflowY: 'auto' }}>
                        {generatedRangeSerials.slice(0, 15).map((s) => (
                          <span key={s} style={{ fontSize: '10.5px', background: '#fff', border: '1px solid #86efac', padding: '1px 5px', borderRadius: '3px', fontFamily: 'monospace' }}>
                            {s}
                          </span>
                        ))}
                        {generatedRangeSerials.length > 15 && (
                          <span style={{ fontSize: '10.5px', color: '#15803d', fontWeight: 700 }}>
                            +{generatedRangeSerials.length - 15} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: CSV Upload Body */}
              {uploadTab === 'csv' && (
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#475569', fontWeight: 600 }}>
                      Upload a CSV file containing serial numbers:
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ fontSize: '11px', padding: '5px 10px', height: '28px' }}
                      onClick={handleDownloadSampleCsv}
                    >
                      <Download size={13} /> Sample CSV Template
                    </button>
                  </div>

                  <div style={{ border: '2px dashed #cbd5e1', borderRadius: '8px', padding: '20px', textAlign: 'center', background: '#fafbfc' }}>
                    <FileSpreadsheet size={32} color="#0e62ab" style={{ margin: '0 auto 8px' }} />
                    <p style={{ fontSize: '12.5px', color: '#334155', fontWeight: 600, margin: '0 0 4px' }}>
                      {inwardForm.csvFileName ? inwardForm.csvFileName : 'Click or drop CSV file here'}
                    </p>
                    {inwardForm.csvSerials.length > 0 ? (
                      <span style={{ fontSize: '12px', color: '#15803d', fontWeight: 700 }}>
                        ✓ {inwardForm.csvSerials.length} serial numbers loaded successfully!
                      </span>
                    ) : (
                      <small style={{ color: 'var(--muted)', fontSize: '11px' }}>Standard columns: serial_no, pallet_no, warranty_years</small>
                    )}
                    <input
                      type="file"
                      accept=".csv"
                      style={{ marginTop: '10px', display: 'block', margin: '10px auto 0' }}
                      onChange={handleCsvFileUpload}
                    />
                  </div>
                </div>
              )}
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Inward Shipment Remarks</span>
              <input
                type="text"
                placeholder="e.g. Invoice #2026-SUP-892, Manufacturer Batch A"
                value={inwardForm.remarks}
                onChange={(e) => setInwardForm({ ...inwardForm, remarks: e.target.value })}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setInwardModalOpen(false)} disabled={saving}>
                Cancel
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={saving || (uploadTab === 'scan' && parsedPastedSerials.length === 0) || (uploadTab === 'range' && generatedRangeSerials.length === 0) || (uploadTab === 'csv' && inwardForm.csvSerials.length === 0)}
              >
                {saving ? 'Inwarding Serials…' : `Inward ${uploadTab === 'scan' ? parsedPastedSerials.length : uploadTab === 'range' ? generatedRangeSerials.length : inwardForm.csvSerials.length} Serials Now`}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}
