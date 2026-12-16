import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Package,
  Layers,
  QrCode,
  ShieldCheck,
  RotateCcw,
  Search,
  Box,
  FileText,
  Calendar,
  Building2,
  Copy,
  Check,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Filter,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'

export default function MyStockPage() {
  useEffect(() => {
    document.title = "My Stock | Duak Energy Pvt Ltd";
  }, []);

  const { user } = useAuth()
  const canManageStock = Boolean(
    user?.isGlobalScope ||
    user?.hasGlobalScope ||
    user?.role?.code === 'ADMIN' ||
    (user?.role?.code === 'EMPLOYEE' && (user?.parentId === 1 || user?.parent_id === 1))
  );

  const [searchParams, setSearchParams] = useSearchParams()

  // Tab Sync (?tab=summary|serials|movements)
  const rawTab = searchParams.get('tab')
  const activeTab = (rawTab && ['summary', 'serials', 'movements'].includes(rawTab)) ? rawTab : 'summary'

  const handleTabChange = (newTab) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (newTab === 'summary') {
        next.delete('tab')
      } else {
        next.set('tab', newTab)
      }
      return next
    }, { replace: true })
  }

  // Data States
  const [serials, setSerials] = useState([])
  const [productSummary, setProductSummary] = useState([])
  const [movements, setMovements] = useState([])
  const [stats, setStats] = useState({ total_units: 0, in_stock: 0, installed: 0, returned: 0, total_products: 0 })
  const [filterProducts, setFilterProducts] = useState([])
  const [ownerOptions, setOwnerOptions] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Notifications
  const [actionSuccess, setActionSuccess] = useState('')

  // Filters for Serials Tab
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [productFilter, setProductFilter] = useState('')
  const [ownerFilter, setOwnerFilter] = useState('')
  const [copiedSerial, setCopiedSerial] = useState('')

  // Audit Trail Modal
  const [timelineModalData, setTimelineModalData] = useState(null)
  const [loadingTimeline, setLoadingTimeline] = useState(false)

  // Edit Serial Modal state
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingSerial, setEditingSerial] = useState(null)
  const [editForm, setEditForm] = useState({ serial_no: '', pallet_no: '', warranty_years: 5, remarks: '' })
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  // Delete Serial Modal state
  const [deleteSerialModalOpen, setDeleteSerialModalOpen] = useState(false)
  const [deletingSerial, setDeletingSerial] = useState(null)
  const [deleteSerialSaving, setDeleteSerialSaving] = useState(false)
  const [deleteSerialError, setDeleteSerialError] = useState('')

  // Delete Product Stock Modal state
  const [deleteProductModalOpen, setDeleteProductModalOpen] = useState(false)
  const [deletingProduct, setDeletingProduct] = useState(null)
  const [deleteProductSaving, setDeleteProductSaving] = useState(false)
  const [deleteProductError, setDeleteProductError] = useState('')

  const loadStockData = async () => {
    setLoading(true)
    setError('')
    try {
      const q = new URLSearchParams()
      if (search) q.set('search', search)
      if (statusFilter) q.set('status', statusFilter)
      if (productFilter) q.set('product_id', productFilter)
      if (ownerFilter) q.set('owner_id', ownerFilter)

      const res = await api(`/serials/my-stock?${q.toString()}`)
      setSerials(res.serials || [])
      setProductSummary(res.productSummary || [])
      setMovements(res.movements || [])
      setStats(res.stats || {})
      setFilterProducts(res.filterProducts || [])
      setOwnerOptions(res.ownerOptions || [])
    } catch (err) {
      setError(err.message || 'Failed to load inventory')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStockData()
  }, [statusFilter, productFilter, ownerFilter])

  const handleOpenTimeline = async (serialId) => {
    setLoadingTimeline(true)
    try {
      const res = await api(`/serials/track/${serialId}/timeline`)
      setTimelineModalData(res)
    } catch (err) {
      alert(err.message || 'Failed to load lifecycle audit trail')
    } finally {
      setLoadingTimeline(false)
    }
  }

  const handleCopySerial = (serialNo) => {
    navigator.clipboard.writeText(serialNo)
    setCopiedSerial(serialNo)
    setTimeout(() => setCopiedSerial(''), 2000)
  }

  const handleViewSerialsForProduct = (productId) => {
    setProductFilter(String(productId))
    handleTabChange('serials')
  }

  // Handlers for Edit Serial
  const handleOpenEditModal = (serial) => {
    setEditingSerial(serial)
    setEditForm({
      serial_no: serial.serial_no || '',
      pallet_no: serial.pallet_no || '',
      warranty_years: serial.warranty_years ?? 5,
      remarks: serial.remarks || ''
    })
    setEditError('')
    setEditModalOpen(true)
  }

  const handleSaveEditSerial = async (e) => {
    e?.preventDefault()
    if (!editingSerial) return
    const cleanSerial = String(editForm.serial_no || '').trim()
    if (!cleanSerial) {
      setEditError('Serial number is required')
      return
    }
    setEditSaving(true)
    setEditError('')
    try {
      const res = await api(`/serials/${editingSerial.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          serial_no: cleanSerial,
          pallet_no: editForm.pallet_no ? String(editForm.pallet_no).trim() : null,
          warranty_years: Number(editForm.warranty_years) || 0,
          remarks: editForm.remarks ? String(editForm.remarks).trim() : null
        })
      })
      setEditModalOpen(false)
      setEditingSerial(null)
      setActionSuccess(res.message || 'Serial number updated successfully')
      setTimeout(() => setActionSuccess(''), 5000)
      loadStockData()
    } catch (err) {
      setEditError(err.message || 'Failed to update serial number')
    } finally {
      setEditSaving(false)
    }
  }

  // Handlers for Delete Serial
  const handleOpenDeleteSerialModal = (serial) => {
    setDeletingSerial(serial)
    setDeleteSerialError('')
    setDeleteSerialModalOpen(true)
  }

  const handleConfirmDeleteSerial = async () => {
    if (!deletingSerial) return
    setDeleteSerialSaving(true)
    setDeleteSerialError('')
    try {
      const res = await api(`/serials/${deletingSerial.id}`, {
        method: 'DELETE'
      })
      setDeleteSerialModalOpen(false)
      setDeletingSerial(null)
      setActionSuccess(res.message || 'Serial number deleted successfully')
      setTimeout(() => setActionSuccess(''), 5000)
      loadStockData()
    } catch (err) {
      setDeleteSerialError(err.message || 'Failed to delete serial number')
    } finally {
      setDeleteSerialSaving(false)
    }
  }

  // Handlers for Delete Product Stock
  const handleOpenDeleteProductModal = (product) => {
    setDeletingProduct(product)
    setDeleteProductError('')
    setDeleteProductModalOpen(true)
  }

  const handleConfirmDeleteProductStock = async () => {
    if (!deletingProduct) return
    setDeleteProductSaving(true)
    setDeleteProductError('')
    try {
      const q = new URLSearchParams()
      if (ownerFilter) q.set('owner_id', ownerFilter)
      const queryStr = q.toString() ? `?${q.toString()}` : ''

      const res = await api(`/serials/product-stock/${deletingProduct.product_id}${queryStr}`, {
        method: 'DELETE'
      })
      setDeleteProductModalOpen(false)
      setDeletingProduct(null)
      setActionSuccess(res.message || 'In-stock items deleted successfully')
      setTimeout(() => setActionSuccess(''), 6000)
      loadStockData()
    } catch (err) {
      setDeleteProductError(err.message || 'Failed to delete product in-stock items')
    } finally {
      setDeleteProductSaving(false)
    }
  }

  return (
    <section className="page">
      {/* Heading */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Equipment & Physical Inventory</p>
          <h1>My Stock & Inventory</h1>
          <p>
            Track and manage your allocated equipment stock, available serial numbers, commissioned units, and inward movement history.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {ownerOptions.length > 1 && (
            <select
              value={ownerFilter}
              onChange={(event) => setOwnerFilter(event.target.value)}
              aria-label="Stock owner"
              style={{ minWidth: '220px', height: '36px' }}
            >
              <option value="">Default Stock Account</option>
              {ownerOptions.map(owner => (
                <option key={owner.id} value={String(owner.id)}>{owner.name} ({owner.role_name})</option>
              ))}
            </select>
          )}
          <button className="secondary-button" onClick={loadStockData} title="Refresh Inventory">
            <RotateCcw size={16} /> Refresh
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="alert success table-alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} />
            <span>{actionSuccess}</span>
          </div>
          <button type="button" onClick={() => setActionSuccess('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, color: 'inherit' }}>×</button>
        </div>
      )}

      {/* KPI Stats Row matching Theme */}
      {(() => {
        const isAvailableActive = activeTab === 'serials' && statusFilter === 'in_stock'
        const isInstalledActive = activeTab === 'serials' && statusFilter === 'installed'
        const isProductsActive = activeTab === 'summary'
        const isReturnedActive = activeTab === 'serials' && statusFilter === 'returned'

        return (
          <div className="stats-row">
            <div
              role="button"
              tabIndex={0}
              title={isAvailableActive ? "Active: Showing In Stock serials (Click to clear)" : "Filter by In Stock serials"}
              onClick={() => {
                if (isAvailableActive) {
                  setStatusFilter('')
                } else {
                  setStatusFilter('in_stock')
                  handleTabChange('serials')
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  if (isAvailableActive) {
                    setStatusFilter('')
                  } else {
                    setStatusFilter('in_stock')
                    handleTabChange('serials')
                  }
                }
              }}
              className={`stat ${isAvailableActive ? 'active' : ''}`}
              style={{
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'all 0.15s ease-in-out',
                borderColor: isAvailableActive ? '#10b981' : undefined,
                background: isAvailableActive ? '#ecfdf5' : '#ffffff',
                boxShadow: isAvailableActive ? '0 0 0 2px #10b98144, 0 2px 4px rgba(0,0,0,0.05)' : undefined,
              }}
            >
              <span className="green"><Package size={20} /></span>
              <div>
                <strong>{(stats.in_stock || 0).toLocaleString('en-IN')}</strong>
                <small>Available in Stock (Nos)</small>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              title={isInstalledActive ? "Active: Showing Installed serials (Click to clear)" : "Filter by Installed serials"}
              onClick={() => {
                if (isInstalledActive) {
                  setStatusFilter('')
                } else {
                  setStatusFilter('installed')
                  handleTabChange('serials')
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  if (isInstalledActive) {
                    setStatusFilter('')
                  } else {
                    setStatusFilter('installed')
                    handleTabChange('serials')
                  }
                }
              }}
              className={`stat ${isInstalledActive ? 'active' : ''}`}
              style={{
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'all 0.15s ease-in-out',
                borderColor: isInstalledActive ? '#3b82f6' : undefined,
                background: isInstalledActive ? '#eff6ff' : '#ffffff',
                boxShadow: isInstalledActive ? '0 0 0 2px #3b82f644, 0 2px 4px rgba(0,0,0,0.05)' : undefined,
              }}
            >
              <span><ShieldCheck size={20} /></span>
              <div>
                <strong>{(stats.installed || 0).toLocaleString('en-IN')}</strong>
                <small>Installed at Client Sites</small>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              title={isProductsActive ? "Active: Product Models Summary" : "View Product-Wise Summary"}
              onClick={() => {
                setProductFilter('')
                setStatusFilter('')
                handleTabChange('summary')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setProductFilter('')
                  setStatusFilter('')
                  handleTabChange('summary')
                }
              }}
              className={`stat ${isProductsActive ? 'active' : ''}`}
              style={{
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'all 0.15s ease-in-out',
                borderColor: isProductsActive ? '#0e62ab' : undefined,
                background: isProductsActive ? '#f0f7ff' : '#ffffff',
                boxShadow: isProductsActive ? '0 0 0 2px #0e62ab44, 0 2px 4px rgba(0,0,0,0.05)' : undefined,
              }}
            >
              <span><Box size={20} /></span>
              <div>
                <strong>{(stats.total_products || 0).toLocaleString('en-IN')}</strong>
                <small>Product Models in Custody</small>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              title={isReturnedActive ? "Active: Showing Returned serials (Click to clear)" : "Filter by Returned serials"}
              onClick={() => {
                if (isReturnedActive) {
                  setStatusFilter('')
                } else {
                  setStatusFilter('returned')
                  handleTabChange('serials')
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  if (isReturnedActive) {
                    setStatusFilter('')
                  } else {
                    setStatusFilter('returned')
                    handleTabChange('serials')
                  }
                }
              }}
              className={`stat ${isReturnedActive ? 'active' : ''}`}
              style={{
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'all 0.15s ease-in-out',
                borderColor: isReturnedActive ? '#ef4444' : undefined,
                background: isReturnedActive ? '#fef2f2' : '#ffffff',
                boxShadow: isReturnedActive ? '0 0 0 2px #ef444444, 0 2px 4px rgba(0,0,0,0.05)' : undefined,
              }}
            >
              <span><RotateCcw size={20} color="#dc2626" /></span>
              <div>
                <strong>{(stats.returned || 0).toLocaleString('en-IN')}</strong>
                <small>Returned / Restocked</small>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Main Panel with Tabs & Content */}
      <div className="panel">
        {/* Navigation Tabs matching Theme */}
        <div style={{ padding: '12px 16px 0', borderBottom: '1px solid var(--line)', background: '#fafbfc' }}>
          <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', gap: '4px' }}>
            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
              onClick={() => handleTabChange('summary')}
            >
              <Layers size={14} /> Product-Wise Stock Summary
              <span className="tab-badge">{productSummary.length}</span>
            </button>

            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'serials' ? 'active' : ''}`}
              onClick={() => handleTabChange('serials')}
            >
              <QrCode size={14} /> Serial Numbers Inventory
              <span className="tab-badge">{serials.length}</span>
            </button>

            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'movements' ? 'active' : ''}`}
              onClick={() => handleTabChange('movements')}
            >
              <FileText size={14} /> Stock Movements & Inward Ledger
              <span className="tab-badge">{movements.length}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: PRODUCT-WISE STOCK SUMMARY */}
        {activeTab === 'summary' && (
          <div>
            {loading ? (
              <div className="table-empty"><span className="spinner" /> Loading stock summary…</div>
            ) : error ? (
              <div className="alert error table-alert">{error}</div>
            ) : productSummary.length === 0 ? (
              <div className="table-empty">No stock currently in custody. Sourced equipment from your upline will appear here.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '45px' }}>#</th>
                      <th>Product / Equipment</th>
                      <th>Category</th>
                      <th>Brand / Model</th>
                      <th style={{ textAlign: 'right' }}>In Stock (Available)</th>
                      <th style={{ textAlign: 'right' }}>Installed at Sites</th>
                      <th style={{ textAlign: 'right' }}>Total Units</th>
                      <th style={{ width: canManageStock ? '230px' : '130px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productSummary.map((p, idx) => (
                      <tr key={p.product_id}>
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
                              <strong>{p.product_name}</strong>
                              <small className="cell-sub">{p.watt_capacity ? `Capacity: ${p.watt_capacity}` : 'Equipment Hardware'}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="role-badge rank-0" style={{ fontSize: '10.5px' }}>
                            {p.category_name}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', color: '#334155' }}>
                            {p.brand || 'Duak'} {p.model_no ? `· ${p.model_no}` : ''}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className="role-badge rank-4" style={{ fontSize: '12px', fontWeight: 800 }}>
                            {Number(p.in_stock_qty).toLocaleString('en-IN')} {p.unit_label || 'Nos'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className="role-badge rank-0" style={{ fontSize: '12px', fontWeight: 700 }}>
                            {Number(p.installed_qty).toLocaleString('en-IN')} {p.unit_label || 'Nos'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>
                            {Number(p.total_units).toLocaleString('en-IN')} {p.unit_label || 'Nos'}
                          </strong>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', justifyContent: 'center' }}>
                            {p.requires_serials ? (
                              <button
                                type="button"
                                className="secondary-button"
                                style={{ height: '30px', padding: '0 10px', fontSize: '11.5px', gap: '5px' }}
                                onClick={() => handleViewSerialsForProduct(p.product_id)}
                              >
                                <QrCode size={13} color="var(--blue)" /> View Serials
                              </button>
                            ) : (
                              <span
                                style={{
                                  height: '30px',
                                  padding: '0 10px',
                                  fontSize: '11px',
                                  gap: '5px',
                                  color: '#64748b',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  borderRadius: '6px',
                                  background: '#f8fafc',
                                  border: '1px solid #e2e8f0'
                                }}
                              >
                                <Package size={13} /> Non-Serial Stock
                              </span>
                            )}
                            {canManageStock && p.requires_serials && (
                              <button
                                type="button"
                                className="secondary-button"
                                disabled={Number(p.in_stock_qty) <= 0}
                                style={{
                                  height: '30px',
                                  padding: '0 9px',
                                  fontSize: '11.5px',
                                  gap: '4px',
                                  color: Number(p.in_stock_qty) <= 0 ? '#94a3b8' : '#dc2626',
                                  borderColor: Number(p.in_stock_qty) <= 0 ? '#e2e8f0' : '#fecaca',
                                  backgroundColor: Number(p.in_stock_qty) <= 0 ? '#f8fafc' : '#ffffff',
                                  cursor: Number(p.in_stock_qty) <= 0 ? 'not-allowed' : 'pointer'
                                }}
                                onClick={() => handleOpenDeleteProductModal(p)}
                                title={Number(p.in_stock_qty) <= 0 ? "No in-stock units available to delete" : "Delete in-stock units for this product"}
                              >
                                <Trash2 size={13} /> Delete Stock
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
        )}

        {/* TAB 2: SERIAL NUMBERS INVENTORY */}
        {activeTab === 'serials' && (
          <div>
            {/* Filter Bar */}
            <div className="rm-filter-panel" style={{ gridTemplateColumns: '180px 200px minmax(220px, 1.4fr) auto' }}>
              <label>
                <span>Custody Status</span>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All Statuses</option>
                  <option value="in_stock">In Stock (Available)</option>
                  <option value="installed">Installed (Client Site)</option>
                  <option value="returned">Returned / Restocked</option>
                </select>
              </label>

              <label>
                <span>Filter by Product</span>
                <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
                  <option value="">All Products</option>
                  {filterProducts.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>

              <label className="rm-keyword">
                <span>Search Serials</span>
                <div className="search">
                  <Search size={14} />
                  <input
                    placeholder="Serial #, pallet #, client name, consumer #…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadStockData()}
                  />
                </div>
              </label>

              <button
                type="button"
                className="secondary-button rm-search-button"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('')
                  setProductFilter('')
                }}
                title="Reset filters"
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>

            {loading ? (
              <div className="table-empty"><span className="spinner" /> Loading serial inventory…</div>
            ) : error ? (
              <div className="alert error table-alert">{error}</div>
            ) : serials.length === 0 ? (
              <div className="table-empty">No serial numbers found matching your filters.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '45px' }}>#</th>
                      <th>Serial Number</th>
                      <th>Product / Equipment</th>
                      <th>Category</th>
                      <th>Custody Status</th>
                      <th>Sourced From (Upline)</th>
                      <th>Warranty</th>
                      <th style={{ width: canManageStock ? '210px' : '130px', textAlign: 'center' }}>Action</th>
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
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <code
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#0e62ab',
                                background: '#f0f9ff',
                                border: '1px solid #bae6fd',
                                padding: '3px 7px',
                                borderRadius: '4px'
                              }}
                            >
                              {s.serial_no}
                            </code>
                            <button
                              type="button"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: copiedSerial === s.serial_no ? '#15803d' : '#94a3b8' }}
                              onClick={() => handleCopySerial(s.serial_no)}
                              title="Copy Serial Number"
                            >
                              {copiedSerial === s.serial_no ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                          </div>
                          {s.pallet_no && (
                            <small className="cell-sub" style={{ display: 'block', fontSize: '10px' }}>Pallet: {s.pallet_no}</small>
                          )}
                        </td>
                        <td>
                          <div className="user-cell">
                            <div>
                              <strong>{s.product_name}</strong>
                              <small className="cell-sub">
                                {s.brand || 'Duak'} {s.watt_capacity ? `· ${s.watt_capacity}` : ''} {s.model_no ? `· ${s.model_no}` : ''}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="role-badge rank-0" style={{ fontSize: '10.5px' }}>
                            {s.category_name}
                          </span>
                        </td>
                        <td>
                          {s.status === 'in_stock' ? (
                            <span className="role-badge rank-4" style={{ fontWeight: 700 }}>
                              In Stock
                            </span>
                          ) : s.status === 'installed' ? (
                            <div>
                              <span className="role-badge rank-0" style={{ fontWeight: 700, display: 'inline-block', marginBottom: '2px' }}>
                                Installed (Site)
                              </span>
                              {s.client_name && (
                                <small className="cell-sub" style={{ display: 'block', fontSize: '10.5px' }}>
                                  {s.client_name} {s.client_city ? `(${s.client_city})` : ''}
                                </small>
                              )}
                            </div>
                          ) : (
                            <span className="role-badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontWeight: 700 }}>
                              {s.status}
                            </span>
                          )}
                        </td>
                        <td>
                          {s.inward_invoice_no ? (
                            <div>
                              <strong style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#0f172a' }}>{s.inward_invoice_no}</strong>
                              <small className="cell-sub" style={{ display: 'block', fontSize: '10.5px' }}>
                                From: {s.upline_seller_name || 'Upline Issuer'} ({s.upline_seller_role || 'Upline'})
                              </small>
                            </div>
                          ) : (
                            <span style={{ fontSize: '11.5px', color: '#64748b' }}>Direct Inward / Initial Stock</span>
                          )}
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#334155' }}>
                            {s.warranty_unit === 'months' ? `${s.warranty_value || Math.round(s.warranty_years * 12)} Months` : `${s.warranty_value || s.warranty_years || 5} Years`}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '5px', alignItems: 'center', justifyContent: 'center' }}>
                            <button
                              type="button"
                              className="secondary-button"
                              style={{ height: '28px', padding: '0 8px', fontSize: '11.5px', gap: '4px' }}
                              onClick={() => handleOpenTimeline(s.id)}
                              title="View Lifecycle Journey"
                            >
                              <History size={13} color="var(--blue)" /> Audit
                            </button>
                            {canManageStock && (
                              <>
                                <button
                                  type="button"
                                  className="secondary-button"
                                  disabled={s.status !== 'in_stock' || Boolean(s.lead_id)}
                                  style={{
                                    height: '28px',
                                    padding: '0 8px',
                                    fontSize: '11.5px',
                                    gap: '4px',
                                    color: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? '#94a3b8' : '#0e62ab',
                                    cursor: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? 'not-allowed' : 'pointer'
                                  }}
                                  onClick={() => handleOpenEditModal(s)}
                                  title={s.status !== 'in_stock' || Boolean(s.lead_id) ? "Installed or assigned serials cannot be modified" : "Edit Serial Number"}
                                >
                                  <Edit3 size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button"
                                  disabled={s.status !== 'in_stock' || Boolean(s.lead_id)}
                                  style={{
                                    height: '28px',
                                    padding: '0 8px',
                                    fontSize: '11.5px',
                                    gap: '4px',
                                    color: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? '#94a3b8' : '#dc2626',
                                    borderColor: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? '#e2e8f0' : '#fecaca',
                                    backgroundColor: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? '#f8fafc' : '#ffffff',
                                    cursor: (s.status !== 'in_stock' || Boolean(s.lead_id)) ? 'not-allowed' : 'pointer'
                                  }}
                                  onClick={() => handleOpenDeleteSerialModal(s)}
                                  title={s.status !== 'in_stock' || Boolean(s.lead_id) ? "Installed or assigned serials cannot be deleted" : "Delete Serial Number"}
                                >
                                  <Trash2 size={13} /> Delete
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
        )}

        {/* TAB 3: STOCK MOVEMENTS & INWARD LEDGER */}
        {activeTab === 'movements' && (
          <div>
            {loading ? (
              <div className="table-empty"><span className="spinner" /> Loading stock movements…</div>
            ) : error ? (
              <div className="alert error table-alert">{error}</div>
            ) : movements.length === 0 ? (
              <div className="table-empty">No stock movement logs found for your account.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '45px' }}>#</th>
                      <th>Date</th>
                      <th>Movement Type</th>
                      <th>Invoice / Ref #</th>
                      <th>Counterparty Member</th>
                      <th style={{ textAlign: 'right' }}>Equipments (Nos)</th>
                      <th style={{ textAlign: 'right' }}>Invoice Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m, idx) => (
                      <tr key={idx}>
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
                          <span style={{ fontSize: '11.5px', color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Calendar size={12} /> {new Date(m.event_date).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td>
                          {m.movement_type === 'inward_purchase' ? (
                            <span className="role-badge rank-4" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <ArrowDownLeft size={12} /> Purchased from Upline
                            </span>
                          ) : (
                            <span className="role-badge rank-0" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <ArrowUpRight size={12} /> Sold / Transferred Downline
                            </span>
                          )}
                        </td>
                        <td>
                          <code style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>{m.ref_no}</code>
                        </td>
                        <td>
                          <div className="user-cell">
                            <div>
                              <strong>{m.counterparty_name}</strong>
                              <small className="cell-sub">{m.counterparty_role}</small>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <strong style={{ fontSize: '12px', color: '#0f172a' }}>
                            {Number(m.serials_count).toLocaleString('en-IN')} Nos
                          </strong>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                            ₹{Number(m.amount).toLocaleString('en-IN')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SERIAL LIFECYCLE & CUSTODY AUDIT MODAL */}
      {timelineModalData && (
        <Modal
          isOpen={Boolean(timelineModalData)}
          onClose={() => setTimelineModalData(null)}
          title={`Serial Custody Trail: ${timelineModalData.serial.serial_no}`}
          width="820px"
        >
          <div style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '84vh', overflowY: 'auto' }}>
            {/* Header Details */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '14px', background: '#fafbfc', border: '1px solid var(--line)', padding: '14px 18px', borderRadius: '10px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <code style={{ fontSize: '14px', fontWeight: 800, color: '#0e62ab', background: '#f0f9ff', border: '1.5px solid #bae6fd', padding: '3px 8px', borderRadius: '4px' }}>
                    {timelineModalData.serial.serial_no}
                  </code>
                  <span className={`role-badge ${timelineModalData.serial.status === 'in_stock' ? 'rank-4' : 'rank-0'}`}>
                    {timelineModalData.serial.status === 'in_stock' ? 'In Stock (Available)' : timelineModalData.serial.status === 'installed' ? 'Installed & Commissioned' : timelineModalData.serial.status}
                  </span>
                </div>
                <strong style={{ fontSize: '14px', color: '#1e293b', display: 'block' }}>{timelineModalData.serial.product_name}</strong>
                <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Category: {timelineModalData.serial.category_name} · Warranty: {timelineModalData.serial.warranty_years || 5} Years {timelineModalData.serial.pallet_no ? `· Pallet: ${timelineModalData.serial.pallet_no}` : ''}
                </span>
              </div>

              <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '14px', fontSize: '11.5px' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--muted)', textTransform: 'uppercase', fontWeight: 800 }}>Current Custodian</span>
                <strong style={{ display: 'block', fontSize: '13px', color: '#0f172a', marginTop: '2px' }}>
                  {timelineModalData.serial.current_owner_name || 'Central Warehouse'}
                </strong>
                <span style={{ color: '#64748b' }}>
                  {timelineModalData.serial.current_owner_role || 'Admin'} {timelineModalData.serial.current_owner_phone ? `· ${timelineModalData.serial.current_owner_phone}` : ''}
                </span>
              </div>
            </div>

            {/* Timeline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <History size={15} color="var(--blue)" />
                <span>Complete Lifecycle & Custody Journey ({timelineModalData.timeline.length} Events)</span>
              </span>

              <div style={{ position: 'relative', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div style={{ position: 'absolute', left: '11px', top: '10px', bottom: '10px', width: '2px', background: '#e2e8f0' }} />

                {timelineModalData.timeline.map((event, idx) => (
                  <div key={idx} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div
                      style={{
                        position: 'absolute',
                        left: '-24px',
                        top: '2px',
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: event.type === 'installation' ? '#f0fdf4' : event.type === 'return' ? '#fef2f2' : event.type === 'invoice_transfer' ? '#eff6ff' : '#f8fafc',
                        border: `2px solid ${event.type === 'installation' ? '#15803d' : event.type === 'return' ? '#dc2626' : event.type === 'invoice_transfer' ? 'var(--blue)' : '#64748b'}`,
                        display: 'grid',
                        placeItems: 'center',
                        color: event.type === 'installation' ? '#15803d' : event.type === 'return' ? '#dc2626' : event.type === 'invoice_transfer' ? 'var(--blue)' : '#64748b',
                        boxShadow: '0 0 0 3px #ffffff'
                      }}
                    >
                      {event.type === 'inward' ? (
                        <Package size={12} />
                      ) : event.type === 'invoice_transfer' ? (
                        <FileText size={12} />
                      ) : event.type === 'installation' ? (
                        <ShieldCheck size={12} />
                      ) : (
                        <RotateCcw size={12} />
                      )}
                    </div>

                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px solid var(--line)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '13px', color: '#0f172a' }}>{event.title}</strong>
                          <span className={`role-badge ${event.badgeClass || 'rank-4'}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                            {event.status}
                          </span>
                        </div>
                        <span style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={12} /> {new Date(event.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      </div>

                      <p style={{ margin: 0, fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                        {event.details}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--line)', paddingTop: '12px' }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setTimelineModalData(null)}
              >
                Close Audit Trail
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT SERIAL NUMBER MODAL */}
      {editModalOpen && editingSerial && (
        <Modal
          isOpen={editModalOpen}
          onClose={() => !editSaving && setEditModalOpen(false)}
          title="Edit Serial Number"
          subtitle="Modify serial number details, pallet or warranty"
          width="520px"
        >
          <form className="modal-body" onSubmit={handleSaveEditSerial} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                  {editingSerial.product_name}
                </span>
                <span className="role-badge rank-4" style={{ fontSize: '11px' }}>
                  In Stock (Available)
                </span>
              </div>
              <small style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                Category: {editingSerial.category_name} {editingSerial.brand ? `· Brand: ${editingSerial.brand}` : ''}
              </small>
            </div>

            {editError && (
              <div className="alert error" style={{ margin: 0, padding: '10px 12px', fontSize: '12px' }}>
                {editError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
                Serial Number <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                required
                value={editForm.serial_no}
                onChange={(e) => setEditForm(prev => ({ ...prev, serial_no: e.target.value }))}
                placeholder="Enter unique serial number"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                autoFocus
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
                  Pallet Number
                </label>
                <input
                  type="text"
                  value={editForm.pallet_no}
                  onChange={(e) => setEditForm(prev => ({ ...prev, pallet_no: e.target.value }))}
                  placeholder="e.g. PL-01"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
                  Warranty (Years)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={editForm.warranty_years}
                  onChange={(e) => setEditForm(prev => ({ ...prev, warranty_years: e.target.value }))}
                  placeholder="Years"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
                Remarks / Inward Note
              </label>
              <input
                type="text"
                value={editForm.remarks}
                onChange={(e) => setEditForm(prev => ({ ...prev, remarks: e.target.value }))}
                placeholder="Optional notes or remarks"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>

            <footer className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditModalOpen(false)}
                disabled={editSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={editSaving}
                style={{ minWidth: '110px' }}
              >
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </footer>
          </form>
        </Modal>
      )}

      {/* DELETE SINGLE SERIAL MODAL */}
      {deleteSerialModalOpen && deletingSerial && (
        <Modal
          isOpen={deleteSerialModalOpen}
          onClose={() => !deleteSerialSaving && setDeleteSerialModalOpen(false)}
          title="Delete Serial Number"
          subtitle="Remove in-stock serial number from inventory"
          width="500px"
        >
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '14px 16px' }}>
              <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ display: 'block', fontSize: '13.5px', color: '#991b1b', marginBottom: '4px' }}>
                  Are you sure you want to delete this serial number?
                </strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#7f1d1d', lineHeight: 1.5 }}>
                  This will permanently delete serial number <code style={{ fontWeight: 700, background: '#fee2e2', padding: '1px 6px', borderRadius: '4px' }}>{deletingSerial.serial_no}</code> from the in-stock inventory. This action cannot be undone.
                </p>
              </div>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div><strong>Product:</strong> {deletingSerial.product_name}</div>
              <div><strong>Category:</strong> {deletingSerial.category_name}</div>
              {deletingSerial.pallet_no && <div><strong>Pallet:</strong> {deletingSerial.pallet_no}</div>}
              <div><strong>Current Status:</strong> In Stock (Unassigned)</div>
            </div>

            {deleteSerialError && (
              <div className="alert error" style={{ margin: 0, padding: '10px 12px', fontSize: '12px' }}>
                {deleteSerialError}
              </div>
            )}

            <footer className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setDeleteSerialModalOpen(false)}
                disabled={deleteSerialSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleConfirmDeleteSerial}
                disabled={deleteSerialSaving}
                style={{ backgroundColor: '#dc2626', borderColor: '#b91c1c', minWidth: '110px' }}
              >
                {deleteSerialSaving ? 'Deleting…' : 'Delete Serial'}
              </button>
            </footer>
          </div>
        </Modal>
      )}

      {/* DELETE PRODUCT IN-STOCK ITEMS MODAL */}
      {deleteProductModalOpen && deletingProduct && (
        <Modal
          isOpen={deleteProductModalOpen}
          onClose={() => !deleteProductSaving && setDeleteProductModalOpen(false)}
          title="Delete Product In-Stock Items"
          subtitle={`Manage inventory for ${deletingProduct.product_name}`}
          width="540px"
        >
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '14px 16px' }}>
              <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ display: 'block', fontSize: '13.5px', color: '#991b1b', marginBottom: '4px' }}>
                  Delete In-Stock Units for "{deletingProduct.product_name}"?
                </strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#7f1d1d', lineHeight: 1.5 }}>
                  This action will permanently delete all <strong>{deletingProduct.in_stock_qty}</strong> unassigned in-stock serial numbers for this product item from your stock account.
                </p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div style={{ background: '#fff5f5', border: '1px solid #fed7d7', borderRadius: '8px', padding: '14px 16px', textAlign: 'center' }}>
                <span style={{ fontSize: '11.5px', color: '#9b2c2c', fontWeight: 600, display: 'block' }}>In-Stock Units to Delete</span>
                <strong style={{ fontSize: '22px', color: '#dc2626', display: 'block', marginTop: '4px', fontWeight: 700 }}>
                  {deletingProduct.in_stock_qty}
                </strong>
              </div>
              <div style={{ background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: '8px', padding: '14px 16px', textAlign: 'center' }}>
                <span style={{ fontSize: '11.5px', color: '#1e40af', fontWeight: 600, display: 'block' }}>Installed / Commissioned (Protected)</span>
                <strong style={{ fontSize: '22px', color: '#2563eb', display: 'block', marginTop: '4px', fontWeight: 700 }}>
                  {deletingProduct.installed_qty || 0}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '11.5px', color: '#64748b', lineHeight: 1.4 }}>
              <ShieldCheck size={16} color="#16a34a" style={{ flexShrink: 0 }} />
              <span><strong>Safety Protection:</strong> Any units already installed at client sites or assigned to active invoices are strictly preserved and will not be touched.</span>
            </div>

            {deleteProductError && (
              <div className="alert error" style={{ margin: 0, padding: '10px 12px', fontSize: '12px' }}>
                {deleteProductError}
              </div>
            )}

            <footer className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setDeleteProductModalOpen(false)}
                disabled={deleteProductSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleConfirmDeleteProductStock}
                disabled={deleteProductSaving}
                style={{ backgroundColor: '#dc2626', borderColor: '#b91c1c', minWidth: '140px' }}
              >
                {deleteProductSaving ? 'Deleting…' : `Delete ${deletingProduct.in_stock_qty} In-Stock Units`}
              </button>
            </footer>
          </div>
        </Modal>
      )}
    </section>
  )
}
