import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FileText,
  Plus,
  RotateCcw,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Receipt,
  RotateCcw as ReturnIcon,
  BookOpen,
  QrCode,
  DollarSign,
  Printer,
  Download,
  Loader2,
  ChevronDown,
  Layers,
  ShieldCheck,
  Building2,
  User,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  CreditCard,
  Trash2,
  Calendar,
  Percent,
  Tag,
  Check,
  Copy,
  Wallet,
  ArrowRight,
  Pencil,
  Lock,
  XCircle,
  GitMerge,
  Paperclip,
  Upload,
  ExternalLink
} from 'lucide-react'
import { api, apiBlob } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useSearchParams } from 'react-router-dom'
import Modal from '../components/Modal'
import HierarchyUserSelect from '../components/HierarchyUserSelect'
import ParentSelect from '../components/ParentSelect'
import ClientSelect from '../components/ClientSelect'

export default function BillingPage() {
  useEffect(() => {
    document.title = "Billing & Invoices | Duak Energy Pvt Ltd";
  }, []);

  const { user, can } = useAuth()

  // Active Tab synchronized with URL search params (?tab=sales|purchases|credit_notes|ledger)
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab = (rawTab && ['sales', 'purchases', 'credit_notes', 'ledger'].includes(rawTab)) ? rawTab : 'sales'

  const handleTabChange = (newTab) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (newTab === 'sales') {
        next.delete('tab')
      } else {
        next.set('tab', newTab)
      }
      return next
    }, { replace: true })
  }

  // Data States
  const [invoices, setInvoices] = useState([])
  const [purchaseInvoices, setPurchaseInvoices] = useState([])
  const [creditNotes, setCreditNotes] = useState([])
  const [ledgerAccounts, setLedgerAccounts] = useState([])
  const [ledgerSummary, setLedgerSummary] = useState({ totalReceivables: 0, totalCollected: 0, totalCreditNotes: 0, netOutstanding: 0 })
  const [meta, setMeta] = useState({ downlineUsers: [], billingOwners: [], clients: [], products: [], nextInvoiceNo: 'INV-2026-0001', canViewAll: false })
  const [stats, setStats] = useState({ totalInvoices: 0, totalSalesInvoiced: 0, totalCollected: 0, outstandingReceivables: 0, outstandingPayables: 0 })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('')
  const [billingOwnerFilter, setBillingOwnerFilter] = useState('mine')
  const isAdmin = user?.role?.code === 'ADMIN' || user?.role_id === 1 || user?.roleId === 1 || user?.role_code === 'ADMIN' || user?.roleCode === 'ADMIN'
  const isEmployee = user?.role?.code === 'EMPLOYEE' || user?.role_code === 'EMPLOYEE' || user?.roleCode === 'EMPLOYEE'
  const canUseSequenceBilling = isAdmin || isEmployee

  // Modals
  const [createInvoiceModalOpen, setCreateInvoiceModalOpen] = useState(false)
  const [editingInvoiceId, setEditingInvoiceId] = useState(null)
  const [paymentModalAccount, setPaymentModalAccount] = useState(null)
  const [creditNoteModalInvoice, setCreditNoteModalInvoice] = useState(null)
  const [statementModalAccount, setStatementModalAccount] = useState(null)
  const [statementData, setStatementData] = useState(null)
  const [loadingStatement, setLoadingStatement] = useState(false)
  const [printInvoiceData, setPrintInvoiceData] = useState(null)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [openingPdf, setOpeningPdf] = useState(false)
  const [printReceiptData, setPrintReceiptData] = useState(null)
  const [customAlert, setCustomAlert] = useState(null) // { type: 'error' | 'success' | 'info', title: '...', message: '...' }
  const [confirmModal, setConfirmModal] = useState(null) // { title, message, confirmText, confirmStyle, onConfirm }

  // Serial Selection Sub-Modal for Invoice Creation
  const [serialPickerItemIndex, setSerialPickerItemIndex] = useState(null)

  // Form States
  const [savingInvoice, setSavingInvoice] = useState(false)
  const [invoiceFormError, setInvoiceFormError] = useState('')
  const [invoiceForm, setInvoiceForm] = useState({
    buyerType: 'hierarchy_user',
    buyerId: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    dueDate: '',
    discountAmount: 0,
    notes: '',
    termsAndConditions: '1. Goods once sold will be serviced under standard manufacturer warranty.\n2. Payment due on receipt of invoice.',
    attachmentUrl: '',
    attachmentName: '',
    items: [
      { productId: '', quantity: 1, unitPrice: 0, gstRate: 12, serialIds: [] }
    ],
    enableHierarchySequence: false,
    hierarchyTiers: []
  })
  const [invoiceAttachmentFile, setInvoiceAttachmentFile] = useState(null)
  const fileInputRef = useRef(null)

  const handleAttachmentChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setInvoiceAttachmentFile(file)
    setInvoiceForm(prev => ({
      ...prev,
      attachmentName: file.name
    }))
  }

  const handleRemoveAttachment = () => {
    setInvoiceAttachmentFile(null)
    setInvoiceForm(prev => ({
      ...prev,
      attachmentUrl: '',
      attachmentName: ''
    }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Payment Form State (for User Account Collection)
  const [savingPayment, setSavingPayment] = useState(false)
  const [paymentFormError, setPaymentFormError] = useState('')
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentMode: 'upi',
    transactionRef: '',
    paymentDate: new Date().toISOString().split('T')[0],
    notes: '',
  })

  // Credit Note Form State
  const [savingCn, setSavingCn] = useState(false)
  const [cnFormError, setCnFormError] = useState('')
  const [cnForm, setCnForm] = useState({
    reason: 'Defective / Damaged equipment returned for replacement',
    items: []
  })

  // Load Meta Data
  const loadMeta = async () => {
    try {
      const res = await api('/billing/meta')
      if (res) {
        setMeta({
          downlineUsers: res.downlineUsers || [],
          billingOwners: res.billingOwners || [],
          clients: res.clients || [],
          products: res.products || [],
          nextInvoiceNo: res.nextInvoiceNo || 'INV-2026-0001',
          selectedOwnerId: res.selectedOwnerId,
          canViewAll: Boolean(res.canViewAll)
        })
      }
      return res
    } catch (err) {
      console.error('Failed to load billing meta:', err)
      return null
    }
  }

  // Load All Billing Data in Parallel for Instant Real-Time UI & Badges
  const loadAllData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true)
    setError('')
    try {
      const salesQuery = new URLSearchParams({ mode: 'issued' })
      if (billingOwnerFilter === 'all') salesQuery.set('scope', 'all')
      if (billingOwnerFilter !== 'mine' && billingOwnerFilter !== 'all') salesQuery.set('user_id', billingOwnerFilter)
      if (paymentStatusFilter) salesQuery.set('payment_status', paymentStatusFilter)
      if (search) salesQuery.set('search', search)
      const purchasesQuery = new URLSearchParams({ mode: 'received' })
      if (billingOwnerFilter === 'all') purchasesQuery.set('scope', 'all')
      if (billingOwnerFilter !== 'mine' && billingOwnerFilter !== 'all') purchasesQuery.set('user_id', billingOwnerFilter)
      if (paymentStatusFilter) purchasesQuery.set('payment_status', paymentStatusFilter)
      if (search) purchasesQuery.set('search', search)
      const ledgerQuery = new URLSearchParams()
      if (billingOwnerFilter === 'all') ledgerQuery.set('scope', 'all')
      if (billingOwnerFilter !== 'mine' && billingOwnerFilter !== 'all') ledgerQuery.set('user_id', billingOwnerFilter)

      const [salesRes, purchasesRes, cnRes, ledgerRes] = await Promise.all([
        api(`/billing/invoices?${salesQuery.toString()}`).catch(() => ({ data: [], stats: {} })),
        api(`/billing/invoices?${purchasesQuery.toString()}`).catch(() => ({ data: [] })),
        api('/billing/credit-notes').catch(() => ({ data: [] })),
        api(`/billing/ledger/accounts?${ledgerQuery.toString()}`).catch(() => ({ accounts: [], summary: {} })),
      ])

      setInvoices(salesRes.data || [])
      setStats(salesRes.stats || {})
      setPurchaseInvoices(purchasesRes.data || [])
      setCreditNotes(cnRes.data || [])
      setLedgerAccounts(ledgerRes.accounts || [])
      setLedgerSummary(ledgerRes.summary || {})
    } catch (err) {
      setError(err.message || 'Failed to load billing data')
    } finally {
      if (showSpinner) setLoading(false)
    }
  }

  useEffect(() => {
    loadMeta()
    loadAllData()
  }, [])

  useEffect(() => {
    loadAllData(false)
  }, [paymentStatusFilter, billingOwnerFilter])

  // Open Create Invoice Modal
  const handleOpenCreateInvoice = async () => {
    setEditingInvoiceId(null)
    setInvoiceFormError('')
    setInvoiceAttachmentFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    try {
      const res = await api('/billing/meta')
      const metaData = res || { downlineUsers: [], clients: [], products: [] }
      setMeta(metaData)

      setInvoiceForm({
        buyerType: 'hierarchy_user',
        buyerId: '',
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: '',
        discountAmount: 0,
        notes: '',
        termsAndConditions: metaData.defaultTerms || '1. Goods once sold will be serviced under standard manufacturer warranty.\n2. Payment due on receipt.',
        attachmentUrl: '',
        attachmentName: '',
        items: [
          {
            productId: metaData.products?.length ? String(metaData.products[0].id) : '',
            quantity: 1,
            unitPrice: 0,
            gstRate: metaData.products?.[0]?.gst_rate || 12,
            serialIds: []
          }
        ],
        enableHierarchySequence: false,
        hierarchyTiers: []
      })
      setCreateInvoiceModalOpen(true)
    } catch (err) {
      console.error(err)
      setCreateInvoiceModalOpen(true)
    }
  }

  const handleOpenEditInvoice = async (invoice) => {
    setInvoiceFormError('')
    setInvoiceAttachmentFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    try {
      const detail = await api(`/billing/invoices/${invoice.id}`)
      const sellerId = detail.invoice?.seller_id
      const metaRes = await api(`/billing/meta${sellerId ? `?user_id=${sellerId}` : ''}`).catch(() => null)
      if (metaRes) {
        setMeta(metaRes)
      }

      setInvoiceForm({
        buyerType: detail.invoice.buyer_type || 'hierarchy_user',
        buyerId: String(detail.invoice.buyer_id || ''),
        invoiceDate: detail.invoice.invoice_date || new Date().toISOString().split('T')[0],
        dueDate: detail.invoice.due_date || '',
        discountAmount: Number(detail.invoice.discount_amount) || 0,
        notes: detail.invoice.notes || '',
        termsAndConditions: detail.invoice.terms_and_conditions || '1. Goods once sold will be serviced under standard manufacturer warranty.\n2. Payment due on receipt.',
        attachmentUrl: detail.invoice.attachment_url || detail.invoice.attachmentUrl || '',
        attachmentName: detail.invoice.attachment_name || detail.invoice.attachmentName || '',
        items: (detail.items || []).map(item => ({
          itemId: item.id,
          productId: String(item.product_id),
          quantity: item.quantity,
          originalQuantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unit_price) || 0,
          gstRate: Number(item.gst_rate) || 12,
          serialIds: (item.serials || []).map(s => s.serial_id),
          attachedSerials: (item.serials || []).map(serial => ({
            id: serial.serial_id,
            serial_no: serial.serial_no,
            product_id: serial.product_id,
            warranty_years: serial.warranty_years,
            isAttached: true
          }))
        })),
        enableHierarchySequence: false,
        hierarchyTiers: []
      })
      setEditingInvoiceId(invoice.id)
      setCreateInvoiceModalOpen(true)
    } catch (err) {
      setCustomAlert({ type: 'error', title: 'Invoice Edit Error', message: err.message || 'Failed to load invoice for editing.' })
    }
  }

  // Invoice Items Row Handlers
  const handleAddItemRow = () => {
    setInvoiceForm(prev => ({
      ...prev,
      items: [
        ...prev.items,
        { productId: meta.products.length ? String(meta.products[0].id) : '', quantity: 1, unitPrice: 0, gstRate: 12, serialIds: [] }
      ]
    }))
  }

  const handleRemoveItemRow = (idx) => {
    setInvoiceForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }))
  }

  const handleItemChange = (idx, field, val) => {
    setInvoiceForm(prev => {
      const nextItems = [...prev.items]
      nextItems[idx] = { ...nextItems[idx], [field]: val }

      if (field === 'productId') {
        const prod = meta.products.find(p => String(p.id) === String(val))
        if (prod) {
          nextItems[idx].gstRate = prod.gst_rate || 12
          nextItems[idx].serialIds = []
        }
      }
      return { ...prev, items: nextItems }
    })
  }

  // Downline Hierarchy Sequence Handlers
  const handleToggleHierarchySequence = (enabled) => {
    setInvoiceForm(prev => {
      if (enabled && (!prev.hierarchyTiers || prev.hierarchyTiers.length === 0)) {
        return {
          ...prev,
          enableHierarchySequence: true,
          hierarchyTiers: [
            {
              id: 1,
              buyerType: 'hierarchy_user',
              buyerId: '',
              marginType: 'percentage',
              marginPercent: 5,
              customPrices: {},
              discountAmount: 0,
              notes: ''
            }
          ]
        }
      }
      return {
        ...prev,
        enableHierarchySequence: enabled
      }
    })
  }

  const handleAddHierarchyTier = () => {
    setInvoiceForm(prev => {
      const nextId = (prev.hierarchyTiers.length ? Math.max(...prev.hierarchyTiers.map(t => t.id || 0)) : 0) + 1
      return {
        ...prev,
        hierarchyTiers: [
          ...prev.hierarchyTiers,
          {
            id: nextId,
            buyerType: 'hierarchy_user',
            buyerId: '',
            marginType: 'percentage',
            marginPercent: 5,
            customPrices: {},
            discountAmount: 0,
            notes: ''
          }
        ]
      }
    })
  }

  const handleRemoveHierarchyTier = (idx) => {
    setInvoiceForm(prev => ({
      ...prev,
      hierarchyTiers: prev.hierarchyTiers.filter((_, i) => i !== idx)
    }))
  }

  const handleHierarchyTierChange = (idx, field, val) => {
    setInvoiceForm(prev => {
      let nextTiers = [...prev.hierarchyTiers]
      if (field === 'buyerType') {
        if (val === 'client') {
          // Truncate any tiers after this step since client is the terminal node
          nextTiers = nextTiers.slice(0, idx + 1)
          nextTiers[idx] = { ...nextTiers[idx], buyerType: 'client', buyerId: '' }
        } else {
          nextTiers[idx] = { ...nextTiers[idx], buyerType: 'hierarchy_user', buyerId: '' }
        }
      } else {
        nextTiers[idx] = { ...nextTiers[idx], [field]: val }
      }
      return { ...prev, hierarchyTiers: nextTiers }
    })
  }

  const handleTierCustomPriceChange = (tierIdx, productId, price) => {
    setInvoiceForm(prev => {
      const nextTiers = [...prev.hierarchyTiers]
      const currentCustom = { ...(nextTiers[tierIdx].customPrices || {}) }
      currentCustom[productId] = price
      nextTiers[tierIdx] = { ...nextTiers[tierIdx], customPrices: currentCustom }
      return { ...prev, hierarchyTiers: nextTiers }
    })
  }

  // Helper to recursively get all downline users strictly under a specific seller
  const getDownlineUsersForSeller = (sellerId) => {
    if (!sellerId) return meta?.downlineUsers || []
    const sId = Number(sellerId)

    // Find direct children and recursive descendants
    const visited = new Set()
    let frontier = [sId]

    while (frontier.length > 0) {
      const nextFrontier = []
      ;(meta?.downlineUsers || []).forEach(u => {
        if (frontier.includes(Number(u.parent_id)) && !visited.has(Number(u.id))) {
          visited.add(Number(u.id))
          nextFrontier.push(Number(u.id))
        }
      })
      frontier = nextFrontier
    }

    const filtered = (meta?.downlineUsers || []).filter(u => visited.has(Number(u.id)) && Number(u.id) !== sId)
    return filtered
  }

  // Helper to get clients belonging to a seller or their downline team
  const getClientsForSeller = (sellerId) => {
    if (!sellerId) return meta?.clients || []
    const sId = Number(sellerId)
    const downlineIds = getDownlineUsersForSeller(sId).map(u => Number(u.id))
    const eligibleOwnerIds = [sId, ...downlineIds]

    const filtered = (meta?.clients || []).filter(c => eligibleOwnerIds.includes(Number(c.lead_owner_id)))
    return filtered.length > 0 ? filtered : (meta?.clients || [])
  }

  // Live Totals for Invoice Creator
  const invoiceCalculations = useMemo(() => {
    let subtotal = 0
    let totalGst = 0

    ;(invoiceForm.items || []).forEach(item => {
      const prod = (meta?.products || []).find(p => String(p.id) === String(item.productId))
      const qty = prod?.requiresSerials ? (item.serialIds?.length || 0) : (Number(item.quantity) || 0)
      const price = Number(item.unitPrice) || 0
      const rate = Number(item.gstRate) || 0

      const taxable = qty * price
      const gst = (taxable * rate) / 100

      subtotal += taxable
      totalGst += gst
    })

    const discount = Number(invoiceForm.discountAmount) || 0
    const taxableAfterDiscount = Math.max(0, subtotal - discount)
    const grandTotal = Math.round(taxableAfterDiscount + totalGst)

    return {
      subtotal,
      discount,
      taxableAfterDiscount,
      totalGst,
      cgst: totalGst / 2,
      sgst: totalGst / 2,
      grandTotal
    }
  }, [invoiceForm.items, invoiceForm.discountAmount, meta?.products])

  // Live Multi-Tier Hierarchy Sequence Calculations
  const sequenceCalculations = useMemo(() => {
    if (!invoiceForm.enableHierarchySequence) return null

    // Base Tier (Tier 0: Creator -> Primary Buyer)
    const baseItems = (invoiceForm.items || []).map(it => {
      const prod = (meta?.products || []).find(p => String(p.id) === String(it.productId))
      const qty = prod?.requiresSerials ? (it.serialIds?.length || 0) : (Number(it.quantity) || 0)
      const basePrice = Number(it.unitPrice) || 0
      const gstRate = Number(it.gstRate) || 12
      return {
        productId: it.productId,
        productName: prod?.name || 'Item',
        qty,
        unitPrice: basePrice,
        gstRate,
        taxable: qty * basePrice,
        tax: (qty * basePrice * gstRate) / 100,
        total: (qty * basePrice) + (qty * basePrice * gstRate) / 100,
        serialIds: it.serialIds || []
      }
    })

    const baseSubtotal = baseItems.reduce((acc, i) => acc + i.taxable, 0)
    const baseGst = baseItems.reduce((acc, i) => acc + i.tax, 0)
    const baseDiscount = Number(invoiceForm.discountAmount) || 0
    const baseGrandTotal = Math.round(Math.max(0, baseSubtotal - baseDiscount) + baseGst)

    const tiers = []

    // Tier 0 (Primary Buyer from Section 1)
    const primaryBuyerName = invoiceForm.buyerType === 'client'
      ? ((meta?.clients || []).find(c => String(c.id) === String(invoiceForm.buyerId))?.name || 'Selected Client')
      : ((meta?.downlineUsers || []).find(u => String(u.id) === String(invoiceForm.buyerId))?.name || 'Selected Downline')

    tiers.push({
      tierIndex: 0,
      sellerName: 'You (Creator)',
      buyerType: invoiceForm.buyerType,
      buyerId: invoiceForm.buyerId,
      buyerName: primaryBuyerName,
      items: baseItems,
      subtotal: baseSubtotal,
      discount: baseDiscount,
      taxable: Math.max(0, baseSubtotal - baseDiscount),
      gst: baseGst,
      grandTotal: baseGrandTotal,
      marginType: 'base',
      marginPercent: 0
    })

    // Downline Tiers 1..N
    let prevTier = tiers[0]

    ;(invoiceForm.hierarchyTiers || []).forEach((tier, tIdx) => {
      const prevBuyerName = prevTier?.buyerName || 'Previous Seller'
      const prevSellerId = prevTier?.buyerId

      const tierItems = (prevTier?.items || []).map(it => {
        let tierUnitPrice = 0
        if (tier.marginType === 'percentage') {
          const margin = Number(tier.marginPercent) || 0
          tierUnitPrice = Math.round((it.unitPrice * (1 + margin / 100)) * 100) / 100
        } else {
          tierUnitPrice = tier.customPrices?.[it.productId] !== undefined && tier.customPrices?.[it.productId] !== ''
            ? Number(tier.customPrices[it.productId])
            : it.unitPrice
        }
        const taxable = it.qty * tierUnitPrice
        const tax = (taxable * it.gstRate) / 100
        return {
          ...it,
          unitPrice: tierUnitPrice,
          taxable,
          tax,
          total: taxable + tax
        }
      })

      const tSubtotal = tierItems.reduce((acc, i) => acc + i.taxable, 0)
      const tGst = tierItems.reduce((acc, i) => acc + i.tax, 0)
      const tDiscount = Number(tier.discountAmount) || 0
      const tTaxable = Math.max(0, tSubtotal - tDiscount)
      const tGrandTotal = Math.round(tTaxable + tGst)

      const tierBuyerName = tier.buyerType === 'client'
        ? ((meta?.clients || []).find(c => String(c.id) === String(tier.buyerId))?.name || 'Choose Client')
        : ((meta?.downlineUsers || []).find(u => String(u.id) === String(tier.buyerId))?.name || 'Choose Downline Member')

      const tierObj = {
        tierIndex: tIdx + 1,
        sellerId: prevSellerId,
        sellerName: prevBuyerName,
        buyerType: tier.buyerType || 'hierarchy_user',
        buyerId: tier.buyerId,
        buyerName: tierBuyerName,
        items: tierItems,
        subtotal: tSubtotal,
        discount: tDiscount,
        taxable: tTaxable,
        gst: tGst,
        grandTotal: tGrandTotal,
        marginType: tier.marginType || 'percentage',
        marginPercent: Number(tier.marginPercent) || 0,
        notes: tier.notes
      }

      tiers.push(tierObj)
      prevTier = tierObj
    })

    return tiers
  }, [invoiceForm, meta?.products, meta?.downlineUsers, meta?.clients])

  // Save Tax Invoice
  const handleSaveInvoice = (e) => {
    e.preventDefault()
    setInvoiceFormError('')

    if (!invoiceForm.buyerId) {
      setInvoiceFormError('Please select primary buyer')
      return
    }

    if (invoiceForm.enableHierarchySequence && invoiceForm.hierarchyTiers.length > 0) {
      for (let t = 0; t < invoiceForm.hierarchyTiers.length; t++) {
        const tier = invoiceForm.hierarchyTiers[t]
        if (!tier.buyerId) {
          setInvoiceFormError(`Hierarchy Tier #${t + 2}: Please select a buyer recipient.`)
          return
        }
      }

      const totalLegs = 1 + invoiceForm.hierarchyTiers.length
      setConfirmModal({
        title: 'Confirm Hierarchy Sequence Billing',
        message: `You are about to generate ${totalLegs} cascading Tax Invoices in sequence across your downline supply chain.\n\n` +
          sequenceCalculations.map((tc, idx) => `• Leg #${idx + 1}: ${tc.sellerName} ➔ ${tc.buyerName} (₹${tc.grandTotal.toLocaleString('en-IN')})`).join('\n') +
          `\n\nEquipment serials and ledger accounts will be processed across all tiers. Proceed?`,
        confirmText: `Generate ${totalLegs} Sequence Invoices`,
        confirmStyle: {},
        onConfirm: () => executeSaveInvoice()
      })
      return
    }

    setConfirmModal({
      title: editingInvoiceId ? 'Confirm Invoice Update' : 'Confirm Tax Invoice Generation',
      message: editingInvoiceId ? `Update this invoice to ₹${invoiceCalculations.grandTotal.toLocaleString('en-IN')}? Removed equipment will be restored to the creator's stock.` : `You are about to generate Tax Invoice for ₹${invoiceCalculations.grandTotal.toLocaleString('en-IN')}. Equipment serial numbers will be transferred to the buyer. Do you wish to proceed?`,
      confirmText: editingInvoiceId ? 'Yes, Update Invoice' : 'Yes, Generate Tax Invoice',
      confirmStyle: {},
      onConfirm: () => executeSaveInvoice()
    })
  }

  const executeSaveInvoice = async () => {
    setSavingInvoice(true)
    setInvoiceFormError('')

    try {
      if (!invoiceForm.buyerId) throw new Error('Please select a buyer')
      if (!invoiceForm.items.length) throw new Error('Invoice must contain at least 1 item')

      for (let i = 0; i < invoiceForm.items.length; i++) {
        const item = invoiceForm.items[i]
        const prod = meta.products.find(p => String(p.id) === String(item.productId))
        if (!prod) throw new Error(`Row #${i + 1}: Please select a product`)
        if (prod.requiresSerials && (!item.serialIds || !item.serialIds.length)) {
          throw new Error(`Row #${i + 1} ("${prod.name}"): Please select at least 1 serial number`)
        }
        if (!prod.requiresSerials && (!item.quantity || Number(item.quantity) <= 0)) {
          throw new Error(`Row #${i + 1} ("${prod.name}"): Quantity must be greater than 0`)
        }
        const effectiveAvailable = (editingInvoiceId && item.itemId)
          ? Number(prod.availableQuantity || 0) + Number(item.originalQuantity || 0)
          : Number(prod.availableQuantity || 0)

        if (!prod.requiresSerials && Number(item.quantity) > effectiveAvailable) {
          throw new Error(`Row #${i + 1} ("${prod.name}"): Quantity (${item.quantity}) exceeds available stock (${effectiveAvailable} ${prod.category_unit_label || 'Nos'})`)
        }
      }

      let finalAttachmentUrl = invoiceForm.attachmentUrl || null
      let finalAttachmentName = invoiceForm.attachmentName || null

      if (invoiceAttachmentFile) {
        const uploadData = new FormData()
        uploadData.append('file', invoiceAttachmentFile)
        const uploadRes = await api('/billing/invoices/upload-attachment', {
          method: 'POST',
          body: uploadData
        })
        if (uploadRes?.url) {
          finalAttachmentUrl = uploadRes.url
          finalAttachmentName = uploadRes.name || invoiceAttachmentFile.name
        }
      }

      let payload = {}

      if (invoiceForm.enableHierarchySequence && invoiceForm.hierarchyTiers.length > 0 && sequenceCalculations) {
        for (let t = 0; t < invoiceForm.hierarchyTiers.length; t++) {
          const tier = invoiceForm.hierarchyTiers[t]
          if (!tier.buyerId) {
            throw new Error(`Hierarchy Tier #${t + 2}: Please select a buyer recipient.`)
          }
        }

        const hierarchySequence = sequenceCalculations.map((tierCalc, idx) => ({
          tierIndex: idx,
          sellerId: idx === 0 ? undefined : tierCalc.sellerId,
          buyerType: tierCalc.buyerType,
          buyerId: Number(tierCalc.buyerId),
          discountAmount: tierCalc.discount,
          notes: tierCalc.notes || `Hierarchy Sequence Leg #${idx + 1}`,
          attachmentUrl: finalAttachmentUrl,
          attachmentName: finalAttachmentName,
          items: tierCalc.items.map(it => ({
            productId: Number(it.productId),
            quantity: it.qty,
            unitPrice: it.unitPrice,
            gstRate: it.gstRate,
            serialIds: it.serialIds
          }))
        }))

        payload = {
          buyerType: invoiceForm.buyerType,
          buyerId: Number(invoiceForm.buyerId),
          invoiceDate: invoiceForm.invoiceDate,
          dueDate: invoiceForm.dueDate || undefined,
          discountAmount: Number(invoiceForm.discountAmount) || 0,
          notes: invoiceForm.notes.trim() || undefined,
          termsAndConditions: invoiceForm.termsAndConditions,
          attachmentUrl: finalAttachmentUrl,
          attachmentName: finalAttachmentName,
          items: invoiceForm.items.map(item => ({
            itemId: item.itemId,
            productId: Number(item.productId),
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unitPrice) || 0,
            gstRate: Number(item.gstRate) || 12,
            serialIds: item.serialIds || []
          })),
          hierarchySequence
        }
      } else {
        payload = {
          buyerType: invoiceForm.buyerType,
          buyerId: Number(invoiceForm.buyerId),
          invoiceDate: invoiceForm.invoiceDate,
          dueDate: invoiceForm.dueDate || undefined,
          discountAmount: Number(invoiceForm.discountAmount) || 0,
          notes: invoiceForm.notes.trim() || undefined,
          termsAndConditions: invoiceForm.termsAndConditions,
          attachmentUrl: finalAttachmentUrl,
          attachmentName: finalAttachmentName,
          items: invoiceForm.items.map(item => ({
            itemId: item.itemId,
            productId: Number(item.productId),
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unitPrice) || 0,
            gstRate: Number(item.gstRate) || 12,
            serialIds: item.serialIds || []
          }))
        }
      }

      const res = await api(editingInvoiceId ? `/billing/invoices/${editingInvoiceId}` : '/billing/invoices', {
        method: editingInvoiceId ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      })

      setCreateInvoiceModalOpen(false)
      setEditingInvoiceId(null)
      setInvoiceAttachmentFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      loadAllData()

      if (res.invoices && res.invoices.length > 1) {
        setCustomAlert({
          type: 'success',
          title: 'Sequence Invoices Generated!',
          message: `Successfully generated ${res.invoices.length} cascading tax invoices in supply chain sequence:\n\n` +
            res.invoices.map((inv, idx) => `• Leg #${idx + 1}: ${inv.invoiceNo} (₹${inv.grandTotal.toLocaleString('en-IN')}) -> ${inv.buyerName}`).join('\n')
        })
      } else {
        handleOpenPrintInvoice(res.invoiceId)
      }
    } catch (err) {
      setInvoiceFormError(err.message || `Failed to ${editingInvoiceId ? 'update' : 'create'} invoice`)
    } finally {
      setSavingInvoice(false)
    }
  }

  // Open Printable Payment Receipt Modal
  const handleOpenPrintReceipt = async (receiptNo) => {
    try {
      const res = await api(`/billing/receipts/${receiptNo}`)
      setPrintReceiptData(res.receipt)
    } catch (err) {
      setCustomAlert({ type: 'error', title: 'Receipt Error', message: err.message || 'Failed to load payment receipt voucher.' })
    }
  }

  const numberToWords = (num) => {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
    const n = Math.floor(num)
    if (n === 0) return 'Zero Rupees Only'
    const helper = (n) => {
      if (n < 20) return a[n]
      if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '')
      if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + helper(n % 100) : '')
      if (n < 100000) return helper(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + helper(n % 1000) : '')
      if (n < 10000000) return helper(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + helper(n % 100000) : '')
      return helper(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + helper(n % 10000000) : '')
    }
    return helper(n) + ' Rupees Only'
  }

  // Open Printable Invoice View
  const handleOpenPrintInvoice = async (invoiceId) => {
    try {
      const res = await api(`/billing/invoices/${invoiceId}`)
      setPrintInvoiceData(res)
    } catch (err) {
      setCustomAlert({ type: 'error', title: 'Invoice Load Error', message: err.message || 'Failed to load printable tax invoice.' })
    }
  }

  // Handle Tax Invoice PDF action: 'open' (open in new tab for print/view) or 'download' (save to disk)
  const handleInvoicePdfAction = async (action = 'download') => {
    if (!printInvoiceData?.invoice) return
    const invoiceNo = printInvoiceData.invoice.invoice_no || 'Invoice'

    let newTab = null
    if (action === 'open') {
      setOpeningPdf(true)
      try {
        newTab = window.open('', '_blank')
        if (newTab) {
          newTab.document.write(
            `<!DOCTYPE html><html><head><title>Tax Invoice: ${invoiceNo}</title><style>body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#f8fafc;gap:12px;}.spinner{width:36px;height:36px;border:3px solid rgba(255,255,255,0.2);border-top-color:#38bdf8;border-radius:50%;animation:spin 0.8s linear infinite;}@keyframes spin{to{transform:rotate(360deg);}}</style></head><body><div class="spinner"></div><p style="font-size:15px;font-weight:600;letter-spacing:0.3px;">Preparing Tax Invoice PDF...</p></body></html>`
          )
        }
      } catch (_) {}
    } else {
      setDownloadingPdf(true)
    }

    try {
      let handled = false
      try {
        const element = document.querySelector('.printable-tax-invoice')
        if (element) {
          const html2canvas = (await import('html2canvas')).default
          const { jsPDF } = await import('jspdf')

          const canvas = await html2canvas(element, {
            scale: 2.5,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
          })

          const imgData = canvas.toDataURL('image/png')
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
          })

          pdf.setProperties({
            title: `Tax-Invoice-${invoiceNo}`,
            subject: `Tax Invoice ${invoiceNo}`,
            author: 'Duak Energy Pvt Ltd'
          })

          const pdfWidth = pdf.internal.pageSize.getWidth()
          const pdfHeight = pdf.internal.pageSize.getHeight()
          const margin = 6
          const usableWidth = pdfWidth - margin * 2
          const usableHeight = pdfHeight - margin * 2
          const imgWidth = usableWidth
          let imgHeight = (canvas.height * imgWidth) / canvas.width

          // Fit single page cleanly without leaving bottom white space or accidental 2nd page
          if (imgHeight > usableHeight && imgHeight < usableHeight + 16) {
            imgHeight = usableHeight
          }

          if (imgHeight <= usableHeight) {
            pdf.addImage(imgData, 'PNG', margin, margin, imgWidth, imgHeight, undefined, 'FAST')
          } else {
            let heightLeft = imgHeight
            let position = margin

            pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight, undefined, 'FAST')
            heightLeft -= usableHeight

            while (heightLeft > 0) {
              position = position - usableHeight
              pdf.addPage()
              pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight, undefined, 'FAST')
              heightLeft -= usableHeight
            }
          }

          if (action === 'open') {
            const blob = pdf.output('blob')
            const blobUrl = URL.createObjectURL(blob)
            if (newTab && !newTab.closed) {
              newTab.location.href = blobUrl
            } else {
              window.open(blobUrl, '_blank')
            }
            setTimeout(() => URL.revokeObjectURL(blobUrl), 120000)
          } else {
            pdf.save(`Tax-Invoice-${invoiceNo}.pdf`)
          }
          handled = true
        }
      } catch (clientErr) {
        console.warn('html2canvas generation failed, falling back to server PDF:', clientErr)
      }

      if (!handled) {
        const blob = await apiBlob(`/billing/invoices/${printInvoiceData.invoice.id}/pdf`)
        const url = window.URL.createObjectURL(blob)
        if (action === 'open') {
          if (newTab && !newTab.closed) {
            newTab.location.href = url
          } else {
            window.open(url, '_blank')
          }
          setTimeout(() => URL.revokeObjectURL(url), 120000)
        } else {
          const a = document.createElement('a')
          a.href = url
          a.download = `Tax-Invoice-${invoiceNo}.pdf`
          document.body.appendChild(a)
          a.click()
          a.remove()
          setTimeout(() => URL.revokeObjectURL(url), 120000)
        }
      }
    } catch (err) {
      console.error('Invoice PDF fallback failed:', err)
      if (newTab && !newTab.closed) newTab.close()
      setCustomAlert({ type: 'error', title: 'PDF Error', message: 'Failed to process invoice PDF. Please try again.' })
    } finally {
      setDownloadingPdf(false)
      setOpeningPdf(false)
    }
  }

  const handleDownloadInvoicePdf = () => handleInvoicePdfAction('download')
  const handleOpenInvoicePdfInNewTab = () => handleInvoicePdfAction('open')

  // Open Return / Credit Note Modal
    // Open Return / Credit Note Modal
  const handleOpenCreditNoteModal = async (invoice) => {
    if (invoice.buyerType === 'client') {
      setCustomAlert({
        type: 'error',
        title: 'Action Not Allowed',
        message: 'Credit Notes cannot be issued for Client Invoices. Please use Cancel Invoice instead.'
      })
      return
    }
    try {
      const res = await api(`/billing/invoices/${invoice.id}`)
      setCreditNoteModalInvoice(res)
      setCnFormError('')
      setCnForm({
        reason: 'Defective / Damaged equipment returned for warranty replacement',
        items: res.items.map(item => ({
          invoiceItemId: item.id,
          productId: item.product_id,
          productName: item.product_name,
          unitPrice: Number(item.unitPrice || 0),
          gstRate: Number(item.gstRate || 0),
          maxQty: Number(item.availableReturnQuantity ?? item.quantity ?? 0),
          requiresSerials: Boolean(item.requires_serials),
          allSerials: (item.serials || []).map(s => ({
            id: s.serial_id || s.id,
            serial_no: s.serial_no,
            isReturned: Boolean(s.isReturned),
            returnedCreditNoteNo: s.returnedCreditNoteNo
          })),
          quantity: 0,
          serialIds: []
        }))
      })
    } catch (err) {
      setCustomAlert({ type: 'error', title: 'Return Error', message: err.message || 'Failed to load invoice items for return.' })
    }
  }

  // Credit Note Toggle Serial
  const toggleReturnSerial = (itemIdx, serialId) => {
    const sId = Number(serialId)
    setCnForm(prev => {
      const nextItems = prev.items.map((it, idx) => {
        if (idx !== itemIdx) return it
        const set = new Set(it.serialIds.map(Number))
        if (set.has(sId)) set.delete(sId)
        else set.add(sId)
        const updatedIds = Array.from(set)
        return {
          ...it,
          serialIds: updatedIds,
          quantity: updatedIds.length
        }
      })
      return { ...prev, items: nextItems }
    })
  }

  // Quick Select All / Clear Serials for an item row (Only unreturned serials)
  const handleSelectAllReturnSerials = (itemIdx) => {
    setCnForm(prev => {
      const nextItems = prev.items.map((it, idx) => {
        if (idx !== itemIdx) return it
        const unreturnedIds = (it.allSerials || []).filter(s => !s.isReturned).map(s => Number(s.id))
        const isAllSelected = it.serialIds.length === unreturnedIds.length && unreturnedIds.length > 0
        const updatedIds = isAllSelected ? [] : unreturnedIds
        return {
          ...it,
          serialIds: updatedIds,
          quantity: updatedIds.length
        }
      })
      return { ...prev, items: nextItems }
    })
  }

  // Credit Note Bulk Qty Change
  const handleReturnQtyChange = (itemIdx, val) => {
    setCnForm(prev => {
      const nextItems = [...prev.items]
      const current = nextItems[itemIdx]
      const parsed = Math.max(0, Math.min(Number(val) || 0, current.maxQty))
      current.quantity = parsed
      return { ...prev, items: nextItems }
    })
  }

  // Live Credit Note Amount Calculation
  const cnCalculations = useMemo(() => {
    if (!cnForm.items) return { taxable: 0, tax: 0, grandTotal: 0 }
    let taxable = 0
    let tax = 0
    cnForm.items.forEach(it => {
      const qty = it.requiresSerials ? (it.serialIds?.length || 0) : (Number(it.quantity) || 0)
      const t = qty * Number(it.unitPrice || 0)
      const tx = (t * Number(it.gstRate || 0)) / 100
      taxable += t
      tax += tx
    })
    return {
      taxable,
      tax,
      grandTotal: Math.round(taxable + tax)
    }
  }, [cnForm.items])

  // Submit Credit Note
  const handleSaveCreditNote = (e) => {
    e.preventDefault()
    setCnFormError('')

    const returnItems = cnForm.items.filter(i => (i.requiresSerials ? i.serialIds.length > 0 : Number(i.quantity) > 0))
    if (!returnItems.length) {
      setCnFormError('Please select at least 1 unreturned serial or item quantity to return')
      return
    }

    setConfirmModal({
      title: 'Confirm Goods Return & Restock',
      message: `Are you sure you want to issue Credit Note for ₹${cnCalculations.grandTotal.toLocaleString('en-IN')} and restock ${returnItems.reduce((acc, i) => acc + (i.requiresSerials ? i.serialIds.length : Number(i.quantity)), 0)} item(s) back into your warehouse inventory?`,
      confirmText: 'Yes, Issue Credit Note & Restock',
      confirmStyle: { background: '#dc2626' },
      onConfirm: () => executeSaveCreditNote()
    })
  }

  const executeSaveCreditNote = async () => {
    setSavingCn(true)
    setCnFormError('')
    setCnFormError('')

    try {
      const returnItems = cnForm.items.filter(i => (i.requiresSerials ? i.serialIds.length > 0 : Number(i.quantity) > 0))
      if (!returnItems.length) throw new Error('Please select at least 1 item or serial number to return')

      const payload = {
        invoiceId: creditNoteModalInvoice.invoice.id,
        reason: cnForm.reason.trim(),
        items: returnItems.map(i => ({
          invoiceItemId: i.invoiceItemId,
          quantity: i.requiresSerials ? i.serialIds.length : Number(i.quantity),
          serialIds: i.serialIds || []
        }))
      }

      await api('/billing/credit-notes', {
        method: 'POST',
        body: JSON.stringify(payload)
      })

      setCreditNoteModalInvoice(null)
      loadAllData()
      setCustomAlert({
        type: 'success',
        title: 'Credit Note Issued',
        message: 'Credit note has been issued successfully, inventory restocked, and buyer balance adjusted.'
      })
    } catch (err) {
      setCnFormError(err.message || 'Failed to issue credit note')
    } finally {
      setSavingCn(false)
    }
  }

  // Open Payment Modal for User Account
  const handleOpenAccountPaymentModal = (acc) => {
    setPaymentModalAccount(acc)
    setPaymentFormError('')
    setPaymentForm({
      amount: String(acc.totalOutstanding > 0 ? acc.totalOutstanding : ''),
      paymentMode: 'upi',
      transactionRef: '',
      paymentDate: new Date().toISOString().split('T')[0],
      notes: '',
    })
  }

  // Save Payment against User Account
  const handleSaveAccountPayment = (e) => {
    e.preventDefault()
    setPaymentFormError('')

    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
      setPaymentFormError('Please enter a valid payment amount')
      return
    }

    setConfirmModal({
      title: 'Confirm Payment Collection',
      message: `Record payment receipt of ₹${Number(paymentForm.amount).toLocaleString('en-IN')} via ${paymentForm.paymentMode.toUpperCase()} from ${paymentModalAccount.buyerName}?`,
      confirmText: 'Yes, Record Payment',
      confirmStyle: {},
      onConfirm: () => executeSaveAccountPayment()
    })
  }

  const executeSaveAccountPayment = async () => {
    setSavingPayment(true)
    setPaymentFormError('')
    setPaymentFormError('')

    try {
      const res = await api('/billing/ledger/collect-payment', {
        method: 'POST',
        body: JSON.stringify({
          buyerType: paymentModalAccount.buyerType,
          buyerId: paymentModalAccount.buyerId,
          sellerId: paymentModalAccount.sellerId,
          amount: Number(paymentForm.amount),
          paymentMode: paymentForm.paymentMode,
          transactionRef: paymentForm.transactionRef.trim() || undefined,
          paymentDate: paymentForm.paymentDate,
          notes: paymentForm.notes.trim() || undefined,
        })
      })

      setPaymentModalAccount(null)
      loadAllData()
      setCustomAlert({
        type: 'success',
        title: 'Payment Recorded',
        message: res.message || 'Payment voucher recorded and auto-allocated to outstanding invoices!'
      })
    } catch (err) {
      setPaymentFormError(err.message || 'Failed to record payment')
    } finally {
      setSavingPayment(false)
    }
  }

  // Open User Statement Modal
  const handleOpenStatementModal = async (acc) => {
    setStatementModalAccount(acc)
    setLoadingStatement(true)
    try {
      const res = await api(`/billing/ledger/statement/${acc.buyerType}/${acc.buyerId}?seller_id=${acc.sellerId}`)
      setStatementData(res)
    } catch (err) {
      setCustomAlert({ type: 'error', title: 'Statement Error', message: err.message || 'Failed to load user statement.' })
    } finally {
      setLoadingStatement(false)
    }
  }

  // Cancel an Invoice
  const handleCancelInvoice = (inv) => {
    setConfirmModal({
      title: 'Cancel Tax Invoice',
      message: `Are you sure you want to cancel Tax Invoice ${inv.invoiceNo}? ${
        inv.buyerType === 'client'
          ? "The client's installation stage will be set back to Pending, and all equipment items will be returned to your in-stock inventory."
          : 'All equipment items and serials transferred in this invoice will be restored back to your in-stock inventory.'
      }`,
      confirmText: 'Yes, Cancel Invoice',
      confirmStyle: { background: '#dc2626', borderColor: '#b91c1c', color: '#fff' },
      onConfirm: async () => {
        try {
          await api(`/billing/invoices/${inv.id}/cancel`, { method: 'POST' })
          setCustomAlert({
            type: 'success',
            title: 'Invoice Cancelled',
            message: `Invoice ${inv.invoiceNo} has been cancelled successfully. All items are back in your stock.`
          })
          await loadAllData()
        } catch (err) {
          setCustomAlert({
            type: 'error',
            title: 'Cancellation Failed',
            message: err.message || 'Failed to cancel invoice.'
          })
        }
      }
    })
  }

  return (
    <section className="page">
      {/* Page Heading matching Theme */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Financial & Equipment Billing</p>
          <h1>Billing & Ledger</h1>
          <p>Generate tax invoices, manage downline equipment transfers, collect payments, issue credit notes, and view ledgers.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button className="secondary-button" onClick={() => loadAllData(true)} title="Refresh billing">
            <RotateCcw size={16} />
            Refresh
          </button>
          {can('billing.create') && (
            <button className="primary-button" onClick={handleOpenCreateInvoice}>
              <Plus size={18} />
              Create Tax Invoice
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Row matching Theme */}
      <div className="stats-row">
        <div className="stat">
          <span><FileText size={20} /></span>
          <div>
            <strong>₹{((activeTab === 'ledger' ? ledgerSummary.totalReceivables : stats.totalSalesInvoiced) || 0).toLocaleString('en-IN')}</strong>
            <small>Total Sales Invoiced</small>
          </div>
        </div>
        <div className="stat">
          <span className="green"><CheckCircle2 size={20} /></span>
          <div>
            <strong>₹{((activeTab === 'ledger' ? ledgerSummary.totalCollected : stats.totalCollected) || 0).toLocaleString('en-IN')}</strong>
            <small>Total Payments Collected</small>
          </div>
        </div>
        <div className="stat">
          <span><ReturnIcon size={20} color="#dc2626" /></span>
          <div>
            <strong style={{ color: ((activeTab === 'ledger' ? ledgerSummary.totalCreditNotes : stats.totalCreditNotes) || 0) > 0 ? '#dc2626' : '#64748b' }}>
              ₹{((activeTab === 'ledger' ? ledgerSummary.totalCreditNotes : stats.totalCreditNotes) || 0).toLocaleString('en-IN')}
            </strong>
            <small>Total Returns / Credit Notes</small>
          </div>
        </div>
        <div className="stat">
          <span><Clock size={20} /></span>
          <div>
            <strong style={{ color: ((activeTab === 'ledger' ? ledgerSummary.netOutstanding : stats.outstandingReceivables) || 0) > 0 ? '#dc2626' : '#15803d' }}>
              ₹{((activeTab === 'ledger' ? ledgerSummary.netOutstanding : stats.outstandingReceivables) || 0).toLocaleString('en-IN')}
            </strong>
            <small>Net Outstanding Receivables</small>
          </div>
        </div>
      </div>

      {/* Main Panel with Filter Controls and Tabs */}
      <div className="panel">
        {/* Navigation Tabs matching Theme */}
        <div style={{ padding: '12px 16px 0', borderBottom: '1px solid var(--line)', background: '#fafbfc' }}>
          <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', gap: '4px' }}>
            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'sales' ? 'active' : ''}`}
              onClick={() => handleTabChange('sales')}
            >
              <FileText size={14} /> Invoices Issued (Sales)
              <span className="tab-badge">{invoices.length}</span>
            </button>

            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'purchases' ? 'active' : ''}`}
              onClick={() => handleTabChange('purchases')}
            >
              <ArrowDownLeft size={14} /> Invoices Received (Purchases)
              <span className="tab-badge">{purchaseInvoices.length}</span>
            </button>

            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'credit_notes' ? 'active' : ''}`}
              onClick={() => handleTabChange('credit_notes')}
            >
              <ReturnIcon size={14} /> Returns & Credit Notes
              <span className="tab-badge">{creditNotes.length}</span>
            </button>

            <button
              type="button"
              className={`product-tab-btn ${activeTab === 'ledger' ? 'active' : ''}`}
              onClick={() => handleTabChange('ledger')}
            >
              <BookOpen size={14} /> User Outstanding & Ledger
              <span className="tab-badge">{ledgerAccounts.length}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls (for Sales & Purchases) matching Theme */}
        {(activeTab === 'sales' || activeTab === 'purchases') && (
          <div className="rm-filter-panel" style={{ gridTemplateColumns: (isAdmin || meta.billingOwners.length > 1) ? '230px 180px minmax(220px, 1.4fr) auto' : '180px minmax(220px, 1.4fr) auto', position: 'relative', overflow: 'visible' }}>
            {(isAdmin || meta.billingOwners.length > 1) && (
              <label>
                <span>{activeTab === 'purchases' ? 'Purchase Account' : 'Billing Owner'}</span>
                <HierarchyUserSelect
                  users={meta.billingOwners || []}
                  value={billingOwnerFilter === 'mine' || billingOwnerFilter === 'all' ? '' : billingOwnerFilter}
                  onChange={(val) => setBillingOwnerFilter(val || 'mine')}
                  placeholder={meta.canViewAll ? 'All Accounts (or select user)' : 'My Team (Own + Downline)'}
                  isActive={Boolean(billingOwnerFilter && billingOwnerFilter !== 'mine' && billingOwnerFilter !== 'all')}
                />
              </label>
            )}
            <label>
              <span>Payment Status</span>
              <select value={paymentStatusFilter} onChange={(e) => setPaymentStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="unpaid">Unpaid</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="paid">Paid</option>
              </select>
            </label>

            <label className="rm-keyword">
              <span>Search Invoices</span>
              <div className="search">
                <Search size={14} />
                <input
                  placeholder="Invoice #, buyer name, phone…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadAllData()}
                />
              </div>
            </label>

            <button
              type="button"
              className="secondary-button rm-search-button"
              onClick={() => { setSearch(''); setPaymentStatusFilter(''); setBillingOwnerFilter('mine'); }}
              title="Reset filters"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>
        )}

        {activeTab === 'ledger' && (isAdmin || meta.billingOwners.length > 1) && (
          <div className="rm-filter-panel" style={{ gridTemplateColumns: 'minmax(240px, 360px) auto', justifyContent: 'start', position: 'relative', overflow: 'visible' }}>
            <label>
              <span>Ledger Owner</span>
              <HierarchyUserSelect
                users={meta.billingOwners || []}
                value={billingOwnerFilter === 'mine' || billingOwnerFilter === 'all' ? '' : billingOwnerFilter}
                onChange={(val) => setBillingOwnerFilter(val || 'mine')}
                placeholder={meta.canViewAll ? 'All Accounts (or select user)' : 'My Team (Own + Downline)'}
                isActive={Boolean(billingOwnerFilter && billingOwnerFilter !== 'mine' && billingOwnerFilter !== 'all')}
              />
            </label>
            <button type="button" className="secondary-button rm-search-button" onClick={() => setBillingOwnerFilter('mine')}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        )}

        {/* TAB 1: Invoices Issued (Sales) */}
        {activeTab === 'sales' && (
          loading ? (
            <div className="table-empty"><span className="spinner" /> Loading sales invoices…</div>
          ) : invoices.length === 0 ? (
            <div className="table-empty">No issued sales invoices found. Click "Create Tax Invoice" to generate one.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '45px' }}>#</th>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Buyer (Team / Client)</th>
                    <th>Buyer Role</th>
                    <th>Taxable Amt</th>
                    <th>GST Amount</th>
                    <th>Grand Total</th>
                    <th>Paid / Balance</th>
                    <th>Status</th>
                    <th className="actions-column">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv, idx) => (
                    <tr key={inv.id} style={inv.status === 'cancelled' ? { opacity: 0.75, background: '#fafafa' } : undefined}>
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: 'var(--blue)', fontWeight: 700, cursor: 'pointer', fontFamily: 'monospace', fontSize: '12px', padding: 0 }}
                            onClick={() => handleOpenPrintInvoice(inv.id)}
                          >
                            {inv.invoiceNo}
                          </button>
                          {inv.attachmentUrl && (
                            <a
                              href={inv.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Download Attachment: ${inv.attachmentName || 'Attachment'}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '10px',
                                fontWeight: 700,
                                color: '#2563eb',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                textDecoration: 'none'
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Paperclip size={10} />
                              <span>File</span>
                            </a>
                          )}
                        </div>
                      </td>
                      <td><small className="cell-sub">{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</small></td>
                      <td>
                        <div className="user-cell">
                          <div>
                            <strong>{inv.buyerName || '—'}</strong>
                            {inv.buyerPhone && <small className="cell-sub">{inv.buyerPhone}</small>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`role-badge ${inv.buyerType === 'client' ? 'rank-0' : 'rank-4'}`}>
                          {inv.buyerRole || 'Downline Member'}
                        </span>
                      </td>
                      <td><span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>₹{inv.taxableAmount.toLocaleString('en-IN')}</span></td>
                      <td><span style={{ fontSize: '12px', color: '#64748b' }}>₹{inv.taxAmount.toLocaleString('en-IN')}</span></td>
                      <td><strong style={{ fontSize: '13px', color: '#0f172a' }}>₹{inv.grandTotal.toLocaleString('en-IN')}</strong></td>
                      <td>
                        <div style={{ fontSize: '11.5px' }}>
                          <span style={{ color: '#15803d', fontWeight: 700 }}>₹{inv.paidAmount.toLocaleString('en-IN')}</span>
                          {inv.creditedAmount > 0 && (
                            <span style={{ color: '#dc2626', display: 'block', fontSize: '10px', fontWeight: 700 }}>
                              CN: -₹{inv.creditedAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                          {inv.balanceAmount > 0 && (
                            <span style={{ color: '#b45309', display: 'block', fontSize: '10.5px' }}>Due: ₹{inv.balanceAmount.toLocaleString('en-IN')}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {inv.status === 'cancelled' ? (
                          <span className="role-badge" style={{ color: '#dc2626', background: '#fee2e2', border: '1px solid #fecaca', fontWeight: 700 }}>
                            Cancelled
                          </span>
                        ) : inv.creditedAmount > 0 && inv.balanceAmount === 0 ? (
                          <span className="role-badge" style={{ color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', fontWeight: 700 }}>
                            {inv.creditedAmount >= inv.grandTotal ? 'Fully Returned' : 'Returned & Cleared'}
                          </span>
                        ) : inv.creditedAmount > 0 && inv.balanceAmount > 0 ? (
                          <span className="role-badge rank-3" style={{ fontWeight: 700 }}>
                            Partially Returned
                          </span>
                        ) : (
                          <span className={`role-badge ${inv.paymentStatus === 'paid' ? 'rank-4' : inv.paymentStatus === 'partially_paid' ? 'rank-3' : ''}`} style={{ color: inv.paymentStatus === 'unpaid' ? '#dc2626' : undefined, background: inv.paymentStatus === 'unpaid' ? '#fee2e2' : undefined, fontWeight: 700 }}>
                            {inv.paymentStatus === 'paid' ? 'Paid' : inv.paymentStatus === 'partially_paid' ? 'Partially Paid' : 'Unpaid'}
                          </span>
                        )}
                      </td>
                      <td className="actions-column">
                        <div className="row-actions">
                          {(isAdmin || Number(inv.sellerId) === Number(user?.id)) && inv.status !== 'cancelled' && (
                            <button type="button" className="icon-button edit-action" title="Edit Invoice" onClick={() => handleOpenEditInvoice(inv)}>
                              <Pencil size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-button view-action"
                            title="View & Print Tax Invoice"
                            onClick={() => handleOpenPrintInvoice(inv.id)}
                          >
                            <Printer size={15} />
                          </button>
                          {can('billing.credit_note') && inv.canReturn && inv.buyerType !== 'client' && inv.status !== 'cancelled' && (
                            <button
                              type="button"
                              className="icon-button delete-action"
                              title="Issue Return / Credit Note"
                              onClick={() => handleOpenCreditNoteModal(inv)}
                            >
                              <ReturnIcon size={15} />
                            </button>
                          )}
                          {(isAdmin || Number(inv.sellerId) === Number(user?.id)) && inv.status !== 'cancelled' && (
                            <button
                              type="button"
                              className="icon-button delete-action"
                              title="Cancel Invoice"
                              onClick={() => handleCancelInvoice(inv)}
                            >
                              <XCircle size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 2: Invoices Received (Purchases from Upline) */}
        {activeTab === 'purchases' && (
          loading ? (
            <div className="table-empty"><span className="spinner" /> Loading purchase invoices…</div>
          ) : purchaseInvoices.length === 0 ? (
            <div className="table-empty">No invoices received from upline.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '45px' }}>#</th>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Seller (Upline Member)</th>
                    <th>Grand Total</th>
                    <th>Paid Amount</th>
                    <th>Outstanding Payable</th>
                    <th>Status</th>
                    <th className="actions-column">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseInvoices.map((inv, idx) => (
                    <tr key={inv.id}>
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: 'var(--blue)', fontWeight: 700, cursor: 'pointer', fontFamily: 'monospace', fontSize: '12px', padding: 0 }}
                            onClick={() => handleOpenPrintInvoice(inv.id)}
                          >
                            {inv.invoiceNo}
                          </button>
                          {inv.attachmentUrl && (
                            <a
                              href={inv.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Download Attachment: ${inv.attachmentName || 'Attachment'}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '10px',
                                fontWeight: 700,
                                color: '#2563eb',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                textDecoration: 'none'
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Paperclip size={10} />
                              <span>File</span>
                            </a>
                          )}
                        </div>
                      </td>
                      <td><small className="cell-sub">{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</small></td>
                      <td>
                        <div className="user-cell">
                          <div>
                            <strong>{inv.sellerName}</strong>
                            <small className="cell-sub">{inv.sellerRole} · {inv.sellerPhone}</small>
                          </div>
                        </div>
                      </td>
                      <td><strong style={{ fontSize: '13px', color: '#0f172a' }}>₹{inv.grandTotal.toLocaleString('en-IN')}</strong></td>
                      <td><span style={{ color: '#15803d', fontWeight: 700 }}>₹{inv.paidAmount.toLocaleString('en-IN')}</span></td>
                      <td>
                        <span style={{ color: inv.balanceAmount > 0 ? '#dc2626' : '#15803d', fontWeight: 700 }}>
                          ₹{inv.balanceAmount.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <span className={`role-badge ${inv.paymentStatus === 'paid' ? 'rank-4' : inv.paymentStatus === 'partially_paid' ? 'rank-3' : ''}`} style={{ color: inv.paymentStatus === 'unpaid' ? '#dc2626' : undefined, background: inv.paymentStatus === 'unpaid' ? '#fee2e2' : undefined }}>
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td className="actions-column">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button view-action"
                            title="View & Print Tax Invoice"
                            onClick={() => handleOpenPrintInvoice(inv.id)}
                          >
                            <Printer size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 3: Returns & Credit Notes */}
        {activeTab === 'credit_notes' && (
          loading ? (
            <div className="table-empty"><span className="spinner" /> Loading credit notes…</div>
          ) : creditNotes.length === 0 ? (
            <div className="table-empty">No returns or credit notes recorded.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '45px' }}>#</th>
                    <th>Credit Note No</th>
                    <th>Orig. Invoice No</th>
                    <th>Issue Date</th>
                    <th>Buyer / Client</th>
                    <th>Credited Amount</th>
                    <th>Reason</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {creditNotes.map((cn, idx) => (
                    <tr key={cn.id}>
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
                      <td><code style={{ fontSize: '11.5px', color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', padding: '2px 6px', borderRadius: '3px', fontWeight: 700 }}>{cn.credit_note_no}</code></td>
                      <td><span style={{ fontFamily: 'monospace', fontSize: '11.5px' }}>{cn.invoice_no}</span></td>
                      <td><small className="cell-sub">{new Date(cn.issue_date).toLocaleDateString('en-IN')}</small></td>
                      <td><strong>{cn.buyerName}</strong></td>
                      <td><strong style={{ color: '#dc2626', fontSize: '13px' }}>₹{cn.grandTotal.toLocaleString('en-IN')}</strong></td>
                      <td><span style={{ fontSize: '12px', color: '#475569' }}>{cn.reason}</span></td>
                      <td><span className="role-badge rank-4">{cn.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 4: User-Wise Financial Ledger & Outstanding Accounts */}
        {activeTab === 'ledger' && (
          <div style={{ padding: '16px' }}>
            {loading ? (
              <div className="table-empty"><span className="spinner" /> Loading user ledger accounts…</div>
            ) : ledgerAccounts.length === 0 ? (
              <div className="table-empty">No buyer accounts with transactions recorded yet.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '45px' }}>#</th>
                      <th>Buyer Account</th>
                      <th>Role / Type</th>
                      <th>Invoices</th>
                      <th>Total Invoiced</th>
                      <th>Total Paid</th>
                      <th>Credit Notes</th>
                      <th>Outstanding Balance</th>
                      <th style={{ width: '220px', textAlign: 'center' }}>Account Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerAccounts.map((acc, idx) => (
                      <tr key={`${acc.sellerId}_${acc.buyerType}_${acc.buyerId}`}>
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
                              <strong>{acc.buyerName}</strong>
                              {acc.buyerPhone && <small className="cell-sub">{acc.buyerPhone}</small>}
                              <small className="cell-sub">Bill owner: {acc.sellerName}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`role-badge ${acc.buyerType === 'client' ? 'rank-0' : 'rank-4'}`}>
                            {acc.buyerRole}
                          </span>
                        </td>
                        <td><strong>{acc.totalInvoices}</strong></td>
                        <td><span style={{ fontSize: '12.5px', fontWeight: 600 }}>₹{acc.totalInvoiced.toLocaleString('en-IN')}</span></td>
                        <td><span style={{ fontSize: '12.5px', color: '#15803d', fontWeight: 700 }}>₹{acc.totalPaid.toLocaleString('en-IN')}</span></td>
                        <td><span style={{ fontSize: '12.5px', color: '#dc2626' }}>₹{acc.totalCreditNotes.toLocaleString('en-IN')}</span></td>
                        <td>
                          <strong style={{ fontSize: '13px', color: acc.totalOutstanding > 0 ? '#dc2626' : '#15803d' }}>
                            ₹{acc.totalOutstanding.toLocaleString('en-IN')}
                          </strong>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            {can('billing.payment') && acc.totalOutstanding > 0 && acc.buyerType !== 'client' && (
                              <button
                                type="button"
                                className="primary-button"
                                style={{ height: '30px', padding: '0 10px', fontSize: '11px', gap: '4px' }}
                                onClick={() => handleOpenAccountPaymentModal(acc)}
                                title="Collect Payment against this user account"
                              >
                                <DollarSign size={13} /> Collect
                              </button>
                            )}
                            <button
                              type="button"
                              className="secondary-button"
                              style={{ height: '30px', padding: '0 10px', fontSize: '11px', gap: '4px' }}
                              onClick={() => handleOpenStatementModal(acc)}
                              title="View full chronological account statement"
                            >
                              <BookOpen size={13} /> Statement
                            </button>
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
      </div>

      {/* CREATE TAX INVOICE MODAL SYNCHRONIZED WITH THEME */}
      {createInvoiceModalOpen && (
        <Modal
          isOpen={createInvoiceModalOpen}
          onClose={() => !savingInvoice && setCreateInvoiceModalOpen(false)}
          title={editingInvoiceId ? 'Edit Tax Invoice' : 'Create New Tax Invoice'}
          width="1020px"
        >
          <form onSubmit={handleSaveInvoice} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '84vh', overflowY: 'auto' }}>
            {invoiceFormError && (
              <div className="alert error table-alert">{invoiceFormError}</div>
            )}

            {/* Section 1: Buyer & Invoicing Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1e293b', borderBottom: '1px solid var(--line)', paddingBottom: '6px' }}>
                <Building2 size={15} color="var(--blue)" />
                <span>1. Buyer & Invoice Information</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Buyer Type <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                  </span>
                  <select
                    disabled={Boolean(editingInvoiceId)}
                    value={invoiceForm.buyerType}
                    onChange={(e) => {
                      const bt = e.target.value
                      setInvoiceForm({
                        ...invoiceForm,
                        buyerType: bt,
                        buyerId: ''
                      })
                    }}
                  >
                    <option value="hierarchy_user">Downline Team Member (Stockist / Dealer / Installer)</option>
                    <option value="client">End-User Client (Installation & Warranty)</option>
                  </select>
                </label>

                <div style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Select {invoiceForm.buyerType === 'client' ? `Client Site (${meta.clients.length} available)` : `Downline Member (${meta.downlineUsers.length} available)`} <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                  </span>
                  {invoiceForm.buyerType === 'client' ? (
                    <ClientSelect
                      clients={meta.clients}
                      value={invoiceForm.buyerId}
                      disabled={Boolean(editingInvoiceId)}
                      placeholder="-- Search & Choose Client Site (Name, Phone, City, Capacity) --"
                      onChange={(val) => setInvoiceForm({ ...invoiceForm, buyerId: val })}
                      selectStyle={{
                        minHeight: '38px',
                        height: '38px',
                        fontSize: '12px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                      }}
                    />
                  ) : (
                    <ParentSelect
                      parents={meta.downlineUsers}
                      value={invoiceForm.buyerId}
                      disabled={Boolean(editingInvoiceId)}
                      placeholder="-- Search & Choose Downline Member (Name, ID, Phone, Role) --"
                      onChange={(val) => setInvoiceForm({ ...invoiceForm, buyerId: val })}
                      selectStyle={{
                        minHeight: '38px',
                        height: '38px',
                        fontSize: '12px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                      }}
                    />
                  )}
                </div>

                <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Invoice Date <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                  </span>
                  <input
                    type="date"
                    required
                    value={invoiceForm.invoiceDate}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceDate: e.target.value })}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span>Payment Due Date (Optional)</span>
                  <input
                    type="date"
                    value={invoiceForm.dueDate}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                  />
                </label>
              </div>
            </div>

            {/* Section 2: Line Items & Equipment */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1e293b' }}>
                  <Layers size={15} color="var(--blue)" />
                  <span>2. Equipment & Accessories Line Items ({invoiceForm.items.length})</span>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  style={{ padding: '4px 10px', fontSize: '11.5px', height: '28px' }}
                  onClick={handleAddItemRow}
                >
                  <Plus size={13} /> Add Item Row
                </button>
              </div>

              <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: '8px', overflowX: 'auto' }}>
                <table style={{ width: '100%', minWidth: '780px', tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '38px', textAlign: 'center' }}>#</th>
                      <th style={{ width: '34%' }}>Product / Equipment</th>
                      <th style={{ width: '19%' }}>Quantity / Serials</th>
                      <th style={{ width: '16%' }}>Unit Rate (₹)</th>
                      <th style={{ width: '13%' }}>GST Rate</th>
                      <th style={{ width: '14%', textAlign: 'right' }}>Total (₹)</th>
                      <th style={{ width: '38px', textAlign: 'center' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceForm.items.map((item, idx) => {
                      const prod = meta.products.find(p => String(p.id) === String(item.productId))
                      const qty = prod?.requiresSerials ? (item.serialIds?.length || 0) : (Number(item.quantity) || 0)
                      const price = Number(item.unitPrice) || 0
                      const rate = Number(item.gstRate) || 0
                      const taxable = qty * price
                      const total = taxable + (taxable * rate) / 100

                      return (
                        <tr key={idx}>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                minWidth: '22px',
                                height: '22px',
                                padding: '0 4px',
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
                            <select
                              required
                              disabled={Boolean(editingInvoiceId && item.itemId)}
                              style={{ width: '100%', height: '36px', fontSize: '12px' }}
                              value={item.productId}
                              onChange={(e) => handleItemChange(idx, 'productId', e.target.value)}
                            >
                              <option value="">-- Select Product --</option>
                              {meta.products.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.name} {p.requiresSerials ? `[🛡️ ${p.availableSerialCount} in stock]` : `[📦 ${p.availableQuantity || 0} ${p.category_unit_label || 'Nos'} in stock]`}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {prod?.requiresSerials ? (
                              <button
                                type="button"
                                style={{
                                  padding: '0 8px',
                                  height: '36px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  background: item.serialIds.length > 0 ? '#f0fdf4' : '#eff6ff',
                                  border: item.serialIds.length > 0 ? '1.5px solid #86efac' : '1.5px solid #bfdbfe',
                                  color: item.serialIds.length > 0 ? '#15803d' : '#1d4ed8',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  width: '100%',
                                  justifyContent: 'center'
                                }}
                                onClick={() => setSerialPickerItemIndex(idx)}
                                title={editingInvoiceId ? "Click to modify / add / remove serials" : "Click to select serials"}
                              >
                                <QrCode size={13} />
                                {item.serialIds.length > 0 ? `${item.serialIds.length} Serials Picked` : 'Pick Serials'}
                              </button>
                            ) : (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    required
                                    style={{ width: '100%', height: '36px', fontSize: '12.5px', textAlign: 'center' }}
                                    value={item.quantity}
                                    onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                  />
                                  <span style={{ color: '#64748b', fontSize: '11px', fontWeight: 600, minWidth: '28px' }}>{prod?.category_unit_label || 'Nos'}</span>
                                </div>
                                {prod && (
                                  <div style={{
                                    fontSize: '10px',
                                    marginTop: '2px',
                                    textAlign: 'center',
                                    color: ((editingInvoiceId && item.itemId ? (Number(prod.availableQuantity || 0) + Number(item.originalQuantity || 0)) : Number(prod.availableQuantity || 0)) >= Number(item.quantity)) ? '#15803d' : '#dc2626',
                                    fontWeight: 600
                                  }}>
                                    Avail: {editingInvoiceId && item.itemId
                                      ? `${Number(prod.availableQuantity || 0) + Number(item.originalQuantity || 0)} (incl. this bill)`
                                      : `${prod.availableQuantity || 0}`} {prod?.category_unit_label || 'Nos'}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              required
                              placeholder="0.00"
                              style={{ width: '100%', height: '36px', fontSize: '12.5px', fontWeight: 600 }}
                              value={item.unitPrice}
                              onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                            />
                          </td>
                          <td>
                            <select
                              style={{ width: '100%', height: '36px', fontSize: '11.5px' }}
                              value={item.gstRate}
                              onChange={(e) => handleItemChange(idx, 'gstRate', Number(e.target.value))}
                            >
                              <option value="0">0% (Nil)</option>
                              <option value="5">5% GST</option>
                              <option value="12">12% GST</option>
                              <option value="18">18% GST</option>
                              <option value="28">28% GST</option>
                            </select>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>
                              ₹{total.toLocaleString('en-IN')}
                            </strong>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {invoiceForm.items.length > 1 && (
                              <button
                                type="button"
                                className="icon-button delete-action"
                                style={{ width: '30px', height: '30px' }}
                                title="Remove item"
                                onClick={() => handleRemoveItemRow(idx)}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 2.5: Downline Hierarchy Sequence Billing (Multi-Tier Invoicing Pipeline - Admin & Employee Only) */}
            {canUseSequenceBilling && !editingInvoiceId && (
              <div
                style={{
                  border: invoiceForm.enableHierarchySequence ? '1.5px solid #3b82f6' : '1px dashed #cbd5e1',
                  background: invoiceForm.enableHierarchySequence ? '#f8fafc' : '#fafafa',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  transition: 'all 0.2s ease',
                }}
              >
                {/* Header with Enable Switch */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        background: invoiceForm.enableHierarchySequence ? '#eff6ff' : '#f1f5f9',
                        color: invoiceForm.enableHierarchySequence ? '#2563eb' : '#64748b',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <GitMerge size={16} />
                    </span>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>Downline Hierarchy Sequence Billing</span>
                        {invoiceForm.enableHierarchySequence && (
                          <span style={{ fontSize: '10px', fontWeight: 700, background: '#dbeafe', color: '#1d4ed8', padding: '1px 7px', borderRadius: '10px' }}>
                            {1 + invoiceForm.hierarchyTiers.length} Tiers Active
                          </span>
                        )}
                      </h4>
                      <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b' }}>
                        Pass equipment serials and bills sequentially downline from the primary buyer to sub-dealers or client with margin/rate auto-calculation.
                      </p>
                    </div>
                  </div>

                  {/* Toggle Button */}
                  <button
                    type="button"
                    onClick={() => handleToggleHierarchySequence(!invoiceForm.enableHierarchySequence)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 12px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      border: invoiceForm.enableHierarchySequence ? '1px solid #2563eb' : '1px solid #cbd5e1',
                      background: invoiceForm.enableHierarchySequence ? '#2563eb' : '#ffffff',
                      color: invoiceForm.enableHierarchySequence ? '#ffffff' : '#334155',
                      boxShadow: invoiceForm.enableHierarchySequence ? '0 2px 4px rgba(37, 99, 235, 0.2)' : 'none',
                    }}
                  >
                    <GitMerge size={13} />
                    <span>{invoiceForm.enableHierarchySequence ? 'Sequence Active' : '+ Enable Sequence Billing'}</span>
                  </button>
                </div>

                {/* Expanded Sequence Configurator */}
                {invoiceForm.enableHierarchySequence && sequenceCalculations && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                    {/* Visual Flow Summary Strip */}
                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        overflowX: 'auto',
                        fontSize: '11px',
                      }}
                    >
                      <span style={{ fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        Supply Chain Flow:
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                        {(sequenceCalculations || []).map((tc, tIdx) => (
                          <div key={tIdx} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                            <span
                              style={{
                                background: tIdx === 0 ? '#eff6ff' : tIdx === sequenceCalculations.length - 1 ? '#f0fdf4' : '#faf5ff',
                                border: tIdx === 0 ? '1px solid #bfdbfe' : tIdx === sequenceCalculations.length - 1 ? '1px solid #bbf7d0' : '1px solid #e9d5ff',
                                color: tIdx === 0 ? '#1d4ed8' : tIdx === sequenceCalculations.length - 1 ? '#15803d' : '#7e22ce',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <span>#{tIdx + 1} {tc?.buyerName || 'Party'}</span>
                              <b style={{ color: '#0f172a' }}>₹{(tc?.grandTotal || 0).toLocaleString('en-IN')}</b>
                            </span>
                            {tIdx < sequenceCalculations.length - 1 && (
                              <ArrowRight size={13} color="#94a3b8" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Downline Steps (Tier 2, 3, etc.) */}
                    {invoiceForm.hierarchyTiers.map((tier, idx) => {
                      const tierCalc = sequenceCalculations[idx + 1]
                      const stepNum = idx + 2
                      const prevTierCalc = sequenceCalculations[idx]

                      return (
                        <div
                          key={tier.id || idx}
                          style={{
                            background: '#ffffff',
                            border: '1.5px solid #e2e8f0',
                            borderRadius: '8px',
                            padding: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                          }}
                        >
                          {/* Step Header */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ background: '#7c3aed', color: 'white', fontSize: '10px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px' }}>
                                Step {stepNum} (Downline Cascade)
                              </span>
                              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                                Seller: <strong>{prevTierCalc?.buyerName}</strong> &rarr; Next Buyer:
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
                                Step {stepNum} Bill: <b style={{ color: '#7c3aed' }}>₹{(tierCalc?.grandTotal || 0).toLocaleString('en-IN')}</b>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveHierarchyTier(idx)}
                                style={{
                                  border: 0,
                                  background: '#fee2e2',
                                  color: '#b91c1c',
                                  borderRadius: '4px',
                                  padding: '3px 6px',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                }}
                                title="Remove this sequence step"
                              >
                                <Trash2 size={11} /> Remove
                              </button>
                            </div>
                          </div>

                          {/* Buyer & Rate Configuration Grid */}
                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px', alignItems: 'start' }}>
                            {/* Buyer Selection */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                                  <input
                                    type="radio"
                                    name={`buyerType_${idx}`}
                                    checked={tier.buyerType === 'hierarchy_user'}
                                    onChange={() => handleHierarchyTierChange(idx, 'buyerType', 'hierarchy_user')}
                                  />
                                  <span>Downline Member</span>
                                </label>
                                <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                                  <input
                                    type="radio"
                                    name={`buyerType_${idx}`}
                                    checked={tier.buyerType === 'client'}
                                    onChange={() => handleHierarchyTierChange(idx, 'buyerType', 'client')}
                                  />
                                  <span>Client (End Consumer)</span>
                                </label>
                              </div>

                              {(() => {
                                const eligibleDownlineUsers = getDownlineUsersForSeller(prevTierCalc?.buyerId)
                                const eligibleClients = getClientsForSeller(prevTierCalc?.buyerId)

                                if (tier.buyerType === 'hierarchy_user') {
                                  if (eligibleDownlineUsers.length === 0) {
                                    return (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <div
                                          style={{
                                            width: '100%',
                                            minHeight: '34px',
                                            padding: '6px 10px',
                                            fontSize: '11.5px',
                                            background: '#fef2f2',
                                            border: '1px solid #fca5a5',
                                            borderRadius: '6px',
                                            color: '#991b1b',
                                            display: 'flex',
                                            alignItems: 'center',
                                          }}
                                        >
                                          No downline members registered under {prevTierCalc?.buyerName || 'selected seller'}
                                        </div>
                                        <span style={{ fontSize: '10.5px', color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                          <AlertCircle size={12} />
                                          <span>No further downline under this user. Please select <b>Client (End Consumer)</b> above.</span>
                                        </span>
                                      </div>
                                    )
                                  }

                                  return (
                                    <ParentSelect
                                      parents={eligibleDownlineUsers}
                                      value={tier.buyerId}
                                      placeholder={`-- Search & Choose Downline (${eligibleDownlineUsers.length} available) --`}
                                      onChange={(val) => handleHierarchyTierChange(idx, 'buyerId', val)}
                                      selectStyle={{
                                        minHeight: '34px',
                                        height: '34px',
                                        fontSize: '11.5px',
                                        borderRadius: '6px',
                                        border: '1px solid #cbd5e1',
                                      }}
                                    />
                                  )
                                }

                                return (
                                  <ClientSelect
                                    clients={eligibleClients}
                                    value={tier.buyerId}
                                    placeholder={`-- Search & Choose Client Site (${eligibleClients.length} available) --`}
                                    onChange={(val) => handleHierarchyTierChange(idx, 'buyerId', val)}
                                    selectStyle={{
                                      minHeight: '34px',
                                      height: '34px',
                                      fontSize: '11.5px',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                    }}
                                  />
                                )
                              })()}
                            </div>

                            {/* Pricing & Margin Strategy */}
                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', fontWeight: 800, color: '#1e293b' }}>Pricing Rule:</span>
                                <div style={{ display: 'flex', gap: '4px' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleHierarchyTierChange(idx, 'marginType', 'percentage')}
                                    style={{
                                      border: 0,
                                      fontSize: '10px',
                                      fontWeight: 700,
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      background: tier.marginType === 'percentage' ? '#2563eb' : '#e2e8f0',
                                      color: tier.marginType === 'percentage' ? '#ffffff' : '#475569',
                                    }}
                                  >
                                    % Markup
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleHierarchyTierChange(idx, 'marginType', 'fixed')}
                                    style={{
                                      border: 0,
                                      fontSize: '10px',
                                      fontWeight: 700,
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      background: tier.marginType === 'fixed' ? '#2563eb' : '#e2e8f0',
                                      color: tier.marginType === 'fixed' ? '#ffffff' : '#475569',
                                    }}
                                  >
                                    ₹ Fixed Rates
                                  </button>
                                </div>
                              </div>

                              {tier.marginType === 'percentage' ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '11px', color: '#475569' }}>Markup over previous tier:</span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.1"
                                      style={{ width: '60px', height: '28px', fontSize: '11.5px', textAlign: 'center', fontWeight: 700 }}
                                      value={tier.marginPercent}
                                      onChange={(e) => handleHierarchyTierChange(idx, 'marginPercent', e.target.value)}
                                    />
                                    <span style={{ fontWeight: 800, color: '#2563eb', fontSize: '12px' }}>%</span>
                                  </div>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  {(tierCalc?.items || []).map((item) => (
                                    <div key={item.productId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px' }}>
                                      <span style={{ color: '#475569', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.productName}>
                                        {item.productName}:
                                      </span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                        <span>₹</span>
                                        <input
                                          type="number"
                                          min="0"
                                          step="1"
                                          style={{ width: '80px', height: '24px', fontSize: '11px', textAlign: 'right', fontWeight: 600 }}
                                          value={tier.customPrices?.[item.productId] !== undefined ? tier.customPrices[item.productId] : item.unitPrice}
                                          onChange={(e) => handleTierCustomPriceChange(idx, item.productId, e.target.value)}
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Live calculations footer for this tier */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #cbd5e1', paddingTop: '4px', fontSize: '10.5px', color: '#64748b' }}>
                                <span>Taxable: ₹{(tierCalc?.taxable || 0).toLocaleString('en-IN')}</span>
                                <span>GST: ₹{(tierCalc?.gst || 0).toLocaleString('en-IN')}</span>
                                <strong style={{ color: '#0f172a' }}>Total: ₹{(tierCalc?.grandTotal || 0).toLocaleString('en-IN')}</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}

                    {/* Add Next Step Button (Only visible if the last buyer is NOT a client) */}
                    {(() => {
                      const lastTier = invoiceForm.hierarchyTiers.length > 0
                        ? invoiceForm.hierarchyTiers[invoiceForm.hierarchyTiers.length - 1]
                        : null
                      const isLastBuyerClient = lastTier
                        ? lastTier.buyerType === 'client'
                        : invoiceForm.buyerType === 'client'

                      if (isLastBuyerClient) {
                        return null
                      }

                      return (
                        <button
                          type="button"
                          onClick={handleAddHierarchyTier}
                          style={{
                            border: '1.5px dashed #93c5fd',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <Plus size={14} /> Add Next Downline Sequence Step (Tier {2 + invoiceForm.hierarchyTiers.length})
                        </button>
                      )
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Section 3: Terms, Notes & Summary Calculations */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span>Terms & Conditions (Printed on Invoice)</span>
                  <textarea
                    rows={2}
                    value={invoiceForm.termsAndConditions}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, termsAndConditions: e.target.value })}
                  />
                </label>

                <label style={{ display: 'grid', gap: '4px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                  <span>Notes / Dispatch Remarks</span>
                  <input
                    type="text"
                    placeholder="e.g. Dispatched via Central Warehouse Truck #RJ-14-GA-9012"
                    value={invoiceForm.notes}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
                  />
                </label>

                {/* Optional Document / Attachment */}
                <div style={{ display: 'grid', gap: '4px', marginTop: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Paperclip size={12} color="#0284c7" />
                      <span>Attachment / Supporting Document</span>
                      <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 500 }}>(Optional - Any Format)</span>
                    </span>
                    {(invoiceAttachmentFile || invoiceForm.attachmentUrl) && (
                      <button
                        type="button"
                        onClick={handleRemoveAttachment}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#dc2626',
                          fontSize: '10.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: 0
                        }}
                      >
                        <X size={11} /> Remove
                      </button>
                    )}
                  </div>

                  {(invoiceAttachmentFile || invoiceForm.attachmentUrl) ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      background: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      borderRadius: '6px',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <FileText size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#166534', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {invoiceAttachmentFile ? invoiceAttachmentFile.name : (invoiceForm.attachmentName || 'Attached Document')}
                          </span>
                          {invoiceAttachmentFile ? (
                            <small style={{ fontSize: '10px', color: '#15803d' }}>
                              {(invoiceAttachmentFile.size / 1024).toFixed(1)} KB · Ready to upload on save
                            </small>
                          ) : (
                            <small style={{ fontSize: '10px', color: '#15803d' }}>
                              Saved Attachment
                            </small>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {invoiceForm.attachmentUrl && !invoiceAttachmentFile && (
                          <a
                            href={invoiceForm.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#2563eb',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <ExternalLink size={11} /> View
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#475569',
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '4px',
                            padding: '2px 8px',
                            cursor: 'pointer'
                          }}
                        >
                          Replace
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        border: '1.5px dashed #cbd5e1',
                        borderRadius: '6px',
                        padding: '10px 14px',
                        background: '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#2563eb';
                        e.currentTarget.style.background = '#f8fafc';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#cbd5e1';
                        e.currentTarget.style.background = '#ffffff';
                      }}
                    >
                      <Upload size={14} color="#64748b" />
                      <span style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>
                        Click to attach file <span style={{ color: '#94a3b8' }}>(PDF, JPG, PNG, Excel, Word, ZIP, etc. - Optional)</span>
                      </span>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    style={{ display: 'none' }}
                    onChange={handleAttachmentChange}
                  />
                </div>
              </div>

              {/* Summary Calculation Box */}
              <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: 600 }}>
                  <span>Subtotal (Taxable Value):</span>
                  <span>₹{invoiceCalculations.subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#475569', fontWeight: 600 }}>Trade Discount (₹):</span>
                  <input
                    type="number"
                    min="0"
                    style={{ width: '90px', padding: '2px 6px', fontSize: '11.5px', textAlign: 'right', fontWeight: 600 }}
                    value={invoiceForm.discountAmount}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, discountAmount: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                  <span>CGST:</span>
                  <span>₹{invoiceCalculations.cgst.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                  <span>SGST:</span>
                  <span>₹{invoiceCalculations.sgst.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: '6px', marginTop: '2px', fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                  <span>Grand Total:</span>
                  <span style={{ color: 'var(--blue)' }}>₹{invoiceCalculations.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Modal Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '11px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setCreateInvoiceModalOpen(false)} disabled={savingInvoice}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={savingInvoice}>
                {savingInvoice ? (editingInvoiceId ? 'Updating Invoice…' : 'Generating Tax Invoice…') : (editingInvoiceId ? 'Update Tax Invoice' : 'Generate Tax Invoice & Transfer Serials')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ISSUE RETURN & CREDIT NOTE MODAL */}
      {creditNoteModalInvoice && (
        <Modal
          isOpen={Boolean(creditNoteModalInvoice)}
          onClose={() => !savingCn && setCreditNoteModalInvoice(null)}
          title={`Issue Credit Note: ${creditNoteModalInvoice.invoice.invoice_no}`}
          width="780px"
        >
          <form onSubmit={handleSaveCreditNote} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '82vh', overflowY: 'auto' }}>
            {cnFormError && <div className="alert error table-alert">{cnFormError}</div>}

            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
              <div>
                <span style={{ color: 'var(--muted)' }}>Buyer:</span> <strong>{creditNoteModalInvoice.invoice.buyerDisplayName}</strong>
                <small className="cell-sub" style={{ display: 'block' }}>Invoice Total: ₹{Number(creditNoteModalInvoice.invoice.grand_total).toLocaleString('en-IN')}</small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ color: 'var(--muted)' }}>Invoice Date:</span> <strong>{new Date(creditNoteModalInvoice.invoice.invoice_date).toLocaleDateString('en-IN')}</strong>
              </div>
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Reason for Return / Credit Note <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Defective panel replaced under warranty or wrong cable length returned"
                value={cnForm.reason}
                onChange={(e) => setCnForm({ ...cnForm, reason: e.target.value })}
              />
            </label>

            {/* Invoiced Items Return Selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1e293b' }}>
                Select Invoiced Items & Serials to Restock
              </span>

              <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: '8px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Product Description</th>
                      <th style={{ width: '90px', textAlign: 'right' }}>Rate (₹)</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>GST</th>
                      <th style={{ minWidth: '220px' }}>Select Return Qty / Serials</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cnForm.items.map((it, itemIdx) => (
                      <tr key={it.invoiceItemId}>
                        <td>
                          <strong>{it.productName}</strong>
                          <small className="cell-sub" style={{ display: 'block' }}>Invoiced Qty: {it.maxQty}</small>
                        </td>
                        <td style={{ textAlign: 'right' }}>₹{it.unitPrice.toLocaleString('en-IN')}</td>
                        <td style={{ textAlign: 'center' }}>{it.gstRate}%</td>
                        <td>
                          {it.requiresSerials ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                                <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>
                                  {it.serialIds.length} of {it.allSerials.length} selected
                                </span>
                                <button
                                  type="button"
                                  className="secondary-button"
                                  style={{ padding: '2px 8px', fontSize: '10.5px', height: '22px' }}
                                  onClick={() => handleSelectAllReturnSerials(itemIdx)}
                                >
                                  {it.serialIds.length === it.allSerials.length ? 'Deselect All' : 'Select All'}
                                </button>
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {it.allSerials.map(s => {
                                  const isChecked = it.serialIds.includes(Number(s.id))
                                  if (s.isReturned) {
                                    return (
                                      <div
                                        key={s.id}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          padding: '5px 9px',
                                          borderRadius: '5px',
                                          border: '1px dashed #cbd5e1',
                                          background: '#f8fafc',
                                          color: '#94a3b8',
                                          fontSize: '11px',
                                          cursor: 'not-allowed',
                                          userSelect: 'none'
                                        }}
                                        title={`Already returned under Credit Note ${s.returnedCreditNoteNo || ''}`}
                                      >
                                        <Lock size={12} color="#94a3b8" />
                                        <code style={{ fontSize: '11px', textDecoration: 'line-through', color: '#94a3b8' }}>
                                          {s.serial_no}
                                        </code>
                                        <span style={{ fontSize: '9.5px', color: '#dc2626', fontWeight: 700 }}>
                                          (Returned)
                                        </span>
                                      </div>
                                    )
                                  }

                                  return (
                                    <div
                                      key={s.id}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '5px 9px',
                                        borderRadius: '5px',
                                        border: isChecked ? '1.5px solid #dc2626' : '1px solid var(--line)',
                                        background: isChecked ? '#fef2f2' : '#ffffff',
                                        cursor: 'pointer',
                                        fontSize: '11.5px',
                                        userSelect: 'none'
                                      }}
                                      onClick={() => toggleReturnSerial(itemIdx, s.id)}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        readOnly
                                        style={{ accentColor: '#dc2626', width: '14px', height: '14px', cursor: 'pointer', pointerEvents: 'none' }}
                                      />
                                      <code style={{ fontSize: '11.5px', fontWeight: 700, color: isChecked ? '#dc2626' : '#334155' }}>
                                        {s.serial_no}
                                      </code>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <input
                                type="number"
                                min="0"
                                max={it.maxQty}
                                style={{ width: '70px', height: '32px', textAlign: 'center' }}
                                value={it.quantity}
                                onChange={(e) => handleReturnQtyChange(itemIdx, e.target.value)}
                              />
                              <span style={{ fontSize: '11px', color: '#64748b' }}>of {it.maxQty} units</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Credit Note Summary Box */}
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '11px', color: '#991b1b', textTransform: 'uppercase', fontWeight: 700 }}>Credited Total (Incl. GST)</span>
                <strong style={{ fontSize: '18px', color: '#dc2626', display: 'block' }}>₹{cnCalculations.grandTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ fontSize: '11px', color: '#7f1d1d', textAlign: 'right' }}>
                <span>Taxable: ₹{cnCalculations.taxable.toLocaleString('en-IN')}</span> · <span>GST: ₹{cnCalculations.tax.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '10px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setCreditNoteModalInvoice(null)} disabled={savingCn}>Cancel</button>
              <button type="submit" className="primary-button" style={{ background: '#dc2626' }} disabled={savingCn || cnCalculations.grandTotal === 0}>
                {savingCn ? 'Issuing…' : 'Issue Credit Note & Restock'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* COLLECT PAYMENT MODAL (USER ACCOUNT LEVEL) */}
      {paymentModalAccount && (
        <Modal
          isOpen={Boolean(paymentModalAccount)}
          onClose={() => !savingPayment && setPaymentModalAccount(null)}
          title={`Collect Payment: ${paymentModalAccount.buyerName}`}
          width="500px"
        >
          <form onSubmit={handleSaveAccountPayment} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {paymentFormError && <div className="alert error table-alert">{paymentFormError}</div>}

            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: '8px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
              <div>
                <span style={{ color: 'var(--muted)' }}>Buyer Account:</span> <strong>{paymentModalAccount.buyerName}</strong>
                <small className="cell-sub" style={{ display: 'block' }}>{paymentModalAccount.buyerRole}</small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ color: 'var(--muted)' }}>Outstanding Due:</span> <strong style={{ color: '#dc2626', display: 'block', fontSize: '14px' }}>₹{paymentModalAccount.totalOutstanding.toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Payment Amount (₹) <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
              </span>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Payment Mode <b style={{ color: '#ef4444', fontSize: '13px' }}>*</b>
                </span>
                <select
                  value={paymentForm.paymentMode}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentMode: e.target.value })}
                >
                  <option value="upi">UPI (GPay, PhonePe, Paytm)</option>
                  <option value="neft">NEFT / RTGS</option>
                  <option value="imps">IMPS</option>
                  <option value="cheque">Cheque</option>
                  <option value="cash">Cash</option>
                </select>
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                <span>Payment Date</span>
                <input
                  type="date"
                  value={paymentForm.paymentDate}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                />
              </label>
            </div>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Transaction Ref / Cheque #</span>
              <input
                type="text"
                placeholder="e.g. UPI-2026-9812938 or Cheque #8912"
                value={paymentForm.transactionRef}
                onChange={(e) => setPaymentForm({ ...paymentForm, transactionRef: e.target.value })}
              />
            </label>

            <label style={{ display: 'grid', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
              <span>Payment Notes</span>
              <input
                type="text"
                placeholder="Remarks / Receipt note"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '11px', borderTop: '1px solid var(--line)' }}>
              <button type="button" className="secondary-button" onClick={() => setPaymentModalAccount(null)}>Cancel</button>
              <button type="submit" className="primary-button" disabled={savingPayment}>
                {savingPayment ? 'Saving…' : 'Record Payment Voucher'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* USER CHRONOLOGICAL STATEMENT MODAL */}
      {statementModalAccount && (
        <Modal
          isOpen={Boolean(statementModalAccount)}
          onClose={() => setStatementModalAccount(null)}
          title={`Ledger Statement: ${statementModalAccount.buyerName}`}
          width="860px"
        >
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '82vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fafbfc', border: '1px solid var(--line)', padding: '12px 16px', borderRadius: '8px' }}>
              <div>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>{statementModalAccount.buyerName}</strong>
                <small className="cell-sub" style={{ display: 'block' }}>{statementModalAccount.buyerRole} · {statementModalAccount.buyerPhone}</small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', color: 'var(--muted)', textTransform: 'uppercase', fontWeight: 700 }}>Current Outstanding Balance</span>
                <strong style={{ fontSize: '16px', color: statementModalAccount.totalOutstanding > 0 ? '#dc2626' : '#15803d', display: 'block' }}>
                  ₹{statementModalAccount.totalOutstanding.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            {loadingStatement ? (
              <div className="table-empty"><span className="spinner" /> Loading statement transactions…</div>
            ) : !statementData || statementData.transactions.length === 0 ? (
              <div className="table-empty">No transaction history found for this account.</div>
            ) : (
              <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: '8px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Reference #</th>
                      <th>Transaction Type</th>
                      <th style={{ textAlign: 'right' }}>Debit (Dr)</th>
                      <th style={{ textAlign: 'right' }}>Credit (Cr)</th>
                      <th style={{ textAlign: 'right' }}>Running Balance</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statementData.transactions.map((tx, idx) => (
                      <tr key={idx}>
                        <td><small className="cell-sub">{new Date(tx.date).toLocaleDateString('en-IN')}</small></td>
                        <td>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <code style={{ fontSize: '11.5px', fontWeight: 700 }}>{tx.refNo}</code>
                            {tx.refNo?.startsWith('RCP') && (
                              <button
                                type="button"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--blue)', padding: '2px' }}
                                title="View & Print Payment Receipt Voucher"
                                onClick={() => handleOpenPrintReceipt(tx.refNo)}
                              >
                                <Receipt size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`role-badge ${tx.type.includes('Debit') || tx.type.includes('Invoice') ? 'rank-4' : 'rank-3'}`}>
                            {tx.type}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {tx.debit > 0 ? <strong style={{ color: '#dc2626' }}>₹{tx.debit.toLocaleString('en-IN')}</strong> : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {tx.credit > 0 ? <strong style={{ color: '#15803d' }}>₹{tx.credit.toLocaleString('en-IN')}</strong> : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <strong>₹{tx.runningBalance.toLocaleString('en-IN')}</strong>
                        </td>
                        <td><small className="cell-sub">{tx.notes}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button type="button" className="secondary-button" onClick={() => setStatementModalAccount(null)}>
                Close Statement
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* SERIAL PICKER SUB-MODAL */}
      {serialPickerItemIndex !== null && (
        <Modal
          isOpen={serialPickerItemIndex !== null}
          onClose={() => setSerialPickerItemIndex(null)}
          title={editingInvoiceId ? "Select / Update Serials for Line Item" : "Select In-Stock Serials to Transfer"}
          width="680px"
        >
          {(() => {
            const currentItem = invoiceForm.items[serialPickerItemIndex]
            const currentProd = meta.products.find(p => String(p.id) === String(currentItem?.productId))
            const inStockSerials = currentProd?.availableSerials || []
            const attachedSerials = currentItem?.attachedSerials || []

            // Build map of all serials available for this row:
            // 1. Attached serials from current invoice
            // 2. In-stock serials from seller warehouse
            const allSerialsMap = new Map()
            attachedSerials.forEach(s => {
              allSerialsMap.set(Number(s.id), {
                ...s,
                id: Number(s.id),
                isAttached: true,
                statusLabel: 'Currently on this Bill'
              })
            })
            inStockSerials.forEach(s => {
              const idNum = Number(s.id)
              if (!allSerialsMap.has(idNum)) {
                allSerialsMap.set(idNum, {
                  ...s,
                  id: idNum,
                  isAttached: false,
                  statusLabel: 'Available in Stock'
                })
              }
            })
            const selectableSerials = Array.from(allSerialsMap.values())
            const selectedSet = new Set((currentItem?.serialIds || []).map(Number))

            const toggleSerial = (id) => {
              const idNum = Number(id)
              const next = new Set(selectedSet)
              if (next.has(idNum)) next.delete(idNum)
              else next.add(idNum)
              handleItemChange(serialPickerItemIndex, 'serialIds', Array.from(next))
            }

            const selectAll = () => {
              handleItemChange(serialPickerItemIndex, 'serialIds', selectableSerials.map(s => s.id))
            }

            const clearAll = () => {
              handleItemChange(serialPickerItemIndex, 'serialIds', [])
            }

            return (
              <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fafbfc', border: '1px solid var(--line)', padding: '10px 14px', borderRadius: '8px' }}>
                  <div>
                    <strong style={{ fontSize: '12.5px', color: '#1e293b' }}>{currentProd?.name}</strong>
                    <small className="cell-sub" style={{ display: 'block' }}>
                      {selectableSerials.length} serials selectable ({attachedSerials.length} currently invoiced, {inStockSerials.length} in warehouse stock)
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" className="secondary-button" style={{ padding: '4px 10px', fontSize: '11.5px' }} onClick={selectAll}>Select All</button>
                    <button type="button" className="secondary-button" style={{ padding: '4px 10px', fontSize: '11.5px' }} onClick={clearAll}>Clear</button>
                  </div>
                </div>

                {editingInvoiceId && (
                  <div style={{ padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', fontSize: '11px', color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <RotateCcw size={14} color="#16a34a" />
                    <span><b>Stock Restoration:</b> Deselecting serials or reducing quantity will immediately return those serials back to your available stock upon saving.</span>
                  </div>
                )}

                {selectableSerials.length === 0 ? (
                  <div className="table-empty">
                    No available serials in your stock for this product! Please inward serials first.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '8px', maxHeight: '300px', overflowY: 'auto', padding: '4px' }}>
                    {selectableSerials.map(s => {
                      const isSelected = selectedSet.has(s.id)
                      return (
                        <div
                          key={s.id}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: isSelected ? '1.5px solid #0e62ab' : '1px solid var(--line)',
                            background: isSelected ? '#f0f9ff' : '#ffffff',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                            fontSize: '12px',
                            transition: 'all 0.15s ease'
                          }}
                          onClick={() => toggleSerial(s.id)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              style={{ accentColor: 'var(--blue)', width: '16px', height: '16px', cursor: 'pointer' }}
                            />
                            <code style={{ fontSize: '11.5px', fontWeight: 700, color: isSelected ? '#0e62ab' : '#334155' }}>
                              {s.serial_no}
                            </code>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingLeft: '24px' }}>
                            <span style={{
                              fontSize: '9.5px',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              fontWeight: 600,
                              background: s.isAttached ? '#eff6ff' : '#f1f5f9',
                              color: s.isAttached ? '#1d4ed8' : '#475569',
                              border: s.isAttached ? '1px solid #bfdbfe' : '1px solid #e2e8f0'
                            }}>
                              {s.statusLabel}
                            </span>
                            {s.pallet_no && <span style={{ fontSize: '9px', color: '#94a3b8' }}>Pallet: {s.pallet_no}</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: '11px' }}>
                  <strong style={{ fontSize: '12.5px', color: '#15803d' }}>
                    ✓ {selectedSet.size} Serials Picked (Quantity: {selectedSet.size})
                  </strong>
                  <button type="button" className="primary-button" onClick={() => setSerialPickerItemIndex(null)}>
                    Done Selecting
                  </button>
                </div>
              </div>
            )
          })()}
        </Modal>
      )}

      {/* PRINTABLE GST TAX INVOICE MODAL */}
      {printInvoiceData && (
        <Modal
          isOpen={Boolean(printInvoiceData)}
          onClose={() => setPrintInvoiceData(null)}
          title={`Tax Invoice: ${printInvoiceData.invoice.invoice_no}`}
          width="840px"
        >
          <div style={{ padding: '20px', maxHeight: '84vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
              {(printInvoiceData.invoice.attachment_url || printInvoiceData.invoice.attachmentUrl) && (
                <a
                  href={printInvoiceData.invoice.attachment_url || printInvoiceData.invoice.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-button"
                  title="Open attached document"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    fontSize: '12px',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    color: '#1d4ed8',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    fontWeight: 700
                  }}
                >
                  <Paperclip size={14} />
                  <span>View Attachment</span>
                </a>
              )}
              <button
                type="button"
                className="secondary-button"
                disabled={downloadingPdf || openingPdf}
                onClick={handleDownloadInvoicePdf}
                title="Download Tax Invoice PDF file"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  fontSize: '12px',
                  borderRadius: '6px',
                  cursor: downloadingPdf ? 'wait' : 'pointer'
                }}
              >
                {downloadingPdf ? (
                  <>
                    <Loader2 size={14} className="spinner" />
                    <span>Downloading PDF...</span>
                  </>
                ) : (
                  <>
                    <Download size={14} />
                    <span>Download PDF</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={openingPdf || downloadingPdf}
                onClick={handleOpenInvoicePdfInNewTab}
                title="Open Invoice PDF in new tab to print or save"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontWeight: 700,
                  fontSize: '12px',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  cursor: openingPdf ? 'wait' : 'pointer',
                  boxShadow: '0 2px 4px rgba(14, 98, 171, 0.2)'
                }}
              >
                {openingPdf ? (
                  <>
                    <Loader2 size={15} className="spinner" />
                    <span>Opening PDF...</span>
                  </>
                ) : (
                  <>
                    <Printer size={15} />
                    <span>Print</span>
                  </>
                )}
              </button>
            </div>

            {/* Printable Tax Invoice Container */}
            <div
              className="printable-tax-invoice"
              style={{
                boxSizing: 'border-box',
                width: '100%',
                maxWidth: '794px',
                minHeight: '1120px',
                margin: '0 auto',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '24px 28px',
                background: '#ffffff',
                color: '#000000',
                fontFamily: 'Arial, sans-serif'
              }}
            >
              {/* Top Block: Header, Parties & Table */}
              <div>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0e62ab', paddingBottom: '14px', marginBottom: '14px' }}>
                  <div>
                    <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 800, color: '#0e62ab' }}>
                      {printInvoiceData.companyProfile?.company_name || 'DUAK ENERGY PRIVATE LIMITED'}
                    </h2>
                    <p style={{ margin: '0', fontSize: '11.5px', color: '#334155' }}>
                      {printInvoiceData.companyProfile?.company_address || 'A-5 Udyog Vihar, Road No 17, VKI Area , Sikar Road, Jaipur-302013'}
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#475569' }}>
                      GSTIN: <b>{printInvoiceData.companyProfile?.company_gstin || '08AAJCD3535F1ZQ'}</b>
                      {' · State Code: '}
                      <b>{printInvoiceData.companyProfile?.state_code || printInvoiceData.companyProfile?.stateCode || '08'}</b> (Rajasthan)
                      {printInvoiceData.companyProfile?.udyam && <> · UDYAM: <b>{printInvoiceData.companyProfile.udyam}</b></>}
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#475569' }}>
                      Email: {printInvoiceData.companyProfile?.company_email || 'billing@duakenergy.com'} · Tel: {printInvoiceData.companyProfile?.company_phone || '+91 9314451122'}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: '#0e62ab' }}>TAX INVOICE</h3>
                    <p style={{ margin: '0', fontSize: '12px' }}>Invoice No: <b style={{ fontFamily: 'monospace', fontSize: '13px' }}>{printInvoiceData.invoice.invoice_no}</b></p>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px' }}>Date: <b>{new Date(printInvoiceData.invoice.invoice_date).toLocaleDateString('en-IN')}</b></p>
                    <span style={{ display: 'inline-block', marginTop: '4px', padding: '2px 8px', background: '#f0fdf4', border: '1px solid #86efac', color: '#15803d', fontWeight: 800, fontSize: '10.5px', borderRadius: '3px' }}>
                      {printInvoiceData.invoice.payment_status.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Bill To & Ship To Details */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', paddingBottom: '12px', marginBottom: '16px', fontSize: '11.5px' }}>
                  <div style={{ borderRight: '1px solid #bae6fd', paddingRight: '10px' }}>
                    <small style={{ fontWeight: 800, textTransform: 'uppercase', color: '#0e62ab' }}>Billed To:</small>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', fontWeight: 800 }}>{printInvoiceData.invoice.buyerDisplayName}</p>
                    {printInvoiceData.invoice.buyerFirmName && (
                      <p style={{ margin: '1px 0 0', fontWeight: 700, color: '#0e62ab' }}>
                        Firm: {printInvoiceData.invoice.buyerFirmName}
                      </p>
                    )}
                    <p style={{ margin: '3px 0 0', color: '#475569' }}>
                      Address: {printInvoiceData.invoice.buyerDisplayAddress || 'N/A'}
                    </p>
                    {printInvoiceData.invoice.buyerDisplayGstin && (
                      <p style={{ margin: '2px 0 0', color: '#475569' }}>
                        GSTIN: <b>{printInvoiceData.invoice.buyerDisplayGstin}</b>
                      </p>
                    )}
                    <p style={{ margin: '2px 0 0', color: '#475569' }}>
                      Contact: {printInvoiceData.invoice.buyerDisplayPhone || 'N/A'}
                    </p>
                    <p style={{ margin: '2px 0 0', color: '#475569' }}>
                      Customer Type: {printInvoiceData.invoice.buyerDisplayType || (printInvoiceData.invoice.buyer_type === 'client' ? 'End-User Client' : `Downline ${printInvoiceData.invoice.buyer_role || 'Partner'}`)}
                    </p>
                  </div>
                  <div>
                    <small style={{ fontWeight: 800, textTransform: 'uppercase', color: '#0e62ab' }}>Sold & Dispatched By:</small>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', fontWeight: 800 }}>
                      {printInvoiceData.invoice.sellerDisplayName || printInvoiceData.invoice.seller_name || 'Duak'}
                    </p>
                    {(printInvoiceData.invoice.sellerFirmName || printInvoiceData.companyProfile?.company_name) && (
                      <p style={{ margin: '1px 0 0', fontWeight: 700, color: '#0e62ab' }}>
                        Firm: {printInvoiceData.invoice.sellerFirmName || printInvoiceData.companyProfile?.company_name}
                      </p>
                    )}
                    <p style={{ margin: '3px 0 0', color: '#475569' }}>
                      Address: {printInvoiceData.invoice.sellerDisplayAddress || printInvoiceData.companyProfile?.company_address || 'A-5 Udyog Vihar, Road No 17, VKI Area , Sikar Road, Jaipur-302013'}
                    </p>
                    {(printInvoiceData.invoice.sellerDisplayGstin || printInvoiceData.companyProfile?.company_gstin) && (
                      <p style={{ margin: '2px 0 0', color: '#475569' }}>
                        GSTIN: <b>{printInvoiceData.invoice.sellerDisplayGstin || printInvoiceData.companyProfile?.company_gstin}</b>
                      </p>
                    )}
                    <p style={{ margin: '2px 0 0', color: '#475569' }}>
                      Contact: {printInvoiceData.invoice.sellerDisplayPhone || printInvoiceData.invoice.seller_phone || printInvoiceData.companyProfile?.company_phone || 'N/A'}
                    </p>
                    <p style={{ margin: '2px 0 0', color: '#475569' }}>
                      Role: {printInvoiceData.invoice.sellerDisplayRole || printInvoiceData.invoice.seller_role || 'Admin'}
                    </p>
                  </div>
                </div>

                {/* Items Table with Integrated Bank Details & Totals Footer */}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', border: '1.5px solid #0e62ab' }}>
                  <thead>
                    <tr style={{ background: '#f0f7fc' }}>
                      <th style={{ padding: '7px 8px', textAlign: 'left', width: '32px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderLeft: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>#</th>
                      <th style={{ padding: '7px 8px', textAlign: 'left', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>Product / Equipment Description</th>
                      <th style={{ padding: '7px 8px', textAlign: 'center', width: '70px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>HSN</th>
                      <th style={{ padding: '7px 8px', textAlign: 'center', width: '60px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>Qty</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right', width: '80px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>Rate (₹)</th>
                      <th style={{ padding: '7px 8px', textAlign: 'center', width: '50px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', color: '#0e62ab' }}>GST</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right', width: '90px', borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1.5px solid #0e62ab', color: '#0e62ab' }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printInvoiceData.items.map((it, idx) => (
                      <tr key={it.id} style={{ minHeight: '32px' }}>
                        <td style={{ padding: '7px 8px', borderLeft: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}>{idx + 1}</td>
                        <td style={{ padding: '7px 8px', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}>
                          <b>{it.product_name}</b>
                          {it.serials && it.serials.length > 0 && (
                            <div style={{ marginTop: '3px', fontSize: '9.5px', color: '#0e62ab', display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                              <span style={{ color: '#475569', fontWeight: 700 }}>Serials:</span>
                              {it.serials.map(s => (
                                <span key={s.id} style={{ background: '#f0f9ff', border: '1px solid #bae6fd', padding: '0 4px', borderRadius: '2px', fontFamily: 'monospace' }}>
                                  {s.serial_no}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'center', fontFamily: 'monospace', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}>{it.hsn_code || '8541'}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'center', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}><b>{it.quantity}</b> {it.unit_label}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}>₹{it.unitPrice.toLocaleString('en-IN')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center', borderRight: '1px solid #0e62ab', verticalAlign: 'top' }}>{it.gstRate}%</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', borderRight: '1.5px solid #0e62ab', verticalAlign: 'top' }}><b>₹{it.totalAmount.toLocaleString('en-IN')}</b></td>
                      </tr>
                    ))}
                    {/* Reserved filler rows expanded to provide larger item description area and utilize full A4 page */}
                    {Array.from({ length: Math.max(0, 14 - printInvoiceData.items.length) }).map((_, i) => (
                      <tr key={`filler-${i}`} style={{ height: '36px' }}>
                        <td style={{ borderLeft: '1.5px solid #0e62ab', borderRight: '1px solid #0e62ab', padding: '0 8px', color: 'transparent' }}>.</td>
                        <td style={{ borderRight: '1px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1.5px solid #0e62ab', padding: '0 8px' }}>&nbsp;</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    {/* Integrated Table Footer: Horizontal border separating items from footer */}
                    <tr>
                      {/* Left: Bank & Payment Details spanning 4 columns (#, Product, HSN, Qty) */}
                      <td colSpan={4} style={{ borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderLeft: '1.5px solid #0e62ab', borderRight: '1.5px solid #0e62ab', padding: '12px', verticalAlign: 'top', background: '#fafbfc' }}>
                        <b style={{ color: '#0e62ab', fontSize: '11px' }}>Bank & Payment Details:</b>
                        <p style={{ margin: '4px 0 0', fontSize: '10.5px', color: '#334155' }}>
                          Bank: <b>{printInvoiceData.companyProfile?.bank_name || 'HDFC Bank Ltd'}</b> · A/c: <b>{printInvoiceData.companyProfile?.account_no || printInvoiceData.companyProfile?.account_number || '50200089123849'}</b>
                        </p>
                        <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#334155' }}>
                          IFSC: <b>{printInvoiceData.companyProfile?.ifsc_code || 'HDFC0001234'}</b> · Branch: {printInvoiceData.companyProfile?.branch_name || printInvoiceData.companyProfile?.branch || 'Jaipur Central'}
                        </p>
                        {Boolean((printInvoiceData.companyProfile?.upi_id || printInvoiceData.companyProfile?.upiId)?.trim()) && (
                          <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#334155' }}>
                            UPI ID: <b>{(printInvoiceData.companyProfile?.upi_id || printInvoiceData.companyProfile?.upiId).trim()}</b>
                          </p>
                        )}
                        <p style={{ margin: '8px 0 0', fontSize: '10px', color: '#64748b', fontStyle: 'italic' }}>
                          {printInvoiceData.invoice.terms_and_conditions || printInvoiceData.companyProfile?.terms_and_conditions || '1. Goods once sold will be serviced under standard manufacturer warranty. 2. Payment due on receipt.'}
                        </p>
                      </td>

                      {/* Right: Totals Breakdown spanning 3 columns (Rate, GST, Amount) */}
                      <td colSpan={3} style={{ borderTop: '1.5px solid #0e62ab', borderBottom: '1.5px solid #0e62ab', borderRight: '1.5px solid #0e62ab', padding: '10px 14px', verticalAlign: 'top', background: '#ffffff' }}>
                        <div style={{ fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#475569' }}>Taxable Value:</span>
                            <span style={{ fontWeight: 600 }}>₹{printInvoiceData.invoice.taxableAmount.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#475569' }}>CGST:</span>
                            <span style={{ fontWeight: 600 }}>₹{printInvoiceData.invoice.cgstAmount.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#475569' }}>SGST:</span>
                            <span style={{ fontWeight: 600 }}>₹{printInvoiceData.invoice.sgstAmount.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1.5px solid #0e62ab', paddingTop: '5px', marginTop: '3px', fontSize: '13px', fontWeight: 800 }}>
                            <span style={{ color: '#0e62ab' }}>Total Amount (INR):</span>
                            <span style={{ color: '#0e62ab' }}>₹{printInvoiceData.invoice.grandTotal.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#15803d' }}>
                            <span>Amount Paid:</span>
                            <span style={{ fontWeight: 700 }}>₹{printInvoiceData.invoice.paidAmount.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#dc2626', fontWeight: 700 }}>
                            <span>Balance Due:</span>
                            <span>₹{printInvoiceData.invoice.balanceAmount.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Bottom Block: Signatures & Computer-Generated Notice */}
              <div style={{ marginTop: 'auto', paddingTop: '35px' }}>
                {/* Signatures */}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                  <div>
                    <p style={{ margin: 0, color: '#64748b' }}>Customer Signature / Seal</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ margin: 0, fontWeight: 700 }}>For {(printInvoiceData.companyProfile?.company_name || 'DUAK ENERGY PRIVATE LIMITED').toUpperCase()}</p>
                    <p style={{ margin: '3px 0 0', color: '#64748b' }}>Authorized Signatory</p>
                  </div>
                </div>

                {/* Computer Generated Notice - At the very bottom */}
                <div style={{ marginTop: '14px', textAlign: 'center', fontSize: '10px', color: '#94a3b8', fontStyle: 'italic', letterSpacing: '0.2px' }}>
                  * This is a computer-generated invoice and does not require a physical signature.
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* CUSTOM THEME ALERT MODAL */}
      {customAlert && (
        <Modal
          isOpen={Boolean(customAlert)}
          onClose={() => setCustomAlert(null)}
          title={customAlert.title || 'Notification'}
          width="440px"
        >
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: customAlert.type === 'error' ? '#fef2f2' : customAlert.type === 'success' ? '#f0fdf4' : '#eff6ff',
                color: customAlert.type === 'error' ? '#dc2626' : customAlert.type === 'success' ? '#16a34a' : 'var(--blue)',
                display: 'grid',
                placeItems: 'center',
                boxShadow: customAlert.type === 'error' ? '0 0 0 8px #fee2e2' : '0 0 0 8px #e0f2fe'
              }}
            >
              {customAlert.type === 'error' ? (
                <AlertCircle size={28} />
              ) : customAlert.type === 'success' ? (
                <CheckCircle2 size={28} />
              ) : (
                <FileText size={28} />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>
                {customAlert.title}
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                {customAlert.message}
              </p>
            </div>

            <div style={{ width: '100%', marginTop: '8px' }}>
              <button
                type="button"
                className="primary-button"
                style={{ width: '100%', height: '38px', fontSize: '13px' }}
                onClick={() => setCustomAlert(null)}
              >
                Acknowledge & Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* THEME-BASED SENSITIVE ACTION CONFIRMATION MODAL */}
      {confirmModal && (
        <Modal
          isOpen={Boolean(confirmModal)}
          onClose={() => setConfirmModal(null)}
          title={confirmModal.title}
          width="460px"
        >
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'center', alignItems: 'center' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: confirmModal.confirmStyle?.background === '#dc2626' ? '#fef2f2' : '#eff6ff',
                color: confirmModal.confirmStyle?.background === '#dc2626' ? '#dc2626' : 'var(--blue)',
                display: 'grid',
                placeItems: 'center',
                boxShadow: confirmModal.confirmStyle?.background === '#dc2626' ? '0 0 0 8px #fee2e2' : '0 0 0 8px #e0f2fe'
              }}
            >
              <AlertCircle size={28} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>
                {confirmModal.title}
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                {confirmModal.message}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', width: '100%', marginTop: '8px' }}>
              <button
                type="button"
                className="secondary-button"
                style={{ width: '100%', height: '38px', fontSize: '13px' }}
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                style={{ width: '100%', height: '38px', fontSize: '13px', ...confirmModal.confirmStyle }}
                onClick={() => {
                  const onConfirm = confirmModal.onConfirm
                  setConfirmModal(null)
                  if (onConfirm) onConfirm()
                }}
              >
                {confirmModal.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* PRINTABLE OFFICIAL PAYMENT RECEIPT MODAL */}
      {printReceiptData && (
        <Modal
          isOpen={Boolean(printReceiptData)}
          onClose={() => setPrintReceiptData(null)}
          title={`Payment Receipt: ${printReceiptData.receiptNo}`}
          width="740px"
        >
          <div style={{ padding: '20px', maxHeight: '84vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '14px' }}>
              <button
                type="button"
                className="primary-button"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print / Save PDF Receipt
              </button>
            </div>

            {/* Printable Receipt Voucher Container */}
            <div className="printable-tax-invoice" style={{ border: '2px solid #1e293b', padding: '24px', background: '#ffffff', color: '#000000', fontFamily: 'Arial, sans-serif' }}>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #1e293b', paddingBottom: '14px', marginBottom: '14px' }}>
                <div>
                  <h2 style={{ margin: '0 0 4px', fontSize: '19px', fontWeight: 800, color: '#0e62ab' }}>
                    {printReceiptData.companyProfile?.company_name || 'DUAK ENERGY PRIVATE LIMITED'}
                  </h2>
                  <p style={{ margin: '0', fontSize: '11px', color: '#334155' }}>
                    {printReceiptData.companyProfile?.company_address || 'A-5 Udyog Vihar, Road No 17, VKI Area , Sikar Road, Jaipur-302013'}
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#475569' }}>
                    GSTIN: <b>{printReceiptData.companyProfile?.company_gstin || '08AAJCD3535F1ZQ'}</b> · State Code: <b>{printReceiptData.companyProfile?.state_code || '08'}</b> (Rajasthan)
                    {printReceiptData.companyProfile?.udyam && <> · UDYAM: <b>{printReceiptData.companyProfile.udyam}</b></>}
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#475569' }}>
                    Email: {printReceiptData.companyProfile?.company_email || 'billing@duakenergy.com'} · Tel: {printReceiptData.companyProfile?.company_phone || '+91 9314451122'}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#15803d' }}>
                    PAYMENT RECEIPT
                  </h3>
                  <p style={{ margin: '0', fontSize: '12px' }}>Receipt No: <b style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0f172a' }}>{printReceiptData.receiptNo}</b></p>
                  <p style={{ margin: '2px 0 0', fontSize: '11px' }}>Date: <b>{new Date(printReceiptData.receiptDate).toLocaleDateString('en-IN')}</b></p>
                  <span style={{ display: 'inline-block', marginTop: '4px', padding: '2px 8px', background: '#f0fdf4', border: '1px solid #86efac', color: '#15803d', fontWeight: 800, fontSize: '10.5px', borderRadius: '3px' }}>
                    PAYMENT RECEIVED
                  </span>
                </div>
              </div>

              {/* Receipt Body Details */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '14px', marginBottom: '14px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Received With Thanks From:</span>
                  <strong style={{ fontSize: '13px', color: '#0f172a' }}>{printReceiptData.buyerName} ({printReceiptData.buyerRole})</strong>
                </div>
                {printReceiptData.buyerPhone && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Contact Phone:</span>
                    <span>{printReceiptData.buyerPhone}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #cbd5e1', paddingTop: '6px' }}>
                  <span style={{ color: '#64748b' }}>Payment Mode:</span>
                  <strong style={{ textTransform: 'uppercase' }}>{printReceiptData.paymentMode} {printReceiptData.transactionRef ? `(${printReceiptData.transactionRef})` : ''}</strong>
                </div>
                {printReceiptData.notes && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Remarks / Notes:</span>
                    <span style={{ fontStyle: 'italic' }}>{printReceiptData.notes}</span>
                  </div>
                )}
              </div>

              {/* Amount Box */}
              <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '6px', padding: '12px 16px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontSize: '10.5px', color: '#166534', textTransform: 'uppercase', fontWeight: 800 }}>Amount Received in Words:</span>
                  <strong style={{ display: 'block', fontSize: '12px', color: '#15803d', marginTop: '2px' }}>
                    {numberToWords(printReceiptData.amount)}
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '10.5px', color: '#166534', textTransform: 'uppercase', fontWeight: 800 }}>Amount Received</span>
                  <strong style={{ display: 'block', fontSize: '18px', color: '#15803d' }}>
                    ₹{Number(printReceiptData.amount).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              {/* Invoices Allocated Breakdown */}
              {printReceiptData.appliedInvoices && printReceiptData.appliedInvoices.length > 0 && (
                <div style={{ marginBottom: '14px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Invoice Allocation Schedule
                  </span>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Invoice No</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Applied Amount (₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Remaining Balance (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printReceiptData.appliedInvoices.map((inv, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontWeight: 700 }}>{inv.invoiceNo}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', color: '#15803d', fontWeight: 700 }}>₹{Number(inv.amount).toLocaleString('en-IN')}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right' }}>₹{Number(inv.currentBalance ?? inv.remainingInvoiceBalance ?? 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Remaining Outstanding Balance */}
              {printReceiptData.remainingOutstanding !== undefined && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '8px', fontSize: '11.5px', marginBottom: '20px' }}>
                  <span style={{ color: '#64748b' }}>Account Net Outstanding Balance Remaining:</span>
                  <strong style={{ color: printReceiptData.remainingOutstanding > 0 ? '#dc2626' : '#15803d' }}>
                    ₹{Number(printReceiptData.remainingOutstanding).toLocaleString('en-IN')}
                  </strong>
                </div>
              )}

              {/* Signatures */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #cbd5e1', fontSize: '10.5px' }}>
                <div>
                  <p style={{ margin: 0, color: '#64748b' }}>Received By: {printReceiptData.sellerName || 'System Admin'} ({printReceiptData.sellerRole || 'Admin'})</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, fontWeight: 700 }}>For {(printReceiptData.companyProfile?.company_name || 'DUAK ENERGY PRIVATE LIMITED').toUpperCase()}</p>
                  <br /><br />
                  <p style={{ margin: 0, color: '#64748b' }}>Authorized Cashier / Signatory</p>
                </div>
              </div>

              {/* Computer Generated Notice */}
              <div style={{ marginTop: '16px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0', textAlign: 'center', fontSize: '10px', color: '#94a3b8', fontStyle: 'italic', letterSpacing: '0.2px' }}>
                * This is a computer-generated receipt voucher and does not require a physical signature.
              </div>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
