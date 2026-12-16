import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Eye, EyeOff, FileSpreadsheet, FileText, Loader2, LockKeyhole, Mail, MapPin, Network, Pencil, Phone, Plus, RotateCcw, Search, ShieldCheck, SlidersHorizontal, Trash2, Undo2, UserRoundCheck, Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, resolveMediaUrl } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import DetailedUserForm from '../components/DetailedUserForm'
import Modal from '../components/Modal'
import HierarchyTreeModal from '../components/HierarchyTreeModal'
import ParentSelect from '../components/ParentSelect'
import HierarchyUserSelect from '../components/HierarchyUserSelect'
import TableColumnCustomizerModal from '../components/TableColumnCustomizerModal'
import UserDocumentActions from '../components/UserDocumentActions'
import { getUserTableColumns, getDefaultVisibleColumns } from '../utils/userTableColumns'
import { exportUsersToExcel } from '../utils/userExportHelper'

const verificationBadgeConfig = {
  verified: {
    label: 'Verified',
    bg: '#ecfdf5',
    text: '#065f46',
    border: '#a7f3d0',
    dot: '#10b981'
  },
  pending: {
    label: 'Pending',
    bg: '#fffbeb',
    text: '#92400e',
    border: '#fde68a',
    dot: '#f59e0b'
  },
  revision_required: {
    label: 'Revision Required',
    bg: '#eff6ff',
    text: '#1e40af',
    border: '#bfdbfe',
    dot: '#2563eb'
  },
  revised_required: {
    label: 'Revision Required',
    bg: '#eff6ff',
    text: '#1e40af',
    border: '#bfdbfe',
    dot: '#2563eb'
  },
  rejected: {
    label: 'Rejected',
    bg: '#fef2f2',
    text: '#991b1b',
    border: '#fecaca',
    dot: '#ef4444'
  }
};

const groupLabels = {
  employee: 'Employees',
  stockist: 'Circles',
  dealer: 'Divisions',
  rm: 'Sub Divisions',
  supervisor: 'Feeders',
  installer: 'Installers',
  'loan-person': 'Loan Persons',
  client: 'Clients'
}

const employeeColumns = [
  ['officialEmail', 'Official email', 'personal'], ['dob', 'DOB', 'personal'], ['gender', 'Gender', 'personal', 'gender'], ['fatherName', "Father's name", 'personal'],
  ['motherName', "Mother's name", 'personal'], ['maritalStatus', 'Marital', 'personal', 'marital_status'], ['marriageDate', 'Marriage date', 'personal'],
  ['bloodGroup', 'Blood group', 'personal', 'blood_group'], ['address', 'Address', 'personal'], ['aadhar', 'Aadhar', 'personal'], ['pan', 'PAN', 'personal'],
  ['employeeRole', 'Employee role', 'employment', 'employee_role'], ['department', 'Department', 'employment', 'department'], ['designation', 'Designation', 'employment', 'designation'],
  ['joiningDate', 'Joining date', 'employment'], ['resignationDate', 'Resignation date', 'employment'], ['salaryCtc', 'Salary / CTC', 'employment'],
  ['emergencyContactPerson', 'Emergency contact', 'employment'], ['emergencyContactNumber', 'Emergency no.', 'employment'], ['pfEsiNumber', 'PF / ESI', 'employment'],
  ['ifscCode', 'IFSC', 'employment'], ['bankAccount', 'Bank account', 'employment'],
]

const formatDate = (value) => {
  if (value === null || value === undefined || value === '') return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value)
}

const show = (value) => formatDate(value)
const snake = (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const detailValue = (details, key) => details?.[key] ?? details?.[snake(key)]

const wideGroups = ['employee', 'stockist', 'dealer', 'rm', 'supervisor', 'installer', 'loan-person', 'client']
const advancedFilterGroups = ['stockist', 'dealer', 'rm', 'supervisor', 'installer', 'loan-person', 'client']
const emptyAdvancedFilters = {
  role: '',
  stateId: '',
  districtId: '',
  cityId: '',
  parentId: '',
  status: '',
  verified: '',
  createdFrom: '',
  createdTo: '',
  ownRms: false,
  includeDeleted: false,
  search: '',
}

function UserAvatar({ user, size = 'default', className = '', style = {} }) {
  const [imgError, setImgError] = useState(false);
  const rawUrl = user?.profilePhoto || (user?.hasPhoto && user?.id ? `/api/users/${user.id}/photo` : null);
  const photoUrl = resolveMediaUrl(rawUrl);
  const initial = user?.name?.[0] || '?';
  const isLarge = size === 'large';
  const isSmall = size === 'small';
  const dimension = isLarge ? 46 : isSmall ? 28 : 30;

  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  return (
    <span className={`avatar-status-wrapper ${className}`} style={style}>
      {photoUrl && !imgError ? (
        <img
          src={photoUrl}
          alt={user?.name || 'User photo'}
          className={isLarge ? 'employee-profile-avatar-img' : 'avatar-img'}
          style={!isLarge ? { width: `${dimension}px`, height: `${dimension}px` } : undefined}
          onError={() => setImgError(true)}
        />
      ) : (
        <span
          className={isLarge ? 'employee-profile-avatar' : 'avatar'}
          style={!isLarge ? { width: `${dimension}px`, height: `${dimension}px`, fontSize: '12px' } : undefined}
        >
          {initial}
        </span>
      )}
      <span
        className={`avatar-status-dot ${user?.status === 'active' ? 'active' : 'inactive'}`}
        title={`User Status: ${user?.status === 'active' ? 'Active' : 'Inactive'}`}
        style={isLarge ? { width: '13px', height: '13px', bottom: '1px', right: '1px', borderWidth: '2.5px' } : (isSmall ? { width: '8px', height: '8px' } : { width: '9px', height: '9px' })}
      />
    </span>
  );
}

export default function UsersPage({ defaultGroup = '' }) {
  useEffect(() => {
    document.title = "User Management | Duak Energy Pvt Ltd";
  }, []);

  const { can } = useAuth()
  const [params] = useSearchParams()
  const urlSearch = params.get('search') || ''
  const group = params.get('group') || defaultGroup || ''

  const getStoredFilters = (g) => {
    try {
      const raw = sessionStorage.getItem(`user_mgmt_filters_${g || 'all'}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  };

  const saveStoredFilters = (g, state) => {
    try {
      sessionStorage.setItem(`user_mgmt_filters_${g || 'all'}`, JSON.stringify(state));
    } catch {
      // ignore
    }
  };

  const clearStoredFilters = (g) => {
    try {
      sessionStorage.removeItem(`user_mgmt_filters_${g || 'all'}`);
    } catch {
      // ignore
    }
  };

  const initialSaved = useMemo(() => getStoredFilters(group), [group]);
  const urlStateId = params.get('stateId') || '';
  const urlDistrictId = params.get('districtId') || '';
  const urlParentId = params.get('parentId') || '';
  const urlRole = params.get('role') || '';
  const urlStatus = params.get('status') || '';
  const urlVerified = params.get('verified') || '';
  const hasUrlParams = Boolean(urlSearch || urlStateId || urlDistrictId || urlParentId || urlRole || urlStatus || urlVerified);

  const [data, setData] = useState({ items: [], total: 0, page: hasUrlParams ? 1 : (initialSaved?.page || 1), pageSize: 20 })
  const [pageSize, setPageSize] = useState(initialSaved?.pageSize || '20')
  const [roles, setRoles] = useState([])
  const [parents, setParents] = useState([])
  const [options, setOptions] = useState({})
  const [states, setStates] = useState([])
  const [districts, setDistricts] = useState([])
  const [allDistricts, setAllDistricts] = useState([])
  const [discoms, setDiscoms] = useState([])
  const [profileCityNames, setProfileCityNames] = useState('')

  const initialUrlAdvancedFilters = useMemo(() => ({
    ...emptyAdvancedFilters,
    search: urlSearch,
    stateId: urlStateId,
    districtId: urlDistrictId,
    role: urlRole,
    status: urlStatus,
    verified: urlVerified,
  }), [urlSearch, urlStateId, urlDistrictId, urlRole, urlStatus, urlVerified]);

  const [rmFilters, setRmFilters] = useState(
    hasUrlParams 
      ? initialUrlAdvancedFilters
      : (initialSaved?.rmFilters || emptyAdvancedFilters)
  )
  const [appliedRmFilters, setAppliedRmFilters] = useState(
    hasUrlParams
      ? initialUrlAdvancedFilters
      : (initialSaved?.appliedRmFilters || initialSaved?.rmFilters || emptyAdvancedFilters)
  )
  const [filterDistricts, setFilterDistricts] = useState([])
  const [filterCities, setFilterCities] = useState([])

  const [search, setSearch] = useState(urlSearch || initialSaved?.search || '')
  const [role, setRole] = useState(urlRole || initialSaved?.role || '')
  const [status, setStatus] = useState(urlStatus || initialSaved?.status || '')
  const [employeeRole, setEmployeeRole] = useState(hasUrlParams ? '' : (initialSaved?.employeeRole || ''))
  const [department, setDepartment] = useState(hasUrlParams ? '' : (initialSaved?.department || ''))
  const [designation, setDesignation] = useState(hasUrlParams ? '' : (initialSaved?.designation || ''))
  const [employment, setEmployment] = useState(hasUrlParams ? '' : (initialSaved?.employment || ''))

  const [editing, setEditing] = useState(undefined)
  const [viewingProfile, setViewingProfile] = useState(null)
  const [profileDocuments, setProfileDocuments] = useState([])
  const [profileDocumentsLoading, setProfileDocumentsLoading] = useState(false)
  const [profileDocumentsError, setProfileDocumentsError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deleteInfo, setDeleteInfo] = useState(null)
  const [deleteInfoLoading, setDeleteInfoLoading] = useState(false)
  const [reassignParentId, setReassignParentId] = useState('')

  const [restoringUser, setRestoringUser] = useState(null)
  const [restoreBusy, setRestoreBusy] = useState(false)
  const [restoreError, setRestoreError] = useState('')

  const [permanentDeletingUser, setPermanentDeletingUser] = useState(null)
  const [permanentDeleteBusy, setPermanentDeleteBusy] = useState(false)
  const [permanentDeleteError, setPermanentDeleteError] = useState('')

  const [reverting, setReverting] = useState(null)
  const [revertBusy, setRevertBusy] = useState(false)
  const [revertError, setRevertError] = useState('')

  const [viewingHierarchy, setViewingHierarchy] = useState(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [privacyMode, setPrivacyMode] = useState(true)
  const [copiedId, setCopiedId] = useState(null)
  const [copiedUsernameId, setCopiedUsernameId] = useState(null)

  const currentTableKey = `users_${group || 'all'}`
  const allGroupColumns = useMemo(() => getUserTableColumns(group), [group])
  const defaultVisibleKeys = useMemo(() => getDefaultVisibleColumns(group), [group])

  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => {
    try {
      const cached = localStorage.getItem(`duak_tbl_pref_${currentTableKey}`)
      if (cached) {
        const parsed = JSON.parse(cached)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return defaultVisibleKeys
  })

  const [showColumnModal, setShowColumnModal] = useState(false)
  const [savingColumnPrefs, setSavingColumnPrefs] = useState(false)

  // Load preferences from DB whenever group changes
  useEffect(() => {
    let active = true
    const tableKey = `users_${group || 'all'}`

    try {
      const cached = localStorage.getItem(`duak_tbl_pref_${tableKey}`)
      if (cached) {
        const parsed = JSON.parse(cached)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setVisibleColumnKeys(parsed)
        }
      }
    } catch {}

    api(`/table-preferences/${tableKey}`)
      .then((res) => {
        if (!active) return
        if (res?.success && Array.isArray(res.visibleColumns) && res.visibleColumns.length > 0) {
          setVisibleColumnKeys(res.visibleColumns)
          try {
            localStorage.setItem(`duak_tbl_pref_${tableKey}`, JSON.stringify(res.visibleColumns))
          } catch {}
        } else {
          const defs = getDefaultVisibleColumns(group)
          setVisibleColumnKeys(defs)
        }
      })
      .catch((err) => {
        console.warn('Failed to load table preferences from DB:', err)
      })

    return () => {
      active = false
    }
  }, [group])

  const isColVisible = useCallback(
    (key) => {
      if (!visibleColumnKeys || !Array.isArray(visibleColumnKeys)) return true
      return visibleColumnKeys.includes(key)
    },
    [visibleColumnKeys]
  )

  const handleSaveColumnPreferences = async (newKeys) => {
    const tableKey = `users_${group || 'all'}`
    setSavingColumnPrefs(true)
    try {
      await api(`/table-preferences/${tableKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ visibleColumns: newKeys }),
      })
      setVisibleColumnKeys(newKeys)
      try {
        localStorage.setItem(`duak_tbl_pref_${tableKey}`, JSON.stringify(newKeys))
      } catch {}
      setShowColumnModal(false)
    } catch (err) {
      alert('Failed to save column preferences: ' + (err.message || 'Unknown error'))
    } finally {
      setSavingColumnPrefs(false)
    }
  }

  const handleResetColumnPreferences = async () => {
    const tableKey = `users_${group || 'all'}`
    setSavingColumnPrefs(true)
    try {
      await api(`/table-preferences/${tableKey}`, {
        method: 'DELETE',
      })
      const defs = getDefaultVisibleColumns(group)
      setVisibleColumnKeys(defs)
      try {
        localStorage.removeItem(`duak_tbl_pref_${tableKey}`)
      } catch {}
      setShowColumnModal(false)
    } catch (err) {
      alert('Failed to reset column preferences: ' + (err.message || 'Unknown error'))
    } finally {
      setSavingColumnPrefs(false)
    }
  }

  const [isExporting, setIsExporting] = useState(false)

  const handleExportExcel = async () => {
    if (!data.items || data.items.length === 0) {
      alert('No records available to export in the current view.')
      return
    }
    setIsExporting(true)
    try {
      await exportUsersToExcel({
        groupTitle: group === 'client' ? 'Clients' : pageTitle,
        group,
        items: data.items,
        visibleKeys: visibleColumnKeys,
        allColumns: allGroupColumns,
        states,
        districts,
        lookup,
      })
    } catch (err) {
      console.error('Export error:', err)
      alert('Failed to export Excel: ' + (err.message || 'Unknown error'))
    } finally {
      setIsExporting(false)
    }
  }

  const pageTitle = groupLabels[group] || 'People & access'

  const prevGroupRef = useRef(group)
  const skipSaveRef = useRef(false)

  // Restore stored filters when switching menu groups
  useEffect(() => {
    if (prevGroupRef.current !== group) {
      prevGroupRef.current = group
      skipSaveRef.current = true
      const s = params.get('search') || ''
      const sId = params.get('stateId') || ''
      const dId = params.get('districtId') || ''
      const pId = params.get('parentId') || ''
      const r = params.get('role') || ''
      const st = params.get('status') || ''
      const vf = params.get('verified') || ''
      const hasAnyParams = Boolean(s || sId || dId || pId || r || st || vf)
      const saved = getStoredFilters(group)

      if (hasAnyParams) {
        const urlFilters = {
          ...emptyAdvancedFilters,
          search: s,
          stateId: sId,
          districtId: dId,
          parentId: pId,
          role: r,
          status: st,
          verified: vf,
        };
        setPageSize('20')
        setSearch(s)
        setRole(r)
        setStatus(st)
        setEmployeeRole('')
        setDepartment('')
        setDesignation('')
        setEmployment('')
        setRmFilters(urlFilters)
        setAppliedRmFilters(urlFilters)
        setData((prev) => ({ ...prev, page: 1 }))
      } else if (saved) {
        setPageSize(saved.pageSize || '20')
        setSearch(saved.search || '')
        setRole(saved.role || '')
        setStatus(saved.status || '')
        setEmployeeRole(saved.employeeRole || '')
        setDepartment(saved.department || '')
        setDesignation(saved.designation || '')
        setEmployment(saved.employment || '')
        setRmFilters(saved.rmFilters || emptyAdvancedFilters)
        setAppliedRmFilters(saved.appliedRmFilters || saved.rmFilters || emptyAdvancedFilters)
        setData((prev) => ({ ...prev, page: saved.page || 1 }))
      } else {
        setPageSize('20')
        setSearch('')
        setRole('')
        setStatus('')
        setEmployeeRole('')
        setDepartment('')
        setDesignation('')
        setEmployment('')
        setRmFilters(emptyAdvancedFilters)
        setAppliedRmFilters(emptyAdvancedFilters)
        setData((prev) => ({ ...prev, page: 1 }))
      }
      setTimeout(() => {
        skipSaveRef.current = false
      }, 50)
    }
  }, [group, params])

  // Synchronize when URL search or geo parameter changes
  useEffect(() => {
    const s = params.get('search');
    const sId = params.get('stateId');
    const dId = params.get('districtId');
    if (s !== null || sId !== null || dId !== null) {
      const q = s || '';
      const state = sId || '';
      const dist = dId || '';
      setSearch(q);
      setRole(params.get('role') || '');
      setStatus(params.get('status') || '');
      setRmFilters((prev) => ({
        ...prev,
        search: q,
        stateId: state,
        districtId: dist,
      }));
      setAppliedRmFilters((prev) => ({
        ...prev,
        search: q,
        stateId: state,
        districtId: dist,
      }));
      setData((prev) => ({ ...prev, page: 1 }));
    }
  }, [params]);

  // Save current filter state to sessionStorage
  useEffect(() => {
    if (skipSaveRef.current) return
    saveStoredFilters(group, {
      page: data.page || 1,
      pageSize,
      search,
      role,
      status,
      employeeRole,
      department,
      designation,
      employment,
      rmFilters,
      appliedRmFilters,
    })
  }, [group, data.page, pageSize, search, role, status, employeeRole, department, designation, employment, rmFilters, appliedRmFilters])

  const query = useMemo(() => {
    const advanced = advancedFilterGroups.includes(group)
    return new URLSearchParams({
      pageSize: String(pageSize),
      search: advanced ? appliedRmFilters.search : search,
      role: advanced ? appliedRmFilters.role : role,
      status: advanced ? appliedRmFilters.status : status,
      group,
      employeeRole,
      department,
      designation,
      employment,
      stateId: appliedRmFilters.stateId,
      districtId: appliedRmFilters.districtId,
      cityId: appliedRmFilters.cityId,
      verified: appliedRmFilters.verified,
      createdFrom: appliedRmFilters.createdFrom,
      createdTo: appliedRmFilters.createdTo,
      parentId: appliedRmFilters.parentId,
      ownClients: group === 'client' && appliedRmFilters.ownRms ? '1' : '',
      ownRms: group !== 'client' && appliedRmFilters.ownRms ? '1' : '',
      includeDeleted: (appliedRmFilters.includeDeleted || status === 'deleted' || appliedRmFilters.status === 'deleted') ? '1' : ''
    })
  }, [pageSize, search, role, status, group, employeeRole, department, designation, employment, appliedRmFilters])

  const load = useCallback(async (page) => {
    setLoading(true)
    try {
      const activePage = page !== undefined ? page : (data.page || 1)
      const res = await api(`/users?page=${activePage}&${query}&_t=${Date.now()}`)
      setData({
        items: res.items || [],
        total: res.total || 0,
        page: activePage,
        pageSize: res.pageSize || 20,
      })
      setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [query, data.page])

  useEffect(() => {
    const timer = setTimeout(() => load(data.page), 250)
    return () => clearTimeout(timer)
  }, [load, data.page])

  useEffect(() => {
    const refresh = () => load(data.page)
    window.addEventListener('duak:users-changed', refresh)
    return () => window.removeEventListener('duak:users-changed', refresh)
  }, [load, data.page])

  useEffect(() => {
    api('/roles').then((r) => setRoles(r.items))
    api('/form-options').then((r) => {
      setOptions(r.lookups || {})
      setStates(r.states || [])
      setAllDistricts(r.allDistricts || [])
      setDiscoms(r.discoms || [])
    })
    if (can('users.create') || can('users.update') || group === 'client') {
      api('/parents').then((p) => setParents(p.items || []))
    }
  }, [can, group])

  useEffect(() => {
    if (!wideGroups.includes(group)) return
    const stateIds = [...new Set(data.items.flatMap((u) => u.geography?.stateIds || []))]
    if (!stateIds.length) {
      setDistricts([])
      return
    }
    api(`/form-options?stateIds=${stateIds.join(',')}`).then((r) => setDistricts(r.districts || []))
  }, [group, data.items])

  useEffect(() => {
    if (!rmFilters.stateId || rmFilters.stateId === 'unassigned' || rmFilters.stateId === '0') {
      setFilterDistricts([])
      setFilterCities([])
      return
    }
    api(`/form-options?stateIds=${rmFilters.stateId}`).then((r) => setFilterDistricts(r.districts || []))
  }, [rmFilters.stateId])

  useEffect(() => {
    if (!rmFilters.districtId || rmFilters.districtId === 'unassigned' || rmFilters.districtId === '0') {
      setFilterCities([])
      return
    }
    api(`/form-options?districtIds=${rmFilters.districtId}`).then((r) => setFilterCities(r.cities || []))
  }, [rmFilters.districtId])

  
  useEffect(() => {
    if (!viewingProfile) {
      setProfileCityNames('')
      setProfileDocuments([])
      setProfileDocumentsError('')
      return
    }
    const cIds = viewingProfile.geography?.cityIds || []
    const dIds = viewingProfile.geography?.districtIds || []
    if (cIds.length) {
      const dParam = dIds.length ? `?districtIds=${dIds.join(',')}` : ''
      api(`/form-options${dParam}`).then((res) => {
        const citiesList = res.cities || []
        const matched = cIds.map((cid) => {
          const found = citiesList.find((c) => String(c.id) === String(cid))
          return found ? found.name : cid
        })
        setProfileCityNames(matched.join(', '))
      }).catch(() => {
        setProfileCityNames(cIds.join(', '))
      })
    } else {
      setProfileCityNames('—')
    }
  }, [viewingProfile])

  useEffect(() => {
    if (!viewingProfile?.id) return
    let active = true
    setProfileDocumentsLoading(true)
    setProfileDocumentsError('')
    api(`/users/${viewingProfile.id}/documents`)
      .then((result) => { if (active) setProfileDocuments(result.items || []) })
      .catch((error) => {
        if (active) {
          setProfileDocuments([])
          setProfileDocumentsError(error.message || 'Documents could not be loaded.')
        }
      })
      .finally(() => { if (active) setProfileDocumentsLoading(false) })
    return () => { active = false }
  }, [viewingProfile?.id])

  const lookup = (type, value) => {
    if (value === null || value === undefined || value === '') return '—'
    if (type === 'discom') {
      const d = (discoms || []).find((x) => String(x.id) === String(value))
      if (d) return d.short_name ? `${d.short_name} (${d.name})` : d.name
    }
    const list = options[type] || []
    const found = list.find((x) => String(x.id) === String(value) || String(x.name).toLowerCase() === String(value).toLowerCase())
    if (found) return found.name
    // Fallback normalization for common numerical codes or string variants
    if (type === 'gender') {
      const lower = String(value).toLowerCase()
      if (lower === '1' || lower === 'male') return 'Male'
      if (lower === '2' || lower === '3' || lower === 'female') return 'Female'
      if (lower === '5' || lower === 'other') return 'Other'
    }
    if (type === 'marital_status') {
      const lower = String(value).toLowerCase()
      if (lower === '1' || lower === 'single') return 'Single'
      if (lower === '2' || lower === 'married') return 'Married'
      if (lower === '3' || lower === 'divorced') return 'Divorced'
      if (lower === '4' || lower === 'widowed') return 'Widowed'
    }
    if (type === 'blood_group') {
      const bgMap = { '1': 'A+', '2': 'A-', '3': 'B+', '4': 'B-', '5': 'O+', '6': 'O-', '7': 'AB+', '8': 'AB-' }
      if (bgMap[String(value)]) return bgMap[String(value)]
    }
    if (type === 'department') {
      const deptMap = { '1': 'Sales', '2': 'Service', '3': 'Support' }
      if (deptMap[String(value)]) return deptMap[String(value)]
    }
    if (type === 'designation') {
      const desigMap = { '1': 'Relationship Manager', '2': 'Area Manager' }
      if (desigMap[String(value)]) return desigMap[String(value)]
    }
    if (type === 'employee_role') {
      const empRoleMap = { '1': 'Manager', '2': 'Sales Executive', '3': 'Operations Executive', '4': 'Accountant', '5': 'Support Staff' }
      if (empRoleMap[String(value)]) return empRoleMap[String(value)]
    }
    return show(value)
  }
  const geographyNames = (items, ids = []) => {
    if (!ids || (Array.isArray(ids) && !ids.length)) return ''
    const list = Array.isArray(ids) ? ids : [ids]
    const resolved = list.map((id) => (items || []).find((x) => String(x.id) === String(id))?.name || id).filter(Boolean)
    return resolved.length ? resolved.join(', ') : '—'
  }
  const stockistRole = (code) => code === 'STATE_DISTRIBUTOR' ? 'Circle State' : code === 'DISTRICT_DISTRIBUTOR' ? 'Circle District' : code
  const choices = (key) => (options[key] || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)

  const askDelete = (user) => {
    setDeleteError('')
    setDeleting(user)
    setDeleteInfo(null)
    setReassignParentId('')
    if (group !== 'employee' && group !== 'client') {
      setDeleteInfoLoading(true)
      api(`/users/${user.id}/delete-info`)
        .then((res) => {
          setDeleteInfo(res)
          if (res.eligibleParents && res.eligibleParents.length > 0) {
            const matchParent = res.eligibleParents.find((p) => Number(p.id) === Number(user.parentId))
            if (matchParent) {
              setReassignParentId(matchParent.id)
            } else if (res.eligibleParents.length === 1) {
              setReassignParentId(res.eligibleParents[0].id)
            }
          }
        })
        .catch((err) => {
          setDeleteError(err.message || 'Failed to check user hierarchy')
        })
        .finally(() => {
          setDeleteInfoLoading(false)
        })
    }
  }

  const remove = async () => {
    if (!deleting) return
    if (deleteInfo?.childCount > 0 && !reassignParentId) {
      setDeleteError('Please select a replacement parent to reassign child members')
      return
    }
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await api(`/users/${deleting.id}?reassignToParentId=${reassignParentId || ''}`, {
        method: 'DELETE',
        body: JSON.stringify({ reassignToParentId: reassignParentId ? Number(reassignParentId) : undefined })
      })
      setDeleting(null)
      setDeleteInfo(null)
      setReassignParentId('')
      await load(data.page)
      window.dispatchEvent(new CustomEvent('duak:users-changed'))
    } catch (e) {
      setDeleteError(e.message)
    } finally {
      setDeleteBusy(false)
    }
  }

  const doRevert = async () => {
    if (!reverting) return
    setRevertBusy(true)
    setRevertError('')
    try {
      await api(`/users/${reverting.id}/revert-client`, { method: 'POST' })
      setReverting(null)
      await load(data.page)
    } catch (e) {
      setRevertError(e.message)
    } finally {
      setRevertBusy(false)
    }
  }

  const doRestore = async () => {
    if (!restoringUser) return
    setRestoreBusy(true)
    setRestoreError('')
    try {
      await api(`/users/${restoringUser.id}/restore`, { method: 'POST' })
      setRestoringUser(null)
      await load(data.page)
      window.dispatchEvent(new CustomEvent('duak:users-changed'))
    } catch (e) {
      setRestoreError(e.message || 'Failed to restore user')
    } finally {
      setRestoreBusy(false)
    }
  }

  const doPermanentDelete = async () => {
    if (!permanentDeletingUser) return
    setPermanentDeleteBusy(true)
    setPermanentDeleteError('')
    try {
      await api(`/users/${permanentDeletingUser.id}/permanent`, { method: 'DELETE' })
      setPermanentDeletingUser(null)
      await load(data.page)
      window.dispatchEvent(new CustomEvent('duak:users-changed'))
    } catch (e) {
      setPermanentDeleteError(e.message || 'Failed to permanently delete user')
    } finally {
      setPermanentDeleteBusy(false)
    }
  }

  const addLabelMap = { stockist: 'Add Circle', dealer: 'Add Division', rm: 'Add Sub Division', supervisor: 'Add Feeder', 'loan-person': 'Add Loan Person' }
  const addLabel = group ? (addLabelMap[group] || `Add ${group.charAt(0).toUpperCase() + group.slice(1)}`) : 'Add user'
  const filterGroupName = { stockist: 'Circles', dealer: 'Divisions', rm: 'Sub Divisions', supervisor: 'Feeders', installer: 'Installers', 'loan-person': 'Bankers', client: 'Client' }[group] || 'Users'
  const fixedFilterRole = { dealer: 'Division', rm: 'Sub Division', supervisor: 'Feeder', installer: 'Installer', 'loan-person': 'Banker / Loan Person', client: 'Client' }[group]

  const pick = (details, ...keys) => {
    for (const key of keys) {
      const value = detailValue(details, key)
      if (value !== null && value !== undefined && value !== '') return value
    }
    return ''
  }

  const roleBadge = (u, label = u.role.name) => <span className={`role-badge rank-${u.role.rank}`}>{label}</span>

  
  
  const renderUsernameCell = (u) => {
    const uname = u.username || '—'
    const isCopied = copiedUsernameId === u.id

    const copyUsername = (e) => {
      e.stopPropagation()
      if (!u.username || u.username === '—') return
      navigator.clipboard.writeText(u.username)
      setCopiedUsernameId(u.id)
      setTimeout(() => setCopiedUsernameId(null), 1500)
    }

    return (
      <td style={{ minWidth: '130px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span
            style={{
              fontSize: '11.5px',
              color: '#1e293b',
              fontWeight: 600,
              backgroundColor: '#f8fafc',
              padding: '2.5px 6px',
              borderRadius: '4px',
              border: '1px solid #e2e8f0',
              fontFamily: 'monospace'
            }}
          >
            {uname}
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={copyUsername}
            title={isCopied ? "Copied Username!" : "Copy Username"}
            style={{ width: '20px', height: '20px', padding: 0, color: isCopied ? '#10b981' : '#64748b' }}
          >
            {isCopied ? <Check size={11} /> : <Copy size={11} />}
          </button>
        </div>
      </td>
    )
  }

  const renderPasswordCell = (u) => {
    const isHidden = privacyMode
    const pwd = u.passwordShow || '—'
    const isCopied = copiedId === u.id

    const copyPass = (e) => {
      e.stopPropagation()
      if (!u.passwordShow || u.passwordShow === '—') return
      navigator.clipboard.writeText(u.passwordShow)
      setCopiedId(u.id)
      setTimeout(() => setCopiedId(null), 1500)
    }

    return (
      <td style={{ minWidth: '130px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span
            style={{
              fontFamily: isHidden ? 'monospace' : 'inherit',
              letterSpacing: isHidden ? '2px' : 'normal',
              fontSize: isHidden ? '12px' : '11px',
              color: isHidden ? '#64748b' : '#0f172a',
              fontWeight: 600,
              backgroundColor: isHidden ? '#f1f5f9' : '#ecfdf5',
              padding: '2.5px 6px',
              borderRadius: '4px',
              border: `1px solid ${isHidden ? '#e2e8f0' : '#a7f3d0'}`,
              userSelect: isHidden ? 'none' : 'text'
            }}
          >
            {isHidden ? '••••••••' : pwd}
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={copyPass}
            title={isCopied ? "Copied!" : "Copy Password"}
            style={{ width: '20px', height: '20px', padding: 0, color: isCopied ? '#10b981' : '#64748b' }}
          >
            {isCopied ? <Check size={11} /> : <Copy size={11} />}
          </button>
        </div>
      </td>
    )
  }

  const commonEmploymentCells = (u, includeBranch = false) => (
    <>
      {isColVisible('role') && <td>{roleBadge(u)}</td>}
      {isColVisible('uniqueId') && <td>{show(u.phone)}</td>}
      {isColVisible('mobile') && <td>{show(u.phone)}</td>}
      {isColVisible('alternateMobile') && <td>{show(pick(u.personalDetails, 'alternateMobile'))}</td>}
      {isColVisible('email') && <td>{show(u.email)}</td>}
      {isColVisible('username') && renderUsernameCell(u)}
      {isColVisible('password') && renderPasswordCell(u)}
      {isColVisible('dob') && <td>{show(pick(u.personalDetails, 'dob'))}</td>}
      {isColVisible('gender') && <td>{lookup('gender', pick(u.personalDetails, 'gender'))}</td>}
      {isColVisible('address') && <td title={show(pick(u.personalDetails, 'address'))}>{show(pick(u.personalDetails, 'address'))}</td>}
      {isColVisible('aadhar') && <td>{show(pick(u.personalDetails, 'aadhar'))}</td>}
      {isColVisible('pan') && <td>{show(pick(u.personalDetails, 'pan'))}</td>}
      {isColVisible('department') && <td>{lookup('department', pick(u.employmentDetails, 'department'))}</td>}
      {isColVisible('designation') && <td>{lookup('designation', pick(u.employmentDetails, 'designation'))}</td>}
      {includeBranch && isColVisible('branchName') && <td>{show(pick(u.employmentDetails, 'branchName'))}</td>}
      {isColVisible('joiningDate') && <td>{show(pick(u.employmentDetails, 'joiningDate'))}</td>}
      {isColVisible('resignationDate') && <td>{show(pick(u.employmentDetails, 'resignationDate'))}</td>}
      {isColVisible('salaryCtc') && <td>{show(pick(u.employmentDetails, 'salaryCtc'))}</td>}
      {isColVisible('ifscCode') && <td>{show(pick(u.employmentDetails, 'ifscCode'))}</td>}
      {isColVisible('bankAccount') && <td>{show(pick(u.employmentDetails, 'bankAccount'))}</td>}
      {isColVisible('state') && <td>{geographyNames(states, u.geography?.stateIds)}</td>}
      {isColVisible('district') && <td>{geographyNames(districts, u.geography?.districtIds)}</td>}
    </>
  )

  const renderDetailCells = (u) => {
    if (group === 'employee') {
      return (
        <>
          {isColVisible('alternateMobile') && <td>{show(detailValue(u.personalDetails, 'alternateMobile'))}</td>}
          {isColVisible('username') && renderUsernameCell(u)}
          {isColVisible('password') && renderPasswordCell(u)}
          {employeeColumns.map(([key,, section, lookupType]) => {
            if (!isColVisible(key)) return null
            const details = section === 'personal' ? u.personalDetails : u.employmentDetails
            const value = detailValue(details, key)
            return <td key={key}>{lookupType ? lookup(lookupType, value) : show(value)}</td>
          })}
          {isColVisible('states') && <td>{show(u.geography?.stateIds?.join(', '))}</td>}
          {isColVisible('districts') && <td>{show(u.geography?.districtIds?.join(', '))}</td>}
          {isColVisible('cities') && <td>{show(u.geography?.cityIds?.join(', '))}</td>}
          {isColVisible('photo') && <td>{u.hasPhoto ? 'Yes' : '—'}</td>}
          {isColVisible('documents') && <td>{u.documentCount || '—'}</td>}
        </>
      )
    }
    if (['stockist', 'dealer'].includes(group)) {
      return (
        <>
          {isColVisible('role') && <td>{roleBadge(u, group === 'stockist' ? stockistRole(u.role.code) : u.role.name)}</td>}
          {isColVisible('uniqueId') && <td>{show(u.phone)}</td>}
          {isColVisible('username') && renderUsernameCell(u)}
          {isColVisible('password') && renderPasswordCell(u)}
          {isColVisible('dealerFirmName') && <td>{show(pick(u.businessDetails, 'dealerFirmName', 'firmName'))}</td>}
          {isColVisible('mobile') && <td>{show(u.phone)}</td>}
          {isColVisible('alternateMobile') && <td>{show(pick(u.personalDetails, 'alternateMobile'))}</td>}
          {isColVisible('state') && <td>{geographyNames(states, u.geography?.stateIds)}</td>}
          {isColVisible('district') && <td>{geographyNames(districts, u.geography?.districtIds)}</td>}
          {isColVisible('email') && <td>{show(u.email)}</td>}
          {isColVisible('gst') && <td>{show(pick(u.businessDetails, 'gst'))}</td>}
          {isColVisible('pan') && <td>{show(pick(u.personalDetails, 'pan'))}</td>}
          {isColVisible('bankAccount') && <td>{show(pick(u.businessDetails, 'bankAccount'))}</td>}
          {isColVisible('ifscCode') && <td>{show(pick(u.businessDetails, 'ifscCode'))}</td>}
          {isColVisible('branchName') && <td>{show(pick(u.businessDetails, 'branchName'))}</td>}
          {isColVisible('address') && <td title={show(pick(u.personalDetails, 'address'))}>{show(pick(u.personalDetails, 'address'))}</td>}
          {isColVisible('website') && <td>{show(pick(u.businessDetails, 'website'))}</td>}
          {isColVisible('productDealt') && <td>{show(pick(u.businessDetails, 'productDealt'))}</td>}
          {isColVisible('salesTurnover') && <td>{show(pick(u.businessDetails, 'salesTurnover'))}</td>}
          {isColVisible('creditLimit') && <td>{show(pick(u.businessDetails, 'creditLimit'))}</td>}
          {isColVisible('paymentTerms') && <td>{show(pick(u.businessDetails, 'paymentTerms'))}</td>}
        </>
      )
    }
    if (group === 'rm') {
      return (
        <>
          {isColVisible('role') && <td>{roleBadge(u)}</td>}
          {isColVisible('uniqueId') && <td>{show(u.phone)}</td>}
          {isColVisible('mobile') && <td>{show(u.phone)}</td>}
          {isColVisible('alternateMobile') && <td>{show(pick(u.personalDetails, 'alternateMobile'))}</td>}
          {isColVisible('email') && <td>{show(u.email)}</td>}
          {isColVisible('username') && renderUsernameCell(u)}
          {isColVisible('password') && renderPasswordCell(u)}
          {isColVisible('dob') && <td>{show(pick(u.personalDetails, 'dob'))}</td>}
          {isColVisible('gender') && <td>{lookup('gender', pick(u.personalDetails, 'gender'))}</td>}
          {isColVisible('address') && <td title={show(pick(u.personalDetails, 'address'))}>{show(pick(u.personalDetails, 'address'))}</td>}
          {isColVisible('aadhar') && <td>{show(pick(u.personalDetails, 'aadhar'))}</td>}
          {isColVisible('pan') && <td>{show(pick(u.personalDetails, 'pan'))}</td>}
          {isColVisible('joiningDate') && <td>{show(pick(u.employmentDetails, 'joiningDate'))}</td>}
          {isColVisible('resignationDate') && <td>{show(pick(u.employmentDetails, 'resignationDate'))}</td>}
          {isColVisible('salaryCtc') && <td>{show(pick(u.employmentDetails, 'salaryCtc'))}</td>}
          {isColVisible('target') && <td>{show(pick(u.employmentDetails, 'target'))}</td>}
          {isColVisible('ifscCode') && <td>{show(pick(u.employmentDetails, 'ifscCode'))}</td>}
          {isColVisible('bankAccount') && <td>{show(pick(u.employmentDetails, 'bankAccount'))}</td>}
          {isColVisible('state') && <td>{geographyNames(states, u.geography?.stateIds)}</td>}
          {isColVisible('district') && <td>{geographyNames(districts, u.geography?.districtIds)}</td>}
        </>
      )
    }
    if (group === 'supervisor' || group === 'installer') return commonEmploymentCells(u)
    if (group === 'loan-person') return commonEmploymentCells(u, true)
    return (
      <>
        {isColVisible('role') && <td>{roleBadge(u)}</td>}
        {isColVisible('username') && renderUsernameCell(u)}
        {isColVisible('password') && renderPasswordCell(u)}
      </>
    )
  }

  const resetFilters = () => {
    clearStoredFilters(group)
    setRmFilters(emptyAdvancedFilters)
    setAppliedRmFilters(emptyAdvancedFilters)
    setSearch('')
    setRole('')
    setStatus('')
    setEmployeeRole('')
    setDepartment('')
    setDesignation('')
    setEmployment('')
    setPageSize('20')
    setData((old) => ({ ...old, page: 1 }))
    load(1)
  }

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">User management</p>
          <h1>{group === 'client' ? 'View Clients' : pageTitle}</h1>
          <p>{group === 'client' ? 'Manage and track all converted solar clients and customer records.' : 'Manage this team within your visible hierarchy.'}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Export Excel Button */}
          <button
            type="button"
            className="secondary-button"
            onClick={handleExportExcel}
            disabled={isExporting || (data.items || []).length === 0}
            title="Export visible columns and rows to Excel"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              height: '36px',
              padding: '0 13px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              border: '1px solid #a7f3d0',
              backgroundColor: '#ecfdf5',
              color: '#065f46',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              cursor: isExporting || (data.items || []).length === 0 ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            {isExporting ? <Loader2 size={14} className="spin" /> : <FileSpreadsheet size={15} color="#059669" />}
            <span>{isExporting ? 'Exporting...' : 'Export Excel'}</span>
          </button>

          {/* Column Customizer Button */}
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowColumnModal(true)}
            title="Show or hide table columns"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              height: '36px',
              padding: '0 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Columns</span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1px 6px',
                fontSize: '10.5px',
                fontWeight: 700,
                borderRadius: '10px',
                backgroundColor: '#f1f5f9',
                color: '#475569'
              }}
            >
              {(visibleColumnKeys || []).length}/{allGroupColumns.length}
            </span>
          </button>

          {/* Privacy Toggle Button */}
          <button
            type="button"
            className={`secondary-button privacy-btn ${privacyMode ? 'privacy-on' : 'privacy-off'}`}
            onClick={() => setPrivacyMode(!privacyMode)}
            title={privacyMode ? "Privacy Mode ON (Passwords Hidden). Click to show passwords" : "Privacy Mode OFF (Passwords Shown). Click to hide passwords"}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              height: '36px',
              padding: '0 14px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              border: privacyMode ? '1px solid #cbd5e1' : '1px solid #86efac',
              backgroundColor: privacyMode ? '#f8fafc' : '#f0fdf4',
              color: privacyMode ? '#475569' : '#15803d',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            {privacyMode ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>Privacy {privacyMode ? 'ON' : 'OFF'}</span>
          </button>

          {group === 'client' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '6px 14px', borderRadius: '8px', height: '36px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Converted Clients:</span>
              <strong style={{ fontSize: '17px', fontWeight: 800, color: '#15803d' }}>{data.total}</strong>
            </div>
          ) : (
            can('users.create') && (
              <button className="primary-button" onClick={() => setEditing(null)} style={{ height: '36px' }}>
                <Plus size={18} />
                {addLabel}
              </button>
            )
          )}
        </div>
      </div>

      {group !== 'client' && (
        <div className="stats-row">
          <div className="stat">
            <span><Users /></span>
            <div>
              <strong>{data.total}</strong>
              <small>Visible users</small>
            </div>
          </div>
          <div className="stat">
            <span className="green"><UserRoundCheck /></span>
            <div>
              <strong>{data.items.filter((x) => x.status === 'active').length}</strong>
              <small>Active on this page</small>
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        {advancedFilterGroups.includes(group) ? (
          <div className="rm-filter-panel">
            <label className="check-filter">
              <input
                type="checkbox"
                checked={rmFilters.ownRms}
                onChange={(e) => {
                  const checked = e.target.checked
                  setRmFilters({ ...rmFilters, ownRms: checked })
                  setAppliedRmFilters((old) => ({ ...old, ownRms: checked }))
                }}
              />
              Own {filterGroupName}
            </label>

            {group === 'client' ? (
              <label className={rmFilters.parentId ? 'is-active-filter' : ''}>
                <span>Circle / Division / Sub Division {rmFilters.parentId && <span className="active-badge">• Active</span>}</span>
                <HierarchyUserSelect
                  users={(parents || []).filter((x) => {
                    const code = String(x.roleCode || x.role_code || '').toUpperCase();
                    return code !== 'CLIENT' && code !== 'EMPLOYEE';
                  })}
                  value={rmFilters.parentId}
                  onChange={(val) => setRmFilters({ ...rmFilters, parentId: val })}
                  placeholder="All Circles / Divisions / Sub Divisions"
                  isActive={Boolean(rmFilters.parentId)}
                />
              </label>
            ) : (
              <label>
                Role
                {group === 'stockist' ? (
                  <select
                    value={rmFilters.role}
                    onChange={(e) => setRmFilters({ ...rmFilters, role: e.target.value })}
                  >
                    <option value="">All Circles</option>
                    <option value="STATE_DISTRIBUTOR">Circle State</option>
                    <option value="DISTRICT_DISTRIBUTOR">Circle District</option>
                  </select>
                ) : (
                  <select value={group} disabled>
                    <option>{fixedFilterRole}</option>
                  </select>
                )}
              </label>
            )}

            <label>
              Assign State
              <select
                value={rmFilters.stateId}
                onChange={(e) => setRmFilters({ ...rmFilters, stateId: e.target.value, districtId: '', cityId: '' })}
              >
                <option value="">All states</option>
                <option value="unassigned">Unassigned / No State</option>
                {states.map((x, idx) => (
                  <option value={x.id} key={`${x.id}-${idx}`}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Assign District
              <select
                value={rmFilters.districtId}
                onChange={(e) => setRmFilters({ ...rmFilters, districtId: e.target.value, cityId: '' })}
              >
                <option value="">All districts</option>
                <option value="unassigned">Unassigned / No District</option>
                {filterDistricts.map((x, idx) => (
                  <option value={x.id} key={`${x.id}-${idx}`}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Assign City
              <select
                value={rmFilters.cityId}
                onChange={(e) => setRmFilters({ ...rmFilters, cityId: e.target.value })}
              >
                <option value="">All cities</option>
                <option value="unassigned">Unassigned / No City</option>
                {filterCities.map((x, idx) => (
                  <option value={x.id} key={`${x.id}-${idx}`}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="rm-keyword">
              Search by keyword
              <div className="search">
                <Search size={14} />
                <input
                  placeholder={group === 'client' ? 'Name, mobile, consumer no, app no...' : 'Name, mobile, email or Aadhar'}
                  value={rmFilters.search}
                  onChange={(e) => setRmFilters({ ...rmFilters, search: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setAppliedRmFilters({ ...rmFilters })
                      setData((prev) => ({ ...prev, page: 1 }))
                      load(1)
                    }
                  }}
                />
              </div>
            </label>

            {group !== 'client' && (
              <>
                <label>
                  Status
                  <select
                    value={rmFilters.status}
                    onChange={(e) => setRmFilters({ ...rmFilters, status: e.target.value })}
                  >
                    <option value="">All</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="deleted">Deleted</option>
                  </select>
                </label>

                <label>
                  Verified
                  <select
                    value={rmFilters.verified}
                    onChange={(e) => setRmFilters({ ...rmFilters, verified: e.target.value })}
                  >
                    <option value="">All</option>
                    <option value="1">Verified</option>
                    <option value="0">Not verified</option>
                  </select>
                </label>

                <label>
                  Created From Date
                  <input
                    type="date"
                    value={rmFilters.createdFrom}
                    onChange={(e) => setRmFilters({ ...rmFilters, createdFrom: e.target.value })}
                  />
                </label>
                <label>
                  Created To Date
                  <input
                    type="date"
                    value={rmFilters.createdTo}
                    onChange={(e) => setRmFilters({ ...rmFilters, createdTo: e.target.value })}
                  />
                </label>

                <label className="check-filter">
                  <input
                    type="checkbox"
                    checked={rmFilters.includeDeleted}
                    onChange={(e) => setRmFilters({ ...rmFilters, includeDeleted: e.target.checked })}
                  />
                  All Deleted
                </label>
              </>
            )}

            {group === 'client' && (
              <label className="check-filter">
                <input
                  type="checkbox"
                  checked={rmFilters.includeDeleted}
                  onChange={(e) => setRmFilters({ ...rmFilters, includeDeleted: e.target.checked })}
                />
                All Deleted
              </label>
            )}

            <div style={{ display: 'flex', gap: '6px', alignSelf: 'end' }}>
              <button
                type="button"
                className="primary-button rm-search-button"
                onClick={() => {
                  setAppliedRmFilters({ ...rmFilters })
                  setData((prev) => ({ ...prev, page: 1 }))
                  load(1)
                }}
              >
                <Search size={14} />
                Search
              </button>
              <button
                type="button"
                className="secondary-button rm-search-button"
                onClick={resetFilters}
                title="Reset Filters"
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="filters">
            <div className="search">
              <Search size={18} />
              <input
                placeholder="Search name, email or phone"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setData((prev) => ({ ...prev, page: 1 }))
                }}
              />
            </div>
            {group === 'stockist' && (
              <select
                aria-label="Circle type"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value)
                  setData((prev) => ({ ...prev, page: 1 }))
                }}
              >
                <option value="">All Circles</option>
                <option value="STATE_DISTRIBUTOR">Circle State</option>
                <option value="DISTRICT_DISTRIBUTOR">Circle District</option>
              </select>
            )}
            {group === 'employee' && (
              <>
                <select value={employeeRole} onChange={(e) => { setEmployeeRole(e.target.value); setData((prev) => ({ ...prev, page: 1 })); }}>
                  <option value="">All employee roles</option>
                  {choices('employee_role')}
                </select>
                <select value={department} onChange={(e) => { setDepartment(e.target.value); setData((prev) => ({ ...prev, page: 1 })); }}>
                  <option value="">All departments</option>
                  {choices('department')}
                </select>
                <select value={designation} onChange={(e) => { setDesignation(e.target.value); setData((prev) => ({ ...prev, page: 1 })); }}>
                  <option value="">All designations</option>
                  {choices('designation')}
                </select>
                <select value={employment} onChange={(e) => { setEmployment(e.target.value); setData((prev) => ({ ...prev, page: 1 })); }}>
                  <option value="">All employment</option>
                  <option value="working">Currently working</option>
                  <option value="resigned">Resigned</option>
                </select>
              </>
            )}
            <select value={status} onChange={(e) => { setStatus(e.target.value); setData((prev) => ({ ...prev, page: 1 })); }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="deleted">Deleted (All Deleted)</option>
            </select>
            <button
              type="button"
              className="secondary-button"
              onClick={resetFilters}
              title="Reset Filters"
              style={{ height: '36px', padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          </div>
        )}

        {error && <div className="alert error table-alert">{error}</div>}

        {/* Verification Status Legend */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 14px',
            backgroundColor: '#ffffff',
            border: '1px solid var(--line)',
            borderRadius: '8px',
            marginBottom: '10px',
            fontSize: '12px',
            color: '#475569',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: '#1e293b' }}>Verification Status:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
              <strong>Green:</strong> Verified
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
              <strong>Amber:</strong> Pending
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
              <strong>Blue:</strong> Revision Required
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
              <strong>Red:</strong> Rejected
            </span>

            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', borderLeft: '1px solid #cbd5e1', paddingLeft: '10px' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>User Status:</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                <strong style={{ color: '#047857' }}>Active (Green Dot)</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                <strong style={{ color: '#b91c1c' }}>Inactive (Red Dot)</strong>
              </span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setShowColumnModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 10px',
                borderRadius: '5px',
                fontSize: '11px',
                fontWeight: 700,
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                cursor: 'pointer'
              }}
              title="Show or hide table columns"
            >
              <SlidersHorizontal size={13} />
              <span>Customize Columns ({(visibleColumnKeys || []).length}/{allGroupColumns.length})</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting || (data.items || []).length === 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 10px',
                borderRadius: '5px',
                fontSize: '11px',
                fontWeight: 700,
                border: '1px solid #a7f3d0',
                backgroundColor: '#ecfdf5',
                color: '#065f46',
                cursor: isExporting || (data.items || []).length === 0 ? 'not-allowed' : 'pointer'
              }}
              title="Export visible columns and rows to Excel"
            >
              {isExporting ? <Loader2 size={12} className="spin" /> : <FileSpreadsheet size={13} color="#059669" />}
              <span>{isExporting ? 'Exporting...' : 'Export Excel'}</span>
            </button>

            <span style={{ fontSize: '11.5px', color: '#64748b' }}>Password Column:</span>
            <button
              type="button"
              onClick={() => setPrivacyMode(!privacyMode)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 9px',
                borderRadius: '5px',
                fontSize: '11px',
                fontWeight: 700,
                border: privacyMode ? '1px solid #cbd5e1' : '1px solid #86efac',
                backgroundColor: privacyMode ? '#f1f5f9' : '#dcfce7',
                color: privacyMode ? '#475569' : '#15803d',
                cursor: 'pointer'
              }}
            >
              {privacyMode ? <EyeOff size={13} /> : <Eye size={13} />}
              {privacyMode ? 'Show Passwords' : 'Hide Passwords'}
            </button>
          </div>
        </div>
        <div style={{ display: 'none' }}>
          <span style={{ fontWeight: 700, color: '#1e293b' }}>Verification Status:</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
            <strong>Green:</strong> Verified
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
            <strong>Amber:</strong> Pending
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
            <strong>Blue:</strong> Revision Required
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
            <strong>Red:</strong> Rejected
          </span>
        </div>

        <div className={`table-wrap ${wideGroups.includes(group) ? 'wide-user-table-wrap' : ''}`}>
          <table className={wideGroups.includes(group) ? 'wide-user-table' : ''}>
            <thead>
              {group === 'client' ? (
                <tr>
                  {isColVisible('clientName') && <th style={{ minWidth: '190px' }}>SR. NO / Client Name</th>}
                  {isColVisible('leadOwner') && <th>Lead Owner</th>}
                  {isColVisible('username') && <th>Username</th>}
                  {isColVisible('password') && <th>Password</th>}
                  {isColVisible('consumerNo') && <th>Consumer No</th>}
                  {isColVisible('applicationNumber') && <th>Application Number</th>}
                  {isColVisible('sanctionedLoad') && <th>Sanction Load</th>}
                  {isColVisible('appliedCapacity') && <th>Applied Capacity</th>}
                  {isColVisible('installationDate') && <th>Installation Date</th>}
                  {isColVisible('projectCost') && <th>Project Cost</th>}
                  {isColVisible('clientStatus') && <th>Client Status</th>}
                  {isColVisible('alternateMobile') && <th>Alternate Mobile</th>}
                  {isColVisible('email') && <th>Email</th>}
                  {isColVisible('state') && <th>State</th>}
                  {isColVisible('district') && <th>District</th>}
                  {isColVisible('distributorName') && <th>Distributor Name</th>}
                  {isColVisible('address') && <th>Address</th>}
                  {isColVisible('aadharNumber') && <th>Aadhar Number</th>}
                  {isColVisible('loginStatus') && <th>Login Status</th>}
                  {isColVisible('actions') && <th className="actions-column">Action</th>}
                </tr>
              ) : (
                <tr>
                  {isColVisible('user') && <th>User</th>}
                  {isColVisible('reportsTo') && <th>Reports to</th>}
                  {group === 'employee' ? (
                    <>
                      {isColVisible('alternateMobile') && <th>Alternate mobile</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                      {employeeColumns.map(([key, label]) => (
                        isColVisible(key) ? <th key={label}>{label}</th> : null
                      ))}
                      {isColVisible('states') && <th>States</th>}
                      {isColVisible('districts') && <th>Districts</th>}
                      {isColVisible('cities') && <th>Cities</th>}
                      {isColVisible('photo') && <th>Photo</th>}
                      {isColVisible('documents') && <th>Documents</th>}
                    </>
                  ) : ['stockist', 'dealer'].includes(group) ? (
                    <>
                      {isColVisible('role') && <th>Role</th>}
                      {isColVisible('uniqueId') && <th>Unique ID</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                      {isColVisible('dealerFirmName') && <th>Dealer firm name</th>}
                      {isColVisible('mobile') && <th>Mobile</th>}
                      {isColVisible('alternateMobile') && <th>Alternate mobile</th>}
                      {isColVisible('state') && <th>State</th>}
                      {isColVisible('district') && <th>District</th>}
                      {isColVisible('email') && <th>Email</th>}
                      {isColVisible('gst') && <th>GST</th>}
                      {isColVisible('pan') && <th>PAN</th>}
                      {isColVisible('bankAccount') && <th>Bank account</th>}
                      {isColVisible('ifscCode') && <th>IFSC code</th>}
                      {isColVisible('branchName') && <th>Branch name</th>}
                      {isColVisible('address') && <th>Address</th>}
                      {isColVisible('website') && <th>Website</th>}
                      {isColVisible('productDealt') && <th>Product dealt</th>}
                      {isColVisible('salesTurnover') && <th>Sales turnover</th>}
                      {isColVisible('creditLimit') && <th>Credit limit</th>}
                      {isColVisible('paymentTerms') && <th>Payment terms</th>}
                    </>
                  ) : group === 'rm' ? (
                    <>
                      {isColVisible('role') && <th>Role</th>}
                      {isColVisible('uniqueId') && <th>Unique ID</th>}
                      {isColVisible('mobile') && <th>Mobile</th>}
                      {isColVisible('alternateMobile') && <th>Alternate mobile</th>}
                      {isColVisible('email') && <th>Email</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                      {isColVisible('dob') && <th>DOB</th>}
                      {isColVisible('gender') && <th>Gender</th>}
                      {isColVisible('address') && <th>Address</th>}
                      {isColVisible('aadhar') && <th>Aadhar</th>}
                      {isColVisible('pan') && <th>PAN</th>}
                      {isColVisible('joiningDate') && <th>Joining date</th>}
                      {isColVisible('resignationDate') && <th>Resignation date</th>}
                      {isColVisible('salaryCtc') && <th>Salary / CTC</th>}
                      {isColVisible('target') && <th>Target</th>}
                      {isColVisible('ifscCode') && <th>IFSC code</th>}
                      {isColVisible('bankAccount') && <th>Bank account</th>}
                      {isColVisible('state') && <th>State</th>}
                      {isColVisible('district') && <th>District</th>}
                    </>
                  ) : (group === 'supervisor' || group === 'installer') ? (
                    <>
                      {isColVisible('role') && <th>Role</th>}
                      {isColVisible('uniqueId') && <th>Unique ID</th>}
                      {isColVisible('mobile') && <th>Mobile</th>}
                      {isColVisible('alternateMobile') && <th>Alternate mobile</th>}
                      {isColVisible('email') && <th>Email</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                      {isColVisible('dob') && <th>DOB</th>}
                      {isColVisible('gender') && <th>Gender</th>}
                      {isColVisible('address') && <th>Address</th>}
                      {isColVisible('aadhar') && <th>Aadhar</th>}
                      {isColVisible('pan') && <th>PAN</th>}
                      {isColVisible('department') && <th>Department</th>}
                      {isColVisible('designation') && <th>Designation</th>}
                      {isColVisible('joiningDate') && <th>Joining date</th>}
                      {isColVisible('resignationDate') && <th>Resignation date</th>}
                      {isColVisible('salaryCtc') && <th>Salary / CTC</th>}
                      {isColVisible('ifscCode') && <th>IFSC code</th>}
                      {isColVisible('bankAccount') && <th>Bank account</th>}
                      {isColVisible('state') && <th>State</th>}
                      {isColVisible('district') && <th>District</th>}
                    </>
                  ) : group === 'loan-person' ? (
                    <>
                      {isColVisible('role') && <th>Role</th>}
                      {isColVisible('uniqueId') && <th>Unique ID</th>}
                      {isColVisible('mobile') && <th>Mobile</th>}
                      {isColVisible('alternateMobile') && <th>Alternate mobile</th>}
                      {isColVisible('email') && <th>Email</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                      {isColVisible('dob') && <th>DOB</th>}
                      {isColVisible('gender') && <th>Gender</th>}
                      {isColVisible('address') && <th>Address</th>}
                      {isColVisible('aadhar') && <th>Aadhar</th>}
                      {isColVisible('pan') && <th>PAN</th>}
                      {isColVisible('department') && <th>Department</th>}
                      {isColVisible('designation') && <th>Designation</th>}
                      {isColVisible('branchName') && <th>Branch name</th>}
                      {isColVisible('joiningDate') && <th>Joining date</th>}
                      {isColVisible('resignationDate') && <th>Resignation date</th>}
                      {isColVisible('salaryCtc') && <th>Salary / CTC</th>}
                      {isColVisible('ifscCode') && <th>IFSC code</th>}
                      {isColVisible('bankAccount') && <th>Bank account</th>}
                      {isColVisible('state') && <th>State</th>}
                      {isColVisible('district') && <th>District</th>}
                    </>
                  ) : (
                    <>
                      {isColVisible('role') && <th>Role</th>}
                      {isColVisible('username') && <th>Username</th>}
                      {isColVisible('password') && <th>Password</th>}
                    </>
                  )}
                  {isColVisible('status') && <th>Status</th>}
                  {isColVisible('lastLogin') && <th>Last login</th>}
                  {isColVisible('actions') && <th className="actions-column">Actions</th>}
                </tr>
              )}
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={allGroupColumns.filter((c) => isColVisible(c.id)).length || 1} className="table-empty">
                    Loading {filterGroupName.toLowerCase()}…
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={allGroupColumns.filter((c) => isColVisible(c.id)).length || 1} className="table-empty">
                    No matching {filterGroupName.toLowerCase()} found.
                  </td>
                </tr>
              ) : (
                data.items.map((u, idx) => {
                  if (group === 'client') {
                    const isAll = pageSize === 'all'
                    const numericPageSize = isAll ? Math.max(1, data.total || 0) : Number(pageSize || 20)
                    const srNo = (data.page - 1) * numericPageSize + idx + 1
                    return (
                      <tr key={u.id}>
                        {isColVisible('clientName') && (
                          <td style={{ minWidth: '220px' }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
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
                                  marginTop: '4px'
                                }}
                              >
                                {srNo}
                              </span>
                              <UserAvatar user={u} style={{ marginTop: '1px' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    className="employee-name-button"
                                    onClick={() => setViewingProfile(u)}
                                    title="View Client Profile"
                                    style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'underline', lineHeight: 1.25 }}
                                  >
                                    {u.name || 'Unnamed client'}
                                  </button>
                                  {u.leadId && (
                                    <Link
                                      to={`/leads/${u.leadId}/workflow`}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '2px',
                                        fontSize: '10px',
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        backgroundColor: '#eff6ff',
                                        color: '#1d4ed8',
                                        border: '1px solid #bfdbfe',
                                        textDecoration: 'none',
                                        fontWeight: 600
                                      }}
                                      title="Open Lead Workflow"
                                    >
                                      Workflow ↗
                                    </Link>
                                  )}
                                  {(() => {
                                    const vConf = verificationBadgeConfig[u.verificationStatus] || verificationBadgeConfig.pending;
                                    return (
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px',
                                          padding: '1.5px 6px',
                                          borderRadius: '10px',
                                          fontSize: '10px',
                                          fontWeight: 700,
                                          backgroundColor: vConf.bg,
                                          color: vConf.text,
                                          border: `1px solid ${vConf.border}`,
                                          lineHeight: 1.2,
                                          flexShrink: 0
                                        }}
                                        title={`Verification Status: ${vConf.label}`}
                                      >
                                        <span
                                          style={{
                                            width: '5px',
                                            height: '5px',
                                            borderRadius: '50%',
                                            backgroundColor: vConf.dot
                                          }}
                                        />
                                        {vConf.label}
                                      </span>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      setViewingHierarchy(u)
                                    }}
                                    title="View Hierarchy (Admin to Client)"
                                    aria-label={`View Hierarchy for ${u.name || 'client'}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      width: '20px',
                                      height: '20px',
                                      borderRadius: '4px',
                                      border: '1px solid #bfdbfe',
                                      backgroundColor: '#eff6ff',
                                      color: '#1d4ed8',
                                      cursor: 'pointer',
                                      padding: 0,
                                      flexShrink: 0
                                    }}
                                  >
                                    <Network size={12} />
                                  </button>
                                </div>
                                {u.phone && (
                                  <small style={{ display: 'block', color: '#64748b', marginTop: '2px', fontWeight: 500, fontSize: '11px' }}>
                                    {u.phone}
                                  </small>
                                )}
                              </div>
                            </div>
                          </td>
                        )}
                        {isColVisible('leadOwner') && (
                          <td>
                            {u.leadOwner ? (
                              <div>
                                <strong>{u.leadOwner.name}</strong>
                                {u.leadOwner.firmName && (
                                  <small style={{ display: 'block', color: '#0284c7' }}>
                                    ({u.leadOwner.firmName})
                                  </small>
                                )}
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}
                        {isColVisible('username') && renderUsernameCell(u)}
                        {isColVisible('password') && renderPasswordCell(u)}
                        {isColVisible('consumerNo') && <td><strong style={{ color: '#1e293b' }}>{u.consumerNo}</strong></td>}
                        {isColVisible('applicationNumber') && <td><code style={{ fontSize: '10px' }}>{u.applicationNumber}</code></td>}
                        {isColVisible('sanctionedLoad') && <td>{u.sanctionedLoad}</td>}
                        {isColVisible('appliedCapacity') && <td><span style={{ fontWeight: 600, color: '#0284c7' }}>{u.appliedCapacity}</span></td>}
                        {isColVisible('installationDate') && <td>{formatDate(u.installationDate)}</td>}
                        {isColVisible('projectCost') && <td><strong style={{ color: '#0f766e' }}>{u.projectCost}</strong></td>}
                        {isColVisible('clientStatus') && (
                          <td>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 8px',
                                borderRadius: '4px',
                                fontSize: '9.5px',
                                fontWeight: 700,
                                backgroundColor: u.conversionStatus === 'client' ? '#ecfdf5' : '#fffbeb',
                                color: u.conversionStatus === 'client' ? '#065f46' : '#92400e',
                                border: `1px solid ${u.conversionStatus === 'client' ? '#a7f3d0' : '#fde68a'}`
                              }}
                            >
                              {u.conversionStatus === 'client' ? 'Converted' : 'Pending'}
                            </span>
                          </td>
                        )}
                        {isColVisible('alternateMobile') && <td>{show(detailValue(u.personalDetails, 'alternateMobile'))}</td>}
                        {isColVisible('email') && <td>{u.email || '—'}</td>}
                        {isColVisible('state') && <td>{u.stateName}</td>}
                        {isColVisible('district') && <td>{u.districtName}</td>}
                        {isColVisible('distributorName') && <td>{u.leadOwner?.firmName || u.leadOwner?.name || '—'}</td>}
                        {isColVisible('address') && (
                          <td title={show(detailValue(u.personalDetails, 'address'))}>
                            <div style={{ maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {show(detailValue(u.personalDetails, 'address'))}
                            </div>
                          </td>
                        )}
                        {isColVisible('aadharNumber') && <td>{show(detailValue(u.personalDetails, 'aadhar'))}</td>}
                        {isColVisible('loginStatus') && (
                          <td>
                            <span className={`status ${u.status}`}>
                              <i />
                              {u.status === 'active' ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        )}
                        {isColVisible('actions') && (
                          <td className="actions-column">
                            <div className="row-actions">
                              {!u.deletedAt && can('users.update') && (
                                <button
                                  className="icon-button"
                                  onClick={() => setReverting(u)}
                                  title="Revert to Lead"
                                  aria-label={`Revert ${u.name} to Lead`}
                                  style={{ color: '#0284c7' }}
                                >
                                  <Undo2 size={15} />
                                </button>
                              )}
                              {!u.deletedAt && can('users.delete') && (
                                <button
                                  className="icon-button delete-action"
                                  onClick={() => askDelete(u)}
                                  title="Delete client"
                                  aria-label={`Delete ${u.name}`}
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                              {u.deletedAt && <span className="deleted-label">Deleted</span>}
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  }

                  return (
                    <tr key={u.id}>
                      {isColVisible('user') && (
                        <td>
                          <div className="user-cell">
                            <UserAvatar user={u} />
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="employee-name-button"
                                  onClick={() => setViewingProfile(u)}
                                  title={`View ${u.name || 'user'} profile`}
                                >
                                  {u.name || 'Unnamed user'}
                                </button>
                                {(() => {
                                  const vConf = verificationBadgeConfig[u.verificationStatus] || verificationBadgeConfig.pending;
                                  return (
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '1.5px 6px',
                                        borderRadius: '10px',
                                        fontSize: '10px',
                                        fontWeight: 700,
                                        backgroundColor: vConf.bg,
                                        color: vConf.text,
                                        border: `1px solid ${vConf.border}`,
                                        lineHeight: 1.2,
                                        flexShrink: 0
                                      }}
                                      title={`Verification Status: ${vConf.label}`}
                                    >
                                      <span
                                        style={{
                                          width: '5px',
                                          height: '5px',
                                          borderRadius: '50%',
                                          backgroundColor: vConf.dot
                                        }}
                                      />
                                      {vConf.label}
                                    </span>
                                  );
                                })()}
                                {group !== 'employee' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      setViewingHierarchy(u)
                                    }}
                                    title="View Hierarchy (Admin to Member)"
                                    aria-label={`View Hierarchy for ${u.name || 'user'}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      width: '18px',
                                      height: '18px',
                                      borderRadius: '4px',
                                      border: '1px solid #bfdbfe',
                                      backgroundColor: '#eff6ff',
                                      color: '#1d4ed8',
                                      cursor: 'pointer',
                                      padding: 0,
                                      flexShrink: 0
                                    }}
                                  >
                                    <Network size={11} />
                                  </button>
                                )}
                              </div>
                              <small>
                                {u.email || 'No email'}
                                <br />
                                {u.phone || 'No mobile'}
                              </small>
                            </div>
                          </div>
                        </td>
                      )}
                      {isColVisible('reportsTo') && (
                        <td>
                          {u.parent?.name ? (
                            <div>
                              <strong style={{ color: '#1e293b' }}>{u.parent.name}</strong>
                              {(u.parent.roleName || u.parent.firmName) && (
                                <small className="cell-sub" style={{ display: 'block', color: '#64748b' }}>
                                  {u.parent.roleName || ''}{u.parent.roleName && u.parent.firmName ? ' · ' : ''}{u.parent.firmName || ''}
                                </small>
                              )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                      {renderDetailCells(u)}
                      {isColVisible('status') && (
                        <td>
                          <span className={`status ${u.status}`}>
                            <i />
                            {u.status}
                          </span>
                        </td>
                      )}
                      {isColVisible('lastLogin') && <td>{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</td>}
                      {isColVisible('actions') && (
                        <td className="actions-column">
                          <div className="row-actions">
                            {group !== 'employee' && (
                              <button
                                className="icon-button"
                                onClick={() => setViewingHierarchy(u)}
                                title="View Hierarchy"
                                aria-label={`View Hierarchy for ${u.name || 'user'}`}
                                style={{ color: '#0284c7' }}
                              >
                                <Network size={15} />
                              </button>
                            )}
                            {!u.deletedAt && can('users.update') && (
                              <button
                                className="icon-button edit-action"
                                onClick={() => setEditing(u)}
                                title="Edit user"
                                aria-label={`Edit ${u.name || 'user'}`}
                              >
                                <Pencil />
                              </button>
                            )}
                            {!u.deletedAt && can('users.delete') && (
                              <button
                                className="icon-button delete-action"
                                onClick={() => askDelete(u)}
                                title="Delete user"
                                aria-label={`Delete ${u.name || 'user'}`}
                              >
                                <Trash2 />
                              </button>
                            )}
                            {u.deletedAt && (
                              <>
                                {can('users.delete') && (
                                  <button
                                    className="icon-button"
                                    onClick={() => {
                                      setRestoreError('')
                                      setRestoringUser(u)
                                    }}
                                    title="Restore user"
                                    aria-label={`Restore ${u.name || 'user'}`}
                                    style={{ color: '#16a34a', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}
                                  >
                                    <RotateCcw size={15} />
                                  </button>
                                )}
                                {can('users.delete') && (
                                  <button
                                    className="icon-button delete-action"
                                    onClick={() => {
                                      setPermanentDeleteError('')
                                      setPermanentDeletingUser(u)
                                    }}
                                    title="Permanently delete user & files"
                                    aria-label={`Permanently delete ${u.name || 'user'}`}
                                    style={{ color: '#dc2626', backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                                {!can('users.delete') && <span className="deleted-label">Deleted</span>}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <footer className="pagination" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '12px 16px', background: '#fafbfc', borderTop: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#475569' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0, fontWeight: 500 }}>
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  const newSize = e.target.value
                  setPageSize(newSize)
                  setData((prev) => ({ ...prev, page: 1 }))
                  load(1)
                }}
                style={{
                  height: '30px',
                  padding: '0 8px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1e293b',
                  cursor: 'pointer'
                }}
              >
                <option value="20">20</option>
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="all">All</option>
              </select>
            </label>
            <span style={{ color: '#64748b', fontSize: '12.5px' }}>
              {(data.total || 0) === 0
                ? '0 entries'
                : pageSize === 'all'
                ? `Showing all ${data.total} entries`
                : `Showing ${((data.page - 1) * Number(pageSize)) + 1} to ${Math.min(data.page * Number(pageSize), data.total)} of ${data.total} entries`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className="icon-button"
              disabled={data.page <= 1 || pageSize === 'all'}
              onClick={() => {
                const prevP = data.page - 1
                setData((prev) => ({ ...prev, page: prevP }))
                load(prevP)
              }}
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronLeft />
            </button>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569', minWidth: '70px', textAlign: 'center' }}>
              Page {data.page} of {pageSize === 'all' ? 1 : Math.max(1, Math.ceil((data.total || 0) / Number(pageSize)))}
            </span>
            <button
              type="button"
              className="icon-button"
              disabled={pageSize === 'all' || data.page >= Math.ceil((data.total || 0) / Number(pageSize))}
              onClick={() => {
                const nextP = data.page + 1
                setData((prev) => ({ ...prev, page: nextP }))
                load(nextP)
              }}
              title="Next page"
              aria-label="Next page"
            >
              <ChevronRight />
            </button>
          </div>
        </footer>
      </div>

      {viewingProfile && (
        <Modal
          title={`${viewingProfile.role?.name || 'User'} Profile`}
          subtitle={`Complete profile information for ${viewingProfile.name || 'user'}.`}
          width="920px"
          className="employee-profile-modal"
          onClose={() => setViewingProfile(null)}
        >
          <div className="employee-profile-view">
            <div className="employee-profile-hero">
              <UserAvatar user={viewingProfile} size="large" />
              <div>
                <h3>{viewingProfile.name || 'Unnamed user'}</h3>
                <p style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>{viewingProfile.role?.name || 'User'}</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontWeight: 700,
                      color: viewingProfile.status === 'active' ? '#059669' : '#dc2626',
                      backgroundColor: viewingProfile.status === 'active' ? '#ecfdf5' : '#fef2f2',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      border: `1px solid ${viewingProfile.status === 'active' ? '#a7f3d0' : '#fecaca'}`
                    }}
                  >
                    <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: viewingProfile.status === 'active' ? '#10b981' : '#ef4444' }} />
                    {viewingProfile.status === 'active' ? 'Active' : 'Inactive'}
                  </span>
                </p>
                <small>Reports to: {viewingProfile.parent?.name ? `${viewingProfile.parent.name} (${viewingProfile.parent.roleName || ''})` : '—'}</small>
              </div>
            </div>

            <section className="employee-profile-section">
              <h4>Basic Information</h4>
              <div className="employee-profile-grid">
                <div><span>Email</span><strong>{show(viewingProfile.email)}</strong></div>
                <div><span>Mobile</span><strong>{show(viewingProfile.phone)}</strong></div>
                <div><span>Alternate Mobile</span><strong>{show(detailValue(viewingProfile.personalDetails, 'alternateMobile') || detailValue(viewingProfile.personalDetails, 'alternate_mobile'))}</strong></div>
                <div><span>Username</span><strong>{show(viewingProfile.username)}</strong></div>
                <div><span>Password</span><strong>{privacyMode ? '••••••••' : show(viewingProfile.passwordShow)}</strong></div>
                <div><span>Last Login</span><strong>{viewingProfile.lastLoginAt ? formatDate(viewingProfile.lastLoginAt) : 'Never'}</strong></div>
                <div><span>Verification</span><strong>{verificationBadgeConfig[viewingProfile.verificationStatus]?.label || 'Pending'}</strong></div>
              </div>
            </section>

            {/* Client / Consumer Specific Section */}
            {viewingProfile.role?.code === 'CLIENT' && (
              <section className="employee-profile-section">
                <h4>Consumer & Solar Details</h4>
                <div className="employee-profile-grid">
                  <div><span>Consumer No</span><strong>{show(viewingProfile.consumerNo)}</strong></div>
                  <div><span>Application Number</span><strong>{show(viewingProfile.applicationNumber)}</strong></div>
                  <div><span>Sanctioned Load</span><strong>{show(viewingProfile.sanctionedLoad)}</strong></div>
                  <div><span>Applied Capacity</span><strong>{show(viewingProfile.appliedCapacity)}</strong></div>
                  <div><span>DISCOM</span><strong>{viewingProfile.discomName || lookup('discom', detailValue(viewingProfile.businessDetails, 'discom') || detailValue(viewingProfile.personalDetails, 'discomId'))}</strong></div>
                  <div><span>Installation Date</span><strong>{formatDate(viewingProfile.installationDate)}</strong></div>
                  <div><span>Project Cost</span><strong>{show(viewingProfile.projectCost)}</strong></div>
                  <div><span>Client Status</span><strong>{viewingProfile.conversionStatus === 'client' ? 'Converted' : 'Pending'}</strong></div>
                  <div><span>Lead Owner</span><strong>{viewingProfile.leadOwner?.firmName || viewingProfile.leadOwner?.name || '—'}</strong></div>
                </div>
              </section>
            )}

            {/* Business Details for Stockists & Dealers */}
            {['STATE_DISTRIBUTOR', 'DISTRICT_DISTRIBUTOR', 'DEALER'].includes(viewingProfile.role?.code) && (
              <section className="employee-profile-section">
                <h4>Business & Firm Details</h4>
                <div className="employee-profile-grid">
                  <div><span>Dealer Firm Name</span><strong>{show(detailValue(viewingProfile.businessDetails, 'dealerFirmName') || detailValue(viewingProfile.businessDetails, 'firmName'))}</strong></div>
                  <div><span>GST Number</span><strong>{show(detailValue(viewingProfile.businessDetails, 'gst'))}</strong></div>
                  <div><span>PAN Number</span><strong>{show(detailValue(viewingProfile.personalDetails, 'pan'))}</strong></div>
                  <div><span>Bank Account</span><strong>{show(detailValue(viewingProfile.businessDetails, 'bankAccount') || detailValue(viewingProfile.businessDetails, 'bank_account'))}</strong></div>
                  <div><span>IFSC Code</span><strong>{show(detailValue(viewingProfile.businessDetails, 'ifscCode') || detailValue(viewingProfile.businessDetails, 'ifsc_code'))}</strong></div>
                  <div><span>Branch Name</span><strong>{show(detailValue(viewingProfile.businessDetails, 'branchName') || detailValue(viewingProfile.businessDetails, 'branch_name'))}</strong></div>
                  <div><span>Website</span><strong>{show(detailValue(viewingProfile.businessDetails, 'website'))}</strong></div>
                  <div><span>Product Dealt</span><strong>{show(detailValue(viewingProfile.businessDetails, 'productDealt') || detailValue(viewingProfile.businessDetails, 'product_dealt'))}</strong></div>
                  <div><span>Sales Turnover</span><strong>{show(detailValue(viewingProfile.businessDetails, 'salesTurnover') || detailValue(viewingProfile.businessDetails, 'sales_turnover'))}</strong></div>
                  <div><span>Credit Limit</span><strong>{show(detailValue(viewingProfile.businessDetails, 'creditLimit') || detailValue(viewingProfile.businessDetails, 'credit_limit'))}</strong></div>
                  <div><span>Payment Terms</span><strong>{show(detailValue(viewingProfile.businessDetails, 'paymentTerms') || detailValue(viewingProfile.businessDetails, 'payment_terms'))}</strong></div>
                </div>
              </section>
            )}

            {/* Personal Details */}
            {viewingProfile.role?.code !== 'CLIENT' && (
              <section className="employee-profile-section">
                <h4>Personal Details</h4>
                <div className="employee-profile-grid">
                  <div><span>DOB</span><strong>{formatDate(detailValue(viewingProfile.personalDetails, 'dob'))}</strong></div>
                  <div><span>Gender</span><strong>{lookup('gender', detailValue(viewingProfile.personalDetails, 'gender'))}</strong></div>
                  <div><span>Aadhar</span><strong>{show(detailValue(viewingProfile.personalDetails, 'aadhar'))}</strong></div>
                  <div><span>PAN</span><strong>{show(detailValue(viewingProfile.personalDetails, 'pan'))}</strong></div>
                  {viewingProfile.role?.code === 'EMPLOYEE' && (
                    <>
                      <div><span>Father's Name</span><strong>{show(detailValue(viewingProfile.personalDetails, 'fatherName'))}</strong></div>
                      <div><span>Mother's Name</span><strong>{show(detailValue(viewingProfile.personalDetails, 'motherName'))}</strong></div>
                      <div><span>Marital Status</span><strong>{lookup('marital_status', detailValue(viewingProfile.personalDetails, 'maritalStatus'))}</strong></div>
                      <div><span>Marriage Date</span><strong>{formatDate(detailValue(viewingProfile.personalDetails, 'marriageDate'))}</strong></div>
                      <div><span>Blood Group</span><strong>{lookup('blood_group', detailValue(viewingProfile.personalDetails, 'bloodGroup'))}</strong></div>
                    </>
                  )}
                  <div style={{ gridColumn: 'span 2' }}><span>Address</span><strong>{show(detailValue(viewingProfile.personalDetails, 'address'))}</strong></div>
                </div>
              </section>
            )}

            {/* Employment & Banking Details for Employees, RMs, Installers, Bankers */}
            {['EMPLOYEE', 'RM', 'INSTALLER', 'BANKER'].includes(viewingProfile.role?.code) && (
              <section className="employee-profile-section">
                <h4>Employment & Banking Details</h4>
                <div className="employee-profile-grid">
                  {viewingProfile.role?.code === 'EMPLOYEE' && (
                    <>
                      <div><span>Employee Role</span><strong>{lookup('employee_role', detailValue(viewingProfile.employmentDetails, 'employeeRole'))}</strong></div>
                      <div><span>Emergency Contact</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'emergencyContactPerson'))}</strong></div>
                      <div><span>Emergency Mobile</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'emergencyContactNumber'))}</strong></div>
                      <div><span>PF / ESI</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'pfEsiNumber'))}</strong></div>
                    </>
                  )}
                  {['EMPLOYEE', 'INSTALLER', 'BANKER'].includes(viewingProfile.role?.code) && (
                    <>
                      <div><span>Department</span><strong>{lookup('department', detailValue(viewingProfile.employmentDetails, 'department'))}</strong></div>
                      <div><span>Designation</span><strong>{lookup('designation', detailValue(viewingProfile.employmentDetails, 'designation'))}</strong></div>
                    </>
                  )}
                  {['BANKER', 'INSTALLER'].includes(viewingProfile.role?.code) && (
                    <div><span>Branch Name</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'branchName'))}</strong></div>
                  )}
                  <div><span>Joining Date</span><strong>{formatDate(detailValue(viewingProfile.employmentDetails, 'joiningDate'))}</strong></div>
                  <div><span>Resignation Date</span><strong>{formatDate(detailValue(viewingProfile.employmentDetails, 'resignationDate'))}</strong></div>
                  <div><span>Salary / CTC</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'salaryCtc'))}</strong></div>
                  {viewingProfile.role?.code === 'RM' && (
                    <div><span>Target</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'target'))}</strong></div>
                  )}
                  <div><span>IFSC Code</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'ifscCode'))}</strong></div>
                  <div><span>Bank Account</span><strong>{show(detailValue(viewingProfile.employmentDetails, 'bankAccount'))}</strong></div>
                </div>
              </section>
            )}

            {/* Assigned Geography & Documents */}
            <section className="employee-profile-section">
              <h4>Assigned Geography & Documents</h4>
              <div className="employee-profile-grid">
                <div><span>States</span><strong>{geographyNames(states, viewingProfile.geography?.stateIds) || viewingProfile.stateName || '—'}</strong></div>
                <div><span>Districts</span><strong>{geographyNames(allDistricts.length ? allDistricts : districts, viewingProfile.geography?.districtIds) || viewingProfile.districtName || '—'}</strong></div>
                <div><span>Cities</span><strong>{profileCityNames || (viewingProfile.geography?.cityIds?.length ? viewingProfile.geography.cityIds.join(', ') : '—')}</strong></div>
                <div><span>Profile Photo</span><strong>{viewingProfile.hasPhoto ? 'Available' : '—'}</strong></div>
                <div><span>Documents</span><strong>{viewingProfile.documentCount || '—'}</strong></div>
              </div>
              <div className="profile-document-list">
                {profileDocumentsLoading && <p>Loading documents…</p>}
                {!profileDocumentsLoading && profileDocumentsError && <p className="document-load-error">{profileDocumentsError}</p>}
                {!profileDocumentsLoading && !profileDocumentsError && !profileDocuments.length && <p>No documents saved for this user.</p>}
                {profileDocuments.map((doc) => (
                  <div className="profile-document-row" key={doc.id}>
                    <FileText />
                    <span title={doc.original_name}><strong>{doc.original_name}</strong><small>{doc.category} · {(Number(doc.size_bytes || 0) / 1024).toFixed(1)} KB</small></span>
                    <UserDocumentActions userId={viewingProfile.id} document={doc} />
                  </div>
                ))}
              </div>
            </section>
          </div>
          <footer className="employee-profile-actions">
            <button type="button" className="secondary-button" onClick={() => setViewingProfile(null)}>Close</button>
            {can('users.update') && viewingProfile.role?.code !== 'CLIENT' && (
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setEditing(viewingProfile)
                  setViewingProfile(null)
                }}
              >
                <Pencil />
                Edit Profile
              </button>
            )}
          </footer>
        </Modal>
      )}

      {editing !== undefined && (
        <DetailedUserForm
          user={editing}
          group={group}
          roles={roles}
          parents={parents}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined)
            load(data.page)
            api('/parents').then((p) => setParents(p.items || []))
            window.dispatchEvent(new CustomEvent('duak:users-changed'))
          }}
        />
      )}

      {deleting && (
        <Modal
          title="Delete user?"
          subtitle="This marks the user as deleted. They will lose access immediately."
          onClose={() => !deleteBusy && setDeleting(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon">
              <AlertTriangle />
            </div>
            <div>
              <strong>{deleting.name || 'Unnamed user'}</strong>
              <p>{deleting.email || deleting.phone || 'No contact information'}</p>
              <small style={{ color: '#64748b', display: 'block', marginTop: '3px' }}>
                Role: <strong>{deleting.role?.name || '—'}</strong> {deleting.parent?.name ? `| Parent: ${deleting.parent.name}` : ''}
              </small>
            </div>
          </div>

          {deleteInfoLoading && (
            <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '13px', backgroundColor: '#f8fafc', borderRadius: '8px', margin: '14px 0' }}>
              <div style={{ display: 'inline-block', width: '18px', height: '18px', border: '2px solid #cbd5e1', borderTopColor: '#0284c7', borderRadius: '50%', animation: 'spin 1s linear infinite', verticalAlign: 'middle', marginRight: '8px' }} />
              Checking downline child members…
            </div>
          )}

          {!deleteInfoLoading && deleteInfo?.childCount > 0 && (
            <div style={{ margin: '16px 0', padding: '14px', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', color: '#92400e', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                <AlertTriangle size={16} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
                <span>
                  This user currently has <strong style={{ color: '#b45309' }}>{deleteInfo.childCount} direct child member(s)</strong>.
                </span>
              </div>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#78350f', lineHeight: 1.4 }}>
                To proceed with deletion, select a replacement parent of a <strong>similar or upper role level</strong> (e.g. State Stockist, Admin, etc.) to reassign all direct children.
              </p>

              {deleteInfo.children?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                  {deleteInfo.children.map((c) => (
                    <span
                      key={c.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 600,
                        backgroundColor: '#fef3c7',
                        color: '#92400e',
                        border: '1px solid #fcd34d'
                      }}
                    >
                      {c.name} ({c.role_name || c.role_code})
                    </span>
                  ))}
                </div>
              )}

              <div style={{ marginTop: '8px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#1e293b', marginBottom: '6px' }}>
                  Reassign Children To (Replacement Parent) <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <ParentSelect
                  parents={deleteInfo.eligibleParents || []}
                  value={reassignParentId}
                  onChange={setReassignParentId}
                  currentUserId={deleting.id}
                  placeholder="Select new parent for children..."
                />
              </div>
            </div>
          )}

          {deleteError && <div className="alert error delete-modal-error">{deleteError}</div>}
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Cancel
            </button>
            <button
              className="danger-button"
              onClick={remove}
              disabled={deleteBusy || deleteInfoLoading || (deleteInfo?.childCount > 0 && !reassignParentId)}
            >
              <Trash2 />
              {deleteBusy ? 'Deleting…' : (deleteInfo?.childCount > 0 ? 'Reassign & Delete' : 'Delete')}
            </button>
          </footer>
        </Modal>
      )}

      {reverting && (
        <Modal
          title="Revert Client to Lead?"
          subtitle="This will change client status back to an active lead pipeline record."
          onClose={() => !revertBusy && setReverting(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
              <Undo2 size={24} />
            </div>
            <div>
              <strong>{reverting.name || 'Client'}</strong>
              <p>{reverting.phone || reverting.email || 'No contact info'}</p>
              <small style={{ color: '#64748b', display: 'block', marginTop: '4px' }}>
                Consumer No: {reverting.consumerNo} | Application No: {reverting.applicationNumber}
              </small>
            </div>
          </div>
          {revertError && <div className="alert error delete-modal-error">{revertError}</div>}
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              onClick={() => setReverting(null)}
              disabled={revertBusy}
            >
              Cancel
            </button>
            <button
              className="primary-button"
              onClick={doRevert}
              disabled={revertBusy}
            >
              <Undo2 size={16} />
              {revertBusy ? 'Reverting…' : 'Confirm Revert'}
            </button>
          </footer>
        </Modal>
      )}

      {restoringUser && (
        <Modal
          title="Restore User?"
          subtitle="This will restore the deleted user back to active status in their hierarchy."
          onClose={() => !restoreBusy && setRestoringUser(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon" style={{ backgroundColor: '#dcfce7', color: '#16a34a' }}>
              <RotateCcw size={24} />
            </div>
            <div>
              <strong>{restoringUser.name || 'User'}</strong>
              <p>{restoringUser.email || restoringUser.phone || 'No contact info'}</p>
              <small style={{ color: '#64748b', display: 'block', marginTop: '4px' }}>
                Role: {restoringUser.role?.name || '—'} {restoringUser.parent?.name ? `| Parent: ${restoringUser.parent.name}` : ''}
              </small>
            </div>
          </div>
          {restoreError && <div className="alert error delete-modal-error">{restoreError}</div>}
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              onClick={() => setRestoringUser(null)}
              disabled={restoreBusy}
            >
              Cancel
            </button>
            <button
              className="primary-button"
              onClick={doRestore}
              disabled={restoreBusy}
              style={{ backgroundColor: '#16a34a', borderColor: '#16a34a' }}
            >
              <RotateCcw size={16} />
              {restoreBusy ? 'Restoring…' : 'Restore User'}
            </button>
          </footer>
        </Modal>
      )}

      {permanentDeletingUser && (
        <Modal
          title="Permanently Delete User?"
          subtitle="WARNING: This action is permanent and CANNOT be undone! The user record, profile, and all physical documents/photos will be wiped permanently."
          onClose={() => !permanentDeleteBusy && setPermanentDeletingUser(null)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon" style={{ backgroundColor: '#fee2e2', color: '#dc2626' }}>
              <AlertTriangle size={24} />
            </div>
            <div>
              <strong style={{ color: '#dc2626' }}>{permanentDeletingUser.name || 'User'}</strong>
              <p>{permanentDeletingUser.email || permanentDeletingUser.phone || 'No contact info'}</p>
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#b91c1c', backgroundColor: '#fff1f2', padding: '8px 10px', borderRadius: '6px', border: '1px solid #fecdd3' }}>
                ⚠️ <strong>Irreversible Action:</strong> All database records, profile data, and uploaded document files from disk will be permanently removed.
              </div>
            </div>
          </div>
          {permanentDeleteError && <div className="alert error delete-modal-error">{permanentDeleteError}</div>}
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              onClick={() => setPermanentDeletingUser(null)}
              disabled={permanentDeleteBusy}
            >
              Cancel
            </button>
            <button
              className="danger-button"
              onClick={doPermanentDelete}
              disabled={permanentDeleteBusy}
            >
              <Trash2 size={16} />
              {permanentDeleteBusy ? 'Deleting Permanently…' : 'Permanently Delete'}
            </button>
          </footer>
        </Modal>
      )}

      {viewingHierarchy && (
        <HierarchyTreeModal
          member={viewingHierarchy}
          subjectName={viewingHierarchy?.name}
          onClose={() => setViewingHierarchy(null)}
        />
      )}
      <TableColumnCustomizerModal
        isOpen={showColumnModal}
        onClose={() => setShowColumnModal(false)}
        groupTitle={group === 'client' ? 'Clients' : pageTitle}
        columns={allGroupColumns}
        visibleKeys={visibleColumnKeys}
        onSave={handleSaveColumnPreferences}
        onReset={handleResetColumnPreferences}
        isSaving={savingColumnPrefs}
      />
    </section>
  )
}
