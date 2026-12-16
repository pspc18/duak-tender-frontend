import { useEffect, useMemo, useState } from 'react'
import {
  Package,
  Plus,
  RotateCcw,
  Search,
  Pencil,
  Trash2,
  ShieldCheck,
  Zap,
  Grid,
  Layers,
  CheckCircle2,
  Upload,
  QrCode,
  Hash,
  FileSpreadsheet,
  Download,
  Eye,
  Check,
  Copy,
  Info,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'

export default function ProductsPage() {
  const asFlag = value => value === true || value === 1 || value === '1';
  useEffect(() => {
    document.title = "Products | Duak Energy Pvt Ltd";
  }, []);

  const { can, user } = useAuth()
  const canInward = can('serials.inward') || can('serials.manage') || can('products.update') || can('products.create') || !user?.permissions || user?.permissions?.includes('*')

  // Data States
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [stats, setStats] = useState({ totalProducts: 0, serialTracked: 0, nonSerial: 0, activeProducts: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [trackingFilter, setTrackingFilter] = useState('') // '', 'serial', 'bulk'
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Product Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Inward Serials Modal
  const [inwardModalOpen, setInwardModalOpen] = useState(false)
  const [inwardProduct, setInwardProduct] = useState(null)
  const [uploadTab, setUploadTab] = useState('scan') // 'scan', 'range', 'csv'
  const [inwardSaving, setInwardSaving] = useState(false)
  const [inwardError, setInwardError] = useState('')
  const [inwardSuccess, setInwardSuccess] = useState('')

  // Inward Form State
  const [inwardForm, setInwardForm] = useState({
    palletNo: '',
    warrantyYears: 25,
    remarks: 'Shipment inward',
    rawText: '',
    prefix: '',
    startNum: 1001,
    endNum: 1050,
    padding: 4,
    csvFileName: '',
    csvSerials: [],
  })

  // View Existing Serials Modal
  const [viewSerialsProduct, setViewSerialsProduct] = useState(null)
  const [productSerialsList, setProductSerialsList] = useState([])
  const [loadingSerials, setLoadingSerials] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  // Inward Quantity Modal (Non-Serial Products)
  const [inwardQtyModalOpen, setInwardQtyModalOpen] = useState(false)
  const [inwardQtyProduct, setInwardQtyProduct] = useState(null)
  const [inwardQtySaving, setInwardQtySaving] = useState(false)
  const [inwardQtyError, setInwardQtyError] = useState('')
  const [inwardQtySuccess, setInwardQtySuccess] = useState('')
  const [inwardQtyForm, setInwardQtyForm] = useState({
    quantity: '',
    palletNo: '',
    remarks: 'Stock inward'
  })

  // Product Form State
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    watt_capacity: '',
    brand: 'Duak Solar',
    model_no: '',
    hsn_code: '',
    gst_rate: 12.0,
    reorder_level: 5,
    warranty_value: '',
    warranty_unit: 'years',
    initial_quantity: '',
    description: '',
    is_active: 1,
  })

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [prodRes, catRes] = await Promise.all([
        api('/management/products'),
        api('/categories'),
      ])

      const rawProdList = Array.isArray(prodRes.data) ? prodRes.data : (Array.isArray(prodRes) ? prodRes : [])
      const rawCatList = Array.isArray(catRes.data) ? catRes.data : (Array.isArray(catRes) ? catRes : [])

      const catMap = new Map()
      const normalizedCats = rawCatList.map(c => {
        const norm = {
          ...c,
          id: c.id,
          name: c.name,
          code: c.code,
          description: c.description || '',
          measurement_type: c.measurement_type || c.measurementType || 'unit',
          unit_label: c.unit_label || c.unitLabel || 'Nos',
          requires_serials: asFlag(c.requires_serials ?? c.requiresSerials),
          is_active: (c.is_active ?? c.isActive) === undefined ? true : asFlag(c.is_active ?? c.isActive),
        }
        catMap.set(Number(c.id), norm)
        return norm
      })

      const normalizedProds = rawProdList.map(p => {
        const catId = Number(p.categoryId ?? p.category_id ?? 0) || null
        const linkedCat = catId ? catMap.get(catId) : null

        const categoryName = linkedCat ? linkedCat.name : (p.categoryName || p.category_name || p.category || '')
        const categoryUnitLabel = linkedCat ? linkedCat.unit_label : (p.categoryUnitLabel || p.category_unit_label || p.sale_unit_label || p.unit_label || 'Nos')
        const categoryRequiresSerials = linkedCat != null
          ? asFlag(linkedCat.requires_serials)
          : asFlag(p.categoryRequiresSerials ?? p.category_requires_serials ?? p.requires_serials ?? p.requiresSerials)
        const isActive = Boolean(
          asFlag(p.isActive ?? p.is_active ?? p.status)
        )
        const inStockSerials = Number(p.inStockSerials ?? p.in_stock_serials ?? p.items_left ?? p.kits_in_stock ?? 0)
        const inStockQuantity = Number(p.inStockQuantity ?? p.in_stock_quantity ?? 0)
        const wattCapacity = p.wattCapacity || p.watt_capacity || ''
        const brand = p.brand || 'Duak Solar'
        const modelNo = p.modelNo || p.model_no || ''
        const hsnCode = p.hsnCode || p.hsn_code || ''
        const gstRate = Number(p.gstRate ?? p.gst_rate ?? 0)
        const reorderLevel = Number(p.reorderLevel ?? p.reorder_level ?? 0)
        const warrantyValue = p.warrantyValue !== undefined && p.warrantyValue !== null
          ? Number(p.warrantyValue)
          : (p.warranty_value !== undefined && p.warranty_value !== null ? Number(p.warranty_value) : null)
        const warrantyUnit = p.warrantyUnit || p.warranty_unit || 'years'
        const warrantyYears = p.warrantyYears !== undefined && p.warrantyYears !== null
          ? Number(p.warrantyYears)
          : (p.warranty_years !== undefined && p.warranty_years !== null ? Number(p.warranty_years) : null)
        const description = p.description || ''

        return {
          ...p,
          id: p.id,
          name: p.name,
          categoryId: catId,
          categoryName,
          categoryUnitLabel,
          categoryRequiresSerials,
          isActive,
          inStockSerials,
          inStockQuantity,
          wattCapacity,
          brand,
          modelNo,
          hsnCode,
          gstRate,
          reorderLevel,
          warrantyValue,
          warrantyUnit,
          warrantyYears,
          description,
        }
      })

      setProducts(normalizedProds)
      setCategories(normalizedCats)

      const total = normalizedProds.length
      const serialCount = normalizedProds.filter(p => p.categoryRequiresSerials).length
      const bulkCount = total - serialCount
      const activeCount = normalizedProds.filter(p => p.isActive).length

      setStats({
        totalProducts: total,
        serialTracked: serialCount,
        nonSerial: bulkCount,
        activeProducts: activeCount,
      })
    } catch (err) {
      setError(err.message || 'Failed to load products')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (trackingFilter === 'serial' && !p.categoryRequiresSerials) return false
      if (trackingFilter === 'bulk' && p.categoryRequiresSerials) return false
      if (categoryFilter !== '' && String(p.categoryId) !== String(categoryFilter)) return false
      if (statusFilter !== '') {
        const isAct = statusFilter === '1'
        if (p.isActive !== isAct) return false
      }
      if (search) {
        const s = search.toLowerCase()
        const matchName = p.name?.toLowerCase().includes(s)
        const matchModel = p.modelNo?.toLowerCase().includes(s)
        const matchBrand = p.brand?.toLowerCase().includes(s)
        const matchWatt = p.wattCapacity?.toLowerCase().includes(s)
        const matchCat = p.categoryName?.toLowerCase().includes(s)
        if (!matchName && !matchModel && !matchBrand && !matchWatt && !matchCat) return false
      }
      return true
    })
  }, [products, trackingFilter, categoryFilter, statusFilter, search])

  // Selected Category in Add/Edit Form
  const selectedCategory = useMemo(() => {
    return categories.find((c) => String(c.id) === String(form.category_id))
  }, [categories, form.category_id])

  // Open Add Product Modal
  const handleOpenAdd = () => {
    setEditingProduct(null)
    setFormError('')
    setForm({
      name: '',
      category_id: '',
      watt_capacity: '',
      brand: 'Duak Solar',
      model_no: '',
      hsn_code: '',
      gst_rate: 12.0,
      reorder_level: 5,
      warranty_value: '',
      warranty_unit: 'years',
      initial_quantity: '',
      description: '',
      is_active: 1,
    })
    setModalOpen(true)
  }

  // Open Edit Product Modal
  const handleOpenEdit = (prod) => {
    setEditingProduct(prod)
    setFormError('')
    setForm({
      name: prod.name || '',
      category_id: prod.categoryId ? String(prod.categoryId) : '',
      watt_capacity: prod.wattCapacity || '',
      brand: prod.brand || 'Duak Solar',
      model_no: prod.modelNo || '',
      hsn_code: prod.hsnCode || '',
      gst_rate: prod.gstRate ?? 12.0,
      reorder_level: prod.reorderLevel || 5,
      warranty_value: prod.warrantyValue !== null && prod.warrantyValue !== undefined ? String(prod.warrantyValue) : (prod.warrantyYears ? String(prod.warrantyYears) : ''),
      warranty_unit: prod.warrantyUnit || 'years',
      initial_quantity: '',
      description: prod.description || '',
      is_active: prod.isActive ? 1 : 0,
    })
    setModalOpen(true)
  }

  // Toggle Status directly from table
  const handleToggleStatus = async (product) => {
    if (!can('products.update')) return
    const newStatus = product.isActive ? 0 : 1
    try {
      await api('/products/' + product.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ is_active: newStatus }),
      })
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: Boolean(newStatus) } : p))
      setStats(prev => ({
        ...prev,
        activeProducts: prev.activeProducts + (newStatus === 1 ? 1 : -1)
      }))
    } catch (err) {
      alert(err.message || 'Failed to update status')
    }
  }

  // Save Product
  const handleSaveProduct = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const isSerialTracked = Boolean(selectedCategory?.requires_serials)
      const warrantyUnit = form.warranty_unit === 'months' ? 'months' : 'years'
      const warrantyVal = Number(form.warranty_value)
      const payload = {
        name: (form.name || '').trim(),
        category_id: Number(form.category_id) || null,
        single_qty: 1,
        watt_capacity: (form.watt_capacity || '').trim() || null,
        brand: (form.brand || '').trim() || null,
        model_no: (form.model_no || '').trim() || null,
        hsn_code: (form.hsn_code || '').trim() || null,
        gst_rate: Number(form.gst_rate) || 12.0,
        unit_price: 0,
        reorder_level: Number(form.reorder_level) || 0,
        warranty_value: isSerialTracked && !isNaN(warrantyVal) && warrantyVal > 0 ? warrantyVal : null,
        warranty_unit: isSerialTracked ? warrantyUnit : 'years',
        warranty_years: isSerialTracked && !isNaN(warrantyVal) && warrantyVal > 0 ? (warrantyUnit === 'months' ? Number((warrantyVal / 12).toFixed(2)) : warrantyVal) : null,
        initial_quantity: !isSerialTracked && form.initial_quantity ? Number(form.initial_quantity) : 0,
        description: (form.description || '').trim() || null,
        is_active: form.is_active ? 1 : 0,
      }

      if (!payload.category_id) {
        throw new Error('Please select an equipment category')
      }

      if (isSerialTracked && (!payload.warranty_value || payload.warranty_value <= 0)) {
        throw new Error(`Warranty (${warrantyUnit === 'months' ? 'Months' : 'Years'}) is required for serial-tracked products`)
      }

      if (editingProduct) {
        await api('/products/' + editingProduct.id, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await api('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err) {
      setFormError(err.message || 'Failed to save product')
    } finally {
      setSaving(false)
    }
  }

  // Open Inward Quantity Modal (Non-Serial Products)
  const handleOpenInwardQtyModal = (prod) => {
    setInwardQtyProduct(prod)
    setInwardQtyError('')
    setInwardQtySuccess('')
    setInwardQtyForm({
      quantity: '',
      palletNo: '',
      remarks: 'Stock inward'
    })
    setInwardQtyModalOpen(true)
  }

  // Submit Inward Quantity
  const handleSubmitInwardQty = async (e) => {
    e.preventDefault()
    if (!inwardQtyForm.quantity || Number(inwardQtyForm.quantity) <= 0) {
      setInwardQtyError('Please enter a valid positive quantity')
      return
    }
    setInwardQtySaving(true)
    setInwardQtyError('')
    try {
      const res = await api(`/products/${inwardQtyProduct.id}/inward-stock`, {
        method: 'POST',
        body: JSON.stringify({
          quantity: Number(inwardQtyForm.quantity),
          pallet_no: inwardQtyForm.palletNo || null,
          remarks: inwardQtyForm.remarks || null
        })
      })
      setInwardQtySuccess(res.message || 'Stock quantity inwarded successfully!')
      setTimeout(() => {
        setInwardQtyModalOpen(false)
        loadData()
      }, 1000)
    } catch (err) {
      setInwardQtyError(err.message || 'Failed to inward stock quantity')
    } finally {
      setInwardQtySaving(false)
    }
  }

  // Delete Product
  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return
    try {
      await api('/products/' + id, { method: 'DELETE' })
      loadData()
    } catch (err) {
      alert(err.message || 'Failed to delete product')
    }
  }

  // Open Bulk Inward Serials Modal for a specific product
  const handleOpenInwardModal = (product) => {
    if (!product?.categoryRequiresSerials) return
    setInwardProduct(product)
    setInwardError('')
    setInwardSuccess('')
    setUploadTab('scan')

    const defaultPrefix = product.modelNo ? `${product.modelNo}-` : 'DUAK-PANEL-'
    const defaultWarrantyValue = product.warrantyValue || product.warrantyYears || (product.categoryName?.toLowerCase().includes('panel') ? 25 : 10)
    const defaultWarrantyUnit = product.warrantyUnit || 'years'

    setInwardForm({
      palletNo: `PL-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
      warrantyValue: defaultWarrantyValue,
      warrantyUnit: defaultWarrantyUnit,
      warrantyYears: defaultWarrantyUnit === 'months' ? Number((defaultWarrantyValue / 12).toFixed(2)) : defaultWarrantyValue,
      remarks: 'Bulk shipment inward',
      rawText: '',
      prefix: defaultPrefix,
      startNum: 1001,
      endNum: 1050,
      padding: 4,
      csvFileName: '',
      csvSerials: [],
    })
    setInwardModalOpen(true)
  }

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

  // CSV Upload handler
  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target.result
      const lines = text.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean)
      
      const serialList = []
      lines.forEach((line, idx) => {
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

  // Submit Inward Serials
  const handleSubmitInward = async (e) => {
    e.preventDefault()
    setInwardSaving(true)
    setInwardError('')
    setInwardSuccess('')

    try {
      let finalSerials = []
      if (uploadTab === 'scan') finalSerials = parsedPastedSerials
      else if (uploadTab === 'range') finalSerials = generatedRangeSerials
      else if (uploadTab === 'csv') finalSerials = inwardForm.csvSerials

      if (!finalSerials.length) {
        throw new Error('Please provide at least 1 valid serial number to inward')
      }

      const res = await api('/serials/bulk-inward', {
        method: 'POST',
        body: JSON.stringify({
          productId: inwardProduct.id,
          palletNo: inwardForm.palletNo.trim() || undefined,
          warrantyYears: inwardForm.warrantyUnit === 'months' ? Number((inwardForm.warrantyValue / 12).toFixed(2)) : (Number(inwardForm.warrantyValue) || 0),
          warrantyUnit: inwardForm.warrantyUnit || 'years',
          warrantyValue: Number(inwardForm.warrantyValue) || 0,
          remarks: inwardForm.remarks.trim() || undefined,
          serialList: finalSerials,
        })
      })

      setInwardSuccess(res.message || `Successfully inwarded ${res.insertedCount} serials!`)
      setTimeout(() => {
        setInwardModalOpen(false)
        loadData()
      }, 1200)
    } catch (err) {
      setInwardError(err.message || 'Failed to inward serials')
    } finally {
      setInwardSaving(false)
    }
  }

  // Open View Existing Serials Modal
  const handleOpenViewSerials = async (product) => {
    setViewSerialsProduct(product)
    setLoadingSerials(true)
    try {
      const res = await api(`/products/${product.id}/serials`)
      setProductSerialsList(res.serials || [])
    } catch (err) {
      alert(err.message || 'Failed to load serials')
    } finally {
      setLoadingSerials(false)
    }
  }

  const handleCopySerial = (serialNo, id) => {
    navigator.clipboard.writeText(serialNo)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  const resetFilters = () => {
    setSearch('')
    setTrackingFilter('')
    setCategoryFilter('')
    setStatusFilter('')
  }

  return (
    <section className="page">
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Product management</p>
          <h1>Products & Accessories</h1>
          <p>Manage solar PV modules, inverters, batteries, structures, cables, and equipment catalog.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link to="/products/categories" className="secondary-button" style={{ textDecoration: 'none' }}>
            <Grid size={16} />
            Categories ({categories.length})
          </Link>
          <button className="secondary-button" onClick={loadData} title="Refresh products">
            <RotateCcw size={16} />
            Refresh
          </button>
          {can('products.create') && (
            <button className="primary-button" onClick={handleOpenAdd}>
              <Plus size={18} />
              Add Product
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="stats-row">
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setTrackingFilter('')}>
          <span><Package size={20} /></span>
          <div>
            <strong>{stats.totalProducts || 0}</strong>
            <small>Total Products</small>
          </div>
        </div>
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setTrackingFilter('serial')}>
          <span className="green"><ShieldCheck size={20} /></span>
          <div>
            <strong>{stats.serialTracked || 0}</strong>
            <small>Serial-Tracked Items</small>
          </div>
        </div>
        <div className="stat" style={{ cursor: 'pointer' }} onClick={() => setTrackingFilter('bulk')}>
          <span><Layers size={20} /></span>
          <div>
            <strong>{stats.nonSerial || 0}</strong>
            <small>Bulk / Non-Serial Items</small>
          </div>
        </div>
        <div className="stat">
          <span className="green"><CheckCircle2 size={20} /></span>
          <div>
            <strong>{stats.activeProducts || 0}</strong>
            <small>Active Products</small>
          </div>
        </div>
      </div>

      {/* Main Panel with Filter Controls and Table */}
      <div className="panel">
        <div className="rm-filter-panel" style={{ gridTemplateColumns: '160px repeat(2, minmax(140px, 1fr)) minmax(220px, 1.4fr) auto' }}>
          <label>
            <span>Tracking Mode</span>
            <select value={trackingFilter} onChange={(e) => setTrackingFilter(e.target.value)}>
              <option value="">All Items</option>
              <option value="serial">Serial Tracked Only</option>
              <option value="bulk">Bulk / Non-Serial Only</option>
            </select>
          </label>

          <label>
            <span>Category</span>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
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
                placeholder="Product name, model, capacity, brand…"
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
            Loading solar products catalog…
          </div>
        ) : error ? (
          <div className="alert error table-alert">{error}</div>
        ) : filteredProducts.length === 0 ? (
          <div className="table-empty">
            No matching products or equipment found.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '45px' }}>#</th>
                  <th>Product Name & Model</th>
                  <th>Category</th>
                  <th>Tracking Mode</th>
                  <th>Capacity / Rating</th>
                  <th>HSN & GST Rate</th>
                  <th>In-Stock Serials</th>
                  <th>Status</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p, idx) => (
                  <tr key={p.id}>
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
                          <strong>{p.name}</strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginTop: '2px' }}>
                            {p.brand && (
                              <span className="cell-sub" style={{ background: '#f1f5f9', padding: '1px 5px', borderRadius: '3px', fontWeight: 600, color: '#334155' }}>
                                {p.brand}
                              </span>
                            )}
                            {p.modelNo && (
                              <code style={{ fontSize: '9.5px', color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1px 4px', borderRadius: '3px' }}>
                                {p.modelNo}
                              </code>
                            )}
                            {(p.warrantyValue || p.warrantyYears) ? (
                              <span style={{ fontSize: '10px', color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                                {p.warrantyUnit === 'months' ? `${p.warrantyValue || Math.round(p.warrantyYears * 12)}M Warranty` : `${p.warrantyValue || p.warrantyYears}Y Warranty`}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#253047' }}>
                        {p.categoryName || '—'}
                      </span>
                      <small className="cell-sub" style={{ display: 'block' }}>Unit: {p.categoryUnitLabel || 'Nos'}</small>
                    </td>
                    <td>
                      {p.categoryRequiresSerials ? (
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
                      {p.wattCapacity ? (
                        <span className="role-badge rank-3" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Zap size={10} />
                          {p.wattCapacity}
                        </span>
                      ) : (
                        <span style={{ color: '#8a94a4' }}>—</span>
                      )}
                    </td>
                    <td>
                      <div>
                        <span style={{ fontSize: '11px', color: '#334155', fontWeight: 600 }}>
                          GST: {p.gstRate || 0}%
                        </span>
                        {p.hsnCode && (
                          <small className="cell-sub" style={{ display: 'block' }}>HSN: {p.hsnCode}</small>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        {p.categoryRequiresSerials ? (
                          <button
                            type="button"
                            style={{
                              background: p.inStockSerials > 0 ? '#f0fdf4' : '#f8fafc',
                              border: p.inStockSerials > 0 ? '1px solid #86efac' : '1px solid #e2e8f0',
                              color: p.inStockSerials > 0 ? '#15803d' : '#64748b',
                              padding: '3px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                            onClick={() => handleOpenViewSerials(p)}
                            title="View In-Stock Serials"
                          >
                            <QrCode size={12} />
                            <b>{p.inStockSerials}</b> In Stock
                          </button>
                        ) : (
                          <span
                            style={{
                              background: (p.inStockQuantity || 0) > 0 ? '#f0fdf4' : '#f8fafc',
                              border: (p.inStockQuantity || 0) > 0 ? '1px solid #86efac' : '1px solid #e2e8f0',
                              color: (p.inStockQuantity || 0) > 0 ? '#15803d' : '#64748b',
                              padding: '3px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Package size={12} />
                            <b>{p.inStockQuantity || 0}</b> {p.categoryUnitLabel}
                          </span>
                        )}
                        {canInward && p.categoryRequiresSerials && (
                          <button
                            type="button"
                            style={{
                              background: '#f0f9ff',
                              border: '1px solid #bae6fd',
                              color: '#0e62ab',
                              padding: '3px 6px',
                              borderRadius: '4px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px'
                            }}
                            onClick={() => handleOpenInwardModal(p)}
                            title="Add / Inward Serials for this product"
                          >
                            <Plus size={11} /> Serials
                          </button>
                        )}
                        {canInward && !p.categoryRequiresSerials && (
                          <button
                            type="button"
                            style={{
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                              color: '#15803d',
                              padding: '3px 6px',
                              borderRadius: '4px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px'
                            }}
                            onClick={() => handleOpenInwardQtyModal(p)}
                            title="Add / Inward Stock Quantity"
                          >
                            <Plus size={11} /> Add Qty
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(p)}
                        className={'status ' + (p.isActive ? 'active' : 'inactive')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          cursor: can('products.update') ? 'pointer' : 'default',
                          padding: '2px 6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                        title={can('products.update') ? (p.isActive ? 'Click to deactivate product' : 'Click to activate product') : undefined}
                      >
                        <i />
                        {p.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="actions-column">
                      <div className="row-actions">
                        {/* Inward Serials / Quantity Icon Button in Actions column */}
                        {canInward && p.categoryRequiresSerials && (
                          <button
                            type="button"
                            className="icon-button view-action"
                            title="Add / Inward Serial Numbers"
                            onClick={() => handleOpenInwardModal(p)}
                            style={{ color: '#0e62ab' }}
                          >
                            <QrCode size={15} />
                          </button>
                        )}
                        {canInward && !p.categoryRequiresSerials && (
                          <button
                            type="button"
                            className="icon-button view-action"
                            title="Add / Inward Stock Quantity"
                            onClick={() => handleOpenInwardQtyModal(p)}
                            style={{ color: '#15803d' }}
                          >
                            <Plus size={15} />
                          </button>
                        )}
                        {can('products.update') && (
                          <button
                            type="button"
                            className="icon-button edit-action"
                            title="Edit Product"
                            onClick={() => handleOpenEdit(p)}
                          >
                            <Pencil size={15} />
                          </button>
                        )}
                        {can('products.delete') && (
                          <button
                            type="button"
                            className="icon-button delete-action"
                            title="Delete Product"
                            onClick={() => handleDeleteProduct(p.id, p.name)}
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

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingProduct ? 'Edit Product: ' + editingProduct.name : 'Add New Product'}
          width="680px"
        >
          <form onSubmit={handleSaveProduct} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '82vh', overflowY: 'auto' }}>
            {formError && (
              <div className="alert error table-alert">{formError}</div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <label style={{ gridColumn: 'span 2', display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Product Name <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Duak 540W Mono PERC Half-Cut Solar Panel (DCR)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Equipment Category <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <select
                  required
                  value={form.category_id}
                  onChange={(e) => {
                    const newCatId = e.target.value
                    const newCat = categories.find((c) => String(c.id) === String(newCatId))
                    setForm((prev) => ({
                      ...prev,
                      category_id: newCatId,
                      warranty_years: newCat?.requires_serials ? prev.warranty_years : '',
                    }))
                  }}
                >
                  <option value="">-- Select Category --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.unit_label || cat.measurement_type}) {cat.requires_serials ? '• Serial Tracked' : '• Bulk / Non-Serial'}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Wattage / Capacity Rating</span>
                <input
                  type="text"
                  placeholder="e.g. 540W, 3.3 kW, 5.0 kW, 10 kW"
                  value={form.watt_capacity}
                  onChange={(e) => setForm({ ...form, watt_capacity: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Brand / Manufacturer</span>
                <input
                  type="text"
                  placeholder="e.g. Duak Solar"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Model Number</span>
                <input
                  type="text"
                  placeholder="e.g. DS-540M-DCR"
                  value={form.model_no}
                  onChange={(e) => setForm({ ...form, model_no: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>HSN Code</span>
                <input
                  type="text"
                  placeholder="e.g. 85414011"
                  value={form.hsn_code}
                  onChange={(e) => setForm({ ...form, hsn_code: e.target.value })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>GST Rate (%)</span>
                <select
                  value={form.gst_rate}
                  onChange={(e) => setForm({ ...form, gst_rate: Number(e.target.value) })}
                >
                  <option value="0">0% (Nil)</option>
                  <option value="5">5% GST</option>
                  <option value="12">12% GST (Solar Standard)</option>
                  <option value="18">18% GST (Electrical Standard)</option>
                  <option value="28">28% GST</option>
                </select>
              </label>

              {selectedCategory?.requires_serials && (
                <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Warranty ({form.warranty_unit === 'months' ? 'Months' : 'Years'}) <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                    </span>
                    <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '5px', padding: '2px', border: '1px solid #cbd5e1' }}>
                      <button
                        type="button"
                        style={{
                          padding: '1px 8px',
                          fontSize: '10.5px',
                          fontWeight: form.warranty_unit === 'years' ? 700 : 500,
                          background: form.warranty_unit === 'years' ? '#ffffff' : 'transparent',
                          color: form.warranty_unit === 'years' ? '#0e62ab' : '#64748b',
                          border: 'none',
                          borderRadius: '3px',
                          boxShadow: form.warranty_unit === 'years' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                          cursor: 'pointer'
                        }}
                        onClick={() => setForm({ ...form, warranty_unit: 'years' })}
                      >
                        Years
                      </button>
                      <button
                        type="button"
                        style={{
                          padding: '1px 8px',
                          fontSize: '10.5px',
                          fontWeight: form.warranty_unit === 'months' ? 700 : 500,
                          background: form.warranty_unit === 'months' ? '#ffffff' : 'transparent',
                          color: form.warranty_unit === 'months' ? '#0e62ab' : '#64748b',
                          border: 'none',
                          borderRadius: '3px',
                          boxShadow: form.warranty_unit === 'months' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                          cursor: 'pointer'
                        }}
                        onClick={() => setForm({ ...form, warranty_unit: 'months' })}
                      >
                        Months
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    required
                    min="1"
                    max={form.warranty_unit === 'months' ? 1200 : 100}
                    placeholder={form.warranty_unit === 'months' ? 'e.g. 6, 12, 18, 36, 60' : 'e.g. 5, 10, 25'}
                    value={form.warranty_value}
                    onChange={(e) => setForm({ ...form, warranty_value: e.target.value })}
                  />
                </label>
              )}

              {!selectedCategory?.requires_serials && !editingProduct && (
                <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span>Opening Stock Qty ({selectedCategory?.unit_label || 'Nos'})</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="e.g. 50"
                    value={form.initial_quantity}
                    onChange={(e) => setForm({ ...form, initial_quantity: e.target.value })}
                  />
                </label>
              )}
            </div>

            {/* Tracking indicator note */}
            {selectedCategory && (
              <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                {selectedCategory.requires_serials ? (
                  <>
                    <ShieldCheck size={16} color="#097a4c" />
                    <span style={{ fontSize: '11.5px', color: '#097a4c', fontWeight: 600 }}>
                      Category "{selectedCategory.name}" is Serial-Tracked. Barcode / Serial scanning will be enabled during Inward, Invoicing & Installation.
                    </span>
                  </>
                ) : (
                  <>
                    <Layers size={16} color="#64748b" />
                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                      Category "{selectedCategory.name}" is Bulk / Non-Serial. Tracked by quantity ({selectedCategory.unit_label || 'Nos'}).
                    </span>
                  </>
                )}
              </div>
            )}

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Description & Technical Specifications</span>
              <textarea
                rows={2}
                placeholder="Enter warranty details, technical specifications, and key features..."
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
                <span><b>Active Status</b> (Available for stock inward and billing)</span>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '11px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? 'Saving…' : editingProduct ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Inward Quantity Modal (Non-Serial Products) */}
      {inwardQtyModalOpen && inwardQtyProduct && (
        <Modal
          isOpen={inwardQtyModalOpen}
          onClose={() => !inwardQtySaving && setInwardQtyModalOpen(false)}
          title={`Inward Stock Quantity: ${inwardQtyProduct.name}`}
          width="540px"
        >
          <form onSubmit={handleSubmitInwardQty} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {inwardQtyError && (
              <div className="alert error table-alert">{inwardQtyError}</div>
            )}
            {inwardQtySuccess && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '10px 14px', borderRadius: '6px', fontSize: '13px', fontWeight: 600 }}>
                ✓ {inwardQtySuccess}
              </div>
            )}

            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block' }}>Product Category</span>
                <strong style={{ fontSize: '12.5px', color: '#1e293b' }}>{inwardQtyProduct.categoryName || 'Equipment'}</strong>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block' }}>Current In-Stock</span>
                <strong style={{ fontSize: '13px', color: '#15803d' }}>
                  {inwardQtyProduct.inStockQuantity || 0} {inwardQtyProduct.categoryUnitLabel}
                </strong>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Inward Quantity ({inwardQtyProduct.categoryUnitLabel}) <b style={{ color: '#ef4444' }}>*</b>
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="e.g. 100"
                  value={inwardQtyForm.quantity}
                  onChange={(e) => setInwardQtyForm({ ...inwardQtyForm, quantity: e.target.value })}
                  autoFocus
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Pallet / Batch / Lot No</span>
                <input
                  type="text"
                  placeholder="e.g. LOT-2026-01"
                  value={inwardQtyForm.palletNo}
                  onChange={(e) => setInwardQtyForm({ ...inwardQtyForm, palletNo: e.target.value })}
                />
              </label>
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Remarks / Note</span>
              <input
                type="text"
                placeholder="e.g. Received new shipment from vendor"
                value={inwardQtyForm.remarks}
                onChange={(e) => setInwardQtyForm({ ...inwardQtyForm, remarks: e.target.value })}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
              <button
                type="button"
                className="secondary-button"
                disabled={inwardQtySaving}
                onClick={() => setInwardQtyModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={inwardQtySaving || !inwardQtyForm.quantity || Number(inwardQtyForm.quantity) <= 0}
              >
                {inwardQtySaving ? 'Inwarding...' : `+ Inward ${inwardQtyForm.quantity ? `${inwardQtyForm.quantity} ${inwardQtyProduct.categoryUnitLabel}` : 'Stock'}`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Bulk Inward Serials Modal (Directly for selected product) */}
      {inwardModalOpen && inwardProduct && (
        <Modal
          isOpen={inwardModalOpen}
          onClose={() => !inwardSaving && setInwardModalOpen(false)}
          title={`Bulk Inward Serials: ${inwardProduct.name}`}
          width="740px"
        >
          <form onSubmit={handleSubmitInward} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '84vh', overflowY: 'auto' }}>
            {inwardError && (
              <div className="alert error table-alert">{inwardError}</div>
            )}
            {inwardSuccess && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '10px 14px', borderRadius: '6px', fontSize: '13px', fontWeight: 600 }}>
                ✓ {inwardSuccess}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Warranty ({inwardForm.warrantyUnit === 'months' ? 'Months' : 'Years'})</span>
                  <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '4px', padding: '1px', border: '1px solid #cbd5e1' }}>
                    <button
                      type="button"
                      style={{
                        padding: '1px 6px',
                        fontSize: '9.5px',
                        fontWeight: inwardForm.warrantyUnit === 'years' ? 700 : 500,
                        background: inwardForm.warrantyUnit === 'years' ? '#ffffff' : 'transparent',
                        color: inwardForm.warrantyUnit === 'years' ? '#0e62ab' : '#64748b',
                        border: 'none',
                        borderRadius: '3px',
                        cursor: 'pointer'
                      }}
                      onClick={() => setInwardForm({ ...inwardForm, warrantyUnit: 'years' })}
                    >
                      Years
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '1px 6px',
                        fontSize: '9.5px',
                        fontWeight: inwardForm.warrantyUnit === 'months' ? 700 : 500,
                        background: inwardForm.warrantyUnit === 'months' ? '#ffffff' : 'transparent',
                        color: inwardForm.warrantyUnit === 'months' ? '#0e62ab' : '#64748b',
                        border: 'none',
                        borderRadius: '3px',
                        cursor: 'pointer'
                      }}
                      onClick={() => setInwardForm({ ...inwardForm, warrantyUnit: 'months' })}
                    >
                      Months
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  min="1"
                  max={inwardForm.warrantyUnit === 'months' ? 1200 : 100}
                  value={inwardForm.warrantyValue}
                  onChange={(e) => setInwardForm({ ...inwardForm, warrantyValue: Number(e.target.value) || 0 })}
                />
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Inward Remarks</span>
                <input
                  type="text"
                  placeholder="e.g. Invoice #SUP-2026"
                  value={inwardForm.remarks}
                  onChange={(e) => setInwardForm({ ...inwardForm, remarks: e.target.value })}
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

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setInwardModalOpen(false)} disabled={inwardSaving}>
                Cancel
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={inwardSaving || (uploadTab === 'scan' && parsedPastedSerials.length === 0) || (uploadTab === 'range' && generatedRangeSerials.length === 0) || (uploadTab === 'csv' && inwardForm.csvSerials.length === 0)}
              >
                {inwardSaving ? 'Inwarding Serials…' : `Inward ${uploadTab === 'scan' ? parsedPastedSerials.length : uploadTab === 'range' ? generatedRangeSerials.length : inwardForm.csvSerials.length} Serials Now`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View In-Stock Serials Modal */}
      {viewSerialsProduct && (
        <Modal
          isOpen={Boolean(viewSerialsProduct)}
          onClose={() => setViewSerialsProduct(null)}
          title={`In-Stock Serials: ${viewSerialsProduct.name}`}
          width="680px"
        >
          <div className="hierarchy-modal-body" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fafbfc', border: '1px solid var(--line)', padding: '10px 14px', borderRadius: '8px', fontSize: '12px', marginBottom: '12px' }}>
              <div>
                <span style={{ color: 'var(--muted)' }}>Total In-Stock:</span> <strong style={{ color: '#15803d' }}>{viewSerialsProduct.inStockSerials} Units</strong>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Category:</span> <strong>{viewSerialsProduct.categoryName}</strong>
              </div>
              {canInward && (
                <button
                  type="button"
                  className="primary-button"
                  style={{ height: '30px', padding: '0 10px', fontSize: '11px' }}
                  onClick={() => {
                    const prod = viewSerialsProduct
                    setViewSerialsProduct(null)
                    handleOpenInwardModal(prod)
                  }}
                >
                  <Plus size={13} /> Add More Serials
                </button>
              )}
            </div>

            {loadingSerials ? (
              <div className="table-empty">
                <span className="spinner" />
                Loading serials…
              </div>
            ) : productSerialsList.length === 0 ? (
              <div className="table-empty" style={{ padding: '24px 16px' }}>
                <p style={{ margin: '0 0 10px 0', color: 'var(--muted)' }}>No serial numbers found for this product.</p>
                {canInward && (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ margin: '0 auto', fontSize: '12px' }}
                    onClick={() => {
                      const prod = viewSerialsProduct
                      setViewSerialsProduct(null)
                      handleOpenInwardModal(prod)
                    }}
                  >
                    <Plus size={14} /> Inward Serials Now
                  </button>
                )}
              </div>
            ) : (
              <div className="table-wrap" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>#</th>
                      <th>Serial Number</th>
                      <th>Pallet No</th>
                      <th>Warranty</th>
                      <th>Status</th>
                      <th>Current Holder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productSerialsList.map((s, idx) => (
                      <tr key={s.id}>
                        <td>
                          <span style={{ fontSize: '10.5px', color: '#64748b', fontFamily: 'monospace' }}>#{idx + 1}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <code style={{ fontSize: '11px', color: '#0e62ab', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '1px 6px', borderRadius: '3px', fontWeight: 700 }}>
                              {s.serial_no}
                            </code>
                            <button
                              type="button"
                              className="action-button"
                              style={{ width: '20px', height: '20px', padding: 0 }}
                              title="Copy"
                              onClick={() => handleCopySerial(s.serial_no, s.id)}
                            >
                              {copiedId === s.id ? <Check size={11} color="#15803d" /> : <Copy size={11} />}
                            </button>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', color: '#475569', fontFamily: 'monospace' }}>
                            {s.pallet_no || '—'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', color: '#334155' }}>
                            {s.warranty_years ? `${s.warranty_years} Yrs` : '—'}
                          </span>
                        </td>
                        <td>
                          <span className={`role-badge ${s.status === 'in_stock' ? 'rank-4' : s.status === 'installed' ? 'rank-0' : 'rank-3'}`}>
                            {s.status}
                          </span>
                        </td>
                        <td>
                          <small style={{ color: '#334155' }}>{s.owner_name || 'In Stock'}</small>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="primary-button" onClick={() => setViewSerialsProduct(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
