import { useEffect, useState } from 'react'
import {
  QrCode,
  Search,
  RotateCcw,
  ShieldCheck,
  Package,
  Box,
  Layers,
  Building2,
  User,
  History,
  Calendar,
  Tag,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  MapPin,
  ArrowRight,
  Copy,
  Check,
  Lock,
  Printer,
  ChevronRight,
  Truck
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'

export default function TrackSerialsPage() {
  useEffect(() => {
    document.title = "Track Serials | Duak Energy Pvt Ltd";
  }, []);

  const { user } = useAuth()

  // Data States
  const [serials, setSerials] = useState([])
  const [stats, setStats] = useState({ total: 0, in_stock: 0, installed: 0, returned: 0, total_products: 0, total_custodians: 0 })
  const [filterProducts, setFilterProducts] = useState([])
  const [filterOwners, setFilterOwners] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [productFilter, setProductFilter] = useState('')
  const [ownerFilter, setOwnerFilter] = useState('')

  // Lifecycle Timeline Modal State
  const [timelineModalData, setTimelineModalData] = useState(null)
  const [loadingTimeline, setLoadingTimeline] = useState(false)
  const [copiedSerial, setCopiedSerial] = useState('')

  // Load Data
  const loadSerials = async (overrides = {}) => {
    setLoading(true)
    setError('')
    try {
      const q = new URLSearchParams()
      const s = overrides.search !== undefined ? overrides.search : search
      const st = overrides.status !== undefined ? overrides.status : statusFilter
      const p = overrides.product_id !== undefined ? overrides.product_id : productFilter
      const o = overrides.owner_id !== undefined ? overrides.owner_id : ownerFilter

      if (s && s.trim()) q.set('search', s.trim())
      if (st) q.set('status', st)
      if (p) q.set('product_id', p)
      if (o) q.set('owner_id', o)

      const res = await api(`/serials/track?${q.toString()}`)
      setSerials(res.items || [])
      setStats(res.stats || {})
      if (res.filterProducts && res.filterProducts.length > 0) {
        setFilterProducts(prev => prev.length > 0 ? prev : res.filterProducts)
      }
      if (res.filterOwners && res.filterOwners.length > 0) {
        setFilterOwners(prev => prev.length > 0 ? prev : res.filterOwners)
      }
    } catch (err) {
      setError(err.message || 'Failed to load tracked serials')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSerials()
  }, [statusFilter, productFilter, ownerFilter])

  // Open Lifecycle Timeline Modal
  const handleOpenTimeline = async (serialId) => {
    setLoadingTimeline(true)
    try {
      const res = await api(`/serials/track/${serialId}/timeline`)
      setTimelineModalData(res)
    } catch (err) {
      alert(err.message || 'Failed to load serial lifecycle timeline')
    } finally {
      setLoadingTimeline(false)
    }
  }

  const handleCopySerial = (serialNo) => {
    navigator.clipboard.writeText(serialNo)
    setCopiedSerial(serialNo)
    setTimeout(() => setCopiedSerial(''), 2000)
  }

  const handleResetFilters = () => {
    setSearch('')
    setStatusFilter('')
    setProductFilter('')
    setOwnerFilter('')
    loadSerials({ search: '', status: '', product_id: '', owner_id: '' })
  }

  return (
    <section className="page">
      {/* Page Heading matching Theme */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Equipment Custody & Audit</p>
          <h1>Track Serials</h1>
          <p>Trace multi-tier downline transfers, B2B tax invoice dispatches, consumer site commissioning, and warranty journeys.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button className="secondary-button" onClick={loadSerials} title="Refresh serials">
            <RotateCcw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Stats Row matching Theme */}
      <div className="stats-row">
        <div className={`stat ${!statusFilter ? "active" : ""}`} style={{ cursor: "pointer" }} onClick={() => setStatusFilter("")}>
          <span><QrCode size={20} /></span>
          <div>
            <strong>{(stats.total || 0).toLocaleString('en-IN')}</strong>
            <small>Total Tracked Serials</small>
          </div>
        </div>
        <div className={`stat ${statusFilter === "in_stock" ? "active" : ""}`} style={{ cursor: "pointer" }} onClick={() => setStatusFilter(statusFilter === "in_stock" ? "" : "in_stock")}>
          <span className="green"><Package size={20} /></span>
          <div>
            <strong>{(stats.in_stock || 0).toLocaleString('en-IN')}</strong>
            <small>In Stock (Available)</small>
          </div>
        </div>
        <div className={`stat ${statusFilter === "installed" ? "active" : ""}`} style={{ cursor: "pointer" }} onClick={() => setStatusFilter(statusFilter === "installed" ? "" : "installed")}>
          <span><ShieldCheck size={20} /></span>
          <div>
            <strong>{(stats.installed || 0).toLocaleString('en-IN')}</strong>
            <small>Installed at Client Sites</small>
          </div>
        </div>
        <div className="stat">
          <span><Box size={20} /></span>
          <div>
            <strong>{(stats.total_products || 0).toLocaleString('en-IN')}</strong>
            <small>Tracked Product Models</small>
          </div>
        </div>
      </div>

      {/* Main Panel with Filter Controls */}
      <div className="panel">
        <div className="rm-filter-panel" style={{ gridTemplateColumns: '180px 180px 180px minmax(220px, 1.4fr) auto' }}>
          <label>
            <span>Filter by Status</span>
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

          <label>
            <span>Current Custodian</span>
            <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}>
              <option value="">All Custodians</option>
              {filterOwners.map(o => (
                <option key={o.id} value={o.id}>{o.name} ({o.role_name})</option>
              ))}
            </select>
          </label>

          <label className="rm-keyword">
            <span>Search Serials</span>
            <div className="search">
              <Search size={14} />
              <input
                placeholder="Serial #, pallet #, owner, client, consumer #…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadSerials()}
              />
            </div>
          </label>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="primary-button"
              onClick={() => loadSerials()}
              style={{ height: '34px', fontSize: '11.5px', gap: '5px', padding: '0 12px' }}
              title="Search serials"
            >
              <Search size={13} />
              Search
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={handleResetFilters}
              style={{ height: '34px', fontSize: '11.5px', gap: '5px', padding: '0 12px' }}
              title="Reset filters"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>
        </div>

        {/* Serials Table matching Theme */}
        {loading ? (
          <div className="table-empty"><span className="spinner" /> Loading tracked equipment serials…</div>
        ) : error ? (
          <div className="alert error table-alert">{error}</div>
        ) : serials.length === 0 ? (
          <div className="table-empty">No serial numbers found matching the selected filters.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '45px' }}>#</th>
                  <th>Serial Number</th>
                  <th>Product / Equipment</th>
                  <th>Category</th>
                  <th>Current Custodian / Owner</th>
                  <th>Custody Status</th>
                  <th>Location / Site</th>
                  <th>Warranty</th>
                  <th style={{ width: '130px', textAlign: 'center' }}>Action</th>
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
                      <div className="user-cell">
                        <div>
                          <strong>{s.current_owner_name || 'Central Admin Warehouse'}</strong>
                          <small className="cell-sub">
                            <span className="role-badge rank-4" style={{ padding: '1px 5px', fontSize: '10px' }}>
                              {s.current_owner_role || 'Admin'}
                            </span>
                            {s.current_owner_phone ? ` · ${s.current_owner_phone}` : ''}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {s.status === 'in_stock' ? (
                        <span className="role-badge rank-4" style={{ fontWeight: 700 }}>
                          In Stock
                        </span>
                      ) : s.status === 'installed' ? (
                        <span className="role-badge rank-0" style={{ fontWeight: 700 }}>
                          Installed (Client Site)
                        </span>
                      ) : (
                        <span className="role-badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontWeight: 700 }}>
                          {s.status}
                        </span>
                      )}
                    </td>
                    <td>
                      {s.status === 'installed' && s.client_name ? (
                        <div>
                          <strong style={{ fontSize: '12px', color: '#0f172a' }}>{s.client_name}</strong>
                          <small className="cell-sub" style={{ display: 'block', fontSize: '10.5px' }}>
                            {s.client_city ? `${s.client_city}, ` : ''}{s.client_state || ''} {s.consumer_no ? `[#${s.consumer_no}]` : ''}
                          </small>
                        </div>
                      ) : (
                        <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                          Custodian Warehouse
                        </span>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#334155' }}>
                        {s.warranty_unit === 'months' ? `${s.warranty_value || Math.round((s.warranty_years || 1) * 12)} Months` : `${s.warranty_value || s.warranty_years || 5} Years`}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="secondary-button"
                        style={{ height: '30px', padding: '0 10px', fontSize: '11.5px', gap: '5px' }}
                        onClick={() => handleOpenTimeline(s.id)}
                        title="View Full Custody & Journey Trail"
                      >
                        <History size={14} color="var(--blue)" /> Audit Trail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
            {/* Equipment Header Summary */}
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
                {timelineModalData.serial.status === 'installed' && timelineModalData.serial.client_name && (
                  <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: '1px dashed #cbd5e1' }}>
                    <span style={{ fontSize: '10.5px', color: '#15803d', fontWeight: 800 }}>Installed At Site:</span>
                    <p style={{ margin: 0, fontWeight: 700 }}>{timelineModalData.serial.client_name} ({timelineModalData.serial.client_city})</p>
                  </div>
                )}
              </div>
            </div>

            {/* Vertical Step-by-Step Chronological Journey Tree */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <History size={15} color="var(--blue)" />
                <span>Complete Lifecycle & Custody Journey ({timelineModalData.timeline.length} Events)</span>
              </span>

              <div style={{ position: 'relative', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Vertical Line Connector */}
                <div style={{ position: 'absolute', left: '11px', top: '10px', bottom: '10px', width: '2px', background: '#e2e8f0' }} />

                {timelineModalData.timeline.map((event, idx) => (
                  <div key={idx} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {/* Node Dot */}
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

                    {/* Event Content Card */}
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

            {/* Modal Footer */}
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
    </section>
  )
}
