import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Bell, BellRing, CalendarClock, CheckCheck, Clock3, FileCheck2, Phone, RefreshCw, RotateCcw, Search, UserRound, Workflow } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { formatIndianDateTime, parseDate } from '../utils/dateTime'

const knownActions = {
  'lead.created': 'New Lead Created',
  'lead.approved': 'Lead Approved',
  'lead.bulk_verified': 'Lead Approval Completed',
  'lead.rejected': 'Lead Rejected',
  'lead.converted_client': 'Converted to Client',
  'lead.closed': 'Lead Closed',
  'lead.information_updated': 'Lead Information Updated',
  'lead.documents_updated': 'Documents Updated',
  'lead.followup_created': 'Follow-up Added'
}

const actionLabel = (value) =>
  knownActions[value] ||
  String(value || 'Workflow activity')
    .replace(/^lead\./, '')
    .replaceAll('_', ' ')
    .replaceAll('.', ' · ')
    .replace(/\b\w/g, (x) => x.toUpperCase())

const stageLabel = (row) => {
  const stage = row.auditDetails?.stageKey
  if (stage) return String(stage).replaceAll('_', ' ').replace(/\b\w/g, (x) => x.toUpperCase())
  if (row.action === 'lead.created') return 'Lead Approval'
  if (row.action?.includes('document')) return 'Documents'
  if (row.action?.includes('followup')) return 'Follow-up'
  return 'Lead Workflow'
}

const displayDate = (value) => formatIndianDateTime(value)

const normalizeNotification = (r) => {
  const typeStr = String(r.eventKey || r.type || '')
  const isFollowup = typeStr.includes('followup') || r.category === 'followup'
  const category = r.category || (isFollowup ? 'followup' : 'workflow')
  const unread = typeof r.unread === 'boolean' ? r.unread : (typeof r.read === 'boolean' ? !r.read : true)
  const scheduledAt = r.scheduledAt || (isFollowup ? r.timestamp || r.created_at : null)

  let ticketId = r.ticketId
  let ticketNumber = r.ticketNumber
  let ticketSubject = r.ticketSubject
  let ticketPriority = r.ticketPriority
  let customerName = r.customerName || r.lead?.name
  let phone = r.phone || r.lead?.mobile
  let leadId = r.leadId || r.lead?.id

  if (!ticketId && typeStr.startsWith('ticket-followup:')) {
    const parts = typeStr.split(':')
    ticketId = Number(parts[1]) || null
  }

  const notes = r.notes || r.message || ''
  if (!ticketNumber && notes.includes(' · ') && notes.startsWith('TKT-')) {
    const parts = notes.split(' · ')
    ticketNumber = parts[0]?.trim()
    ticketSubject = ticketSubject || parts[1]?.trim()
    if (parts[2] && parts[2].includes('(')) {
      const match = parts[2].match(/^(.*?)\s*\((.*?)\)$/)
      if (match) {
        customerName = customerName || match[1]?.trim()
        phone = phone || match[2]?.trim()
      }
    }
    if (parts[3] && parts[3].toLowerCase().includes('priority:')) {
      ticketPriority = parts[3].split(':')[1]?.trim()
    }
  }

  let isOverdue = false
  if (isFollowup) {
    if (typeStr.includes('overdue') || typeStr.includes('next-day')) {
      isOverdue = true
    } else if (scheduledAt) {
      isOverdue = (parseDate(scheduledAt)?.getTime() || 0) < Date.now()
    }
  }

  return {
    id: r.id,
    eventKey: typeStr || `notif-${r.id}`,
    category,
    title: r.title || (isFollowup ? 'Follow-up Reminder' : 'Workflow Update'),
    notes,
    message: notes,
    unread,
    isOverdue,
    leadId,
    customerName: customerName || (ticketId ? '' : 'Unknown Lead'),
    phone: phone || '',
    applicationNumber: r.applicationNumber,
    consumerNumber: r.consumerNumber,
    leadOwnerName: r.leadOwnerName,
    ticketId,
    ticketNumber,
    ticketSubject,
    ticketPriority: ticketPriority || 'Medium',
    ticketAssigneeName: r.ticketAssigneeName,
    action: r.action || r.title,
    actorName: r.actorName,
    actorRole: r.actorRole,
    auditDetails: r.auditDetails || {},
    scheduledAt,
    createdAt: r.createdAt || r.created_at || r.timestamp,
    url: r.url || (ticketId ? `/tickets?ticketId=${ticketId}` : (leadId ? `/leads/${leadId}/workflow` : null))
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ total: 0, pages: 1 })
  const [summary, setSummary] = useState({ unread: 0, followups: 0, overdue: 0, activity: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [alertEnabled, setAlertEnabled] = useState(true)
  const [preferenceLoading, setPreferenceLoading] = useState(true)
  const [savingPreference, setSavingPreference] = useState(false)

  const load = useCallback(async (spinner = true) => {
    if (spinner) setLoading(true)
    try {
      const q = new URLSearchParams({ tab, filter, page: String(page), pageSize: '15' })
      if (search.trim()) q.set('search', search.trim())

      const [list, counts] = await Promise.all([
        api(`/notifications?${q}`).catch(() => []),
        api('/notifications/summary').catch(() => ({}))
      ])

      if (counts && typeof counts === 'object') {
        setSummary(counts)
      }

      if (Array.isArray(list)) {
        // Fallback or compat flat array
        const allItems = list.map(normalizeNotification)
        const filtered = allItems.filter((item) => {
          if (tab === 'followups' && item.category !== 'followup') return false
          if (tab === 'activity' && item.category !== 'workflow') return false

          if (filter === 'unread' && !item.unread) return false
          if (filter === 'today') {
            const dateStr = item.scheduledAt || item.createdAt
            if (!dateStr) return false
            const d = parseDate(dateStr)
            if (!d) return false
            const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
            const itemIST = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
            if (itemIST !== todayIST) return false
          }
          if (filter === 'upcoming') {
            if (!item.scheduledAt || item.isOverdue) return false
          }
          if (filter === 'overdue' && !item.isOverdue) return false
          if (filter === 'lead' && !item.leadId) return false
          if (filter === 'ticket' && !item.ticketId) return false

          if (search.trim()) {
            const query = search.trim().toLowerCase()
            const haystack = [
              item.title,
              item.notes,
              item.customerName,
              item.phone,
              item.ticketNumber,
              item.ticketSubject,
              item.action,
              item.actorName
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
            if (!haystack.includes(query)) return false
          }
          return true
        })

        const pageSize = 15
        const total = filtered.length
        const pages = Math.max(1, Math.ceil(total / pageSize))
        const paginatedRows = filtered.slice((page - 1) * pageSize, page * pageSize)

        setRows(paginatedRows)
        setPagination({ total, pages, page, pageSize })
      } else if (list && Array.isArray(list.data)) {
        // Paginated object from backend
        setRows(list.data.map(normalizeNotification))
        setPagination(list.pagination || { total: list.data.length, pages: 1 })
      } else {
        setRows([])
        setPagination({ total: 0, pages: 1 })
      }

      setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      if (spinner) setLoading(false)
    }
  }, [tab, filter, page, search])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const refresh = (event) => {
      if (event.detail?.summary) setSummary(event.detail.summary)
      load(false)
    }
    window.addEventListener('duak:notifications-changed', refresh)
    return () => window.removeEventListener('duak:notifications-changed', refresh)
  }, [load])

  useEffect(() => {
    const timer = window.setInterval(() => load(false), 30000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    let active = true
    setPreferenceLoading(true)
    api('/notifications/alert-preferences?scope=self')
      .then((result) => {
        if (active) setAlertEnabled(result.users?.[0]?.alertEnabled !== false)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setPreferenceLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const toggleAlertPreference = async () => {
    const enabled = !alertEnabled
    setSavingPreference(true)
    try {
      await api('/notifications/alert-preferences', { method: 'PUT', body: JSON.stringify({ enabled }) })
      setAlertEnabled(enabled)
    } catch (e) {
      setError(e.message)
    } finally {
      setSavingPreference(false)
    }
  }

  const open = async (row) => {
    if (row.unread) {
      try {
        await api('/notifications/read', { method: 'POST', body: JSON.stringify({ eventKey: row.eventKey, id: row.id }) })
      } catch (_) {}
    }
    navigate(row.url || (row.ticketId ? `/tickets?ticketId=${row.ticketId}` : `/leads/${row.leadId}/workflow`))
  }

  const markAll = async () => {
    await api('/notifications/read-all', { method: 'POST' })
    await load(false)
  }

  // Stat card click handlers
  const handleStatClick = (type) => {
    setPage(1)
    if (type === 'unread') {
      setFilter((prev) => (prev === 'unread' ? 'all' : 'unread'))
    } else if (type === 'followups') {
      setTab('followups')
      setFilter('all')
    } else if (type === 'overdue') {
      setTab('followups')
      setFilter('overdue')
    } else if (type === 'activity') {
      setTab('activity')
      setFilter('all')
    }
  }

  // Sub-filter tabs based on current view
  const filterOptions =
    tab === 'followups'
      ? ['all', 'unread', 'today', 'upcoming', 'overdue', 'lead', 'ticket']
      : tab === 'activity'
        ? ['all', 'unread', 'today', 'lead', 'ticket']
        : ['all', 'unread', 'today', 'overdue', 'lead', 'ticket']

  return (
    <section className="page notifications-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Communication Centre</p>
          <h1>Notifications & Follow-ups</h1>
          <p>Real-time lead reminders and workflow activity across your visible hierarchy.</p>
        </div>
        <div className="notification-heading-actions">
          <div
            className={`notification-popup-toggle ${alertEnabled ? 'enabled' : 'disabled'}`}
            title="Controls popup modal and sound only; notifications will continue to arrive"
          >
            <BellRing />
            <span>
              <b>Popup alerts</b>
              <small>{alertEnabled ? 'Enabled' : 'Disabled'}</small>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={alertEnabled}
              aria-label={`${alertEnabled ? 'Disable' : 'Enable'} popup alerts`}
              className={`settings-switch ${alertEnabled ? 'on' : ''}`}
              disabled={preferenceLoading || savingPreference}
              onClick={toggleAlertPreference}
            >
              <i />
            </button>
          </div>
          <button className="secondary-button" onClick={() => load()}>
            <RefreshCw />Refresh
          </button>
          <button className="primary-button" onClick={markAll} disabled={!summary.unread}>
            <CheckCheck />Mark all read
          </button>
        </div>
      </div>

      {/* Interactive Clickable Stats Cards */}
      <div className="stats-row">
        <div
          className={`stat ${filter === 'unread' ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => handleStatClick('unread')}
          title={filter === 'unread' ? 'Showing unread. Click to show all' : 'Click to filter unread notifications'}
        >
          <span>
            <Bell />
          </span>
          <div>
            <strong>{summary.unread || 0}</strong>
            <small>Unread {filter === 'unread' ? '(Active)' : ''}</small>
          </div>
        </div>

        <div
          className={`stat ${tab === 'followups' && filter !== 'overdue' ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => handleStatClick('followups')}
          title="Click to view pending follow-ups"
        >
          <span className="green">
            <CalendarClock />
          </span>
          <div>
            <strong>{summary.followups || 0}</strong>
            <small>Pending follow-ups {tab === 'followups' && filter !== 'overdue' ? '(Active)' : ''}</small>
          </div>
        </div>

        <div
          className={`stat ${tab === 'followups' && filter === 'overdue' ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => handleStatClick('overdue')}
          title="Click to view overdue follow-ups"
        >
          <span className="notification-overdue-icon">
            <Clock3 />
          </span>
          <div>
            <strong>{summary.overdue || 0}</strong>
            <small>Overdue {tab === 'followups' && filter === 'overdue' ? '(Active)' : ''}</small>
          </div>
        </div>

        <div
          className={`stat ${tab === 'activity' ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => handleStatClick('activity')}
          title="Click to view workflow updates"
        >
          <span>
            <Workflow />
          </span>
          <div>
            <strong>{summary.activity || 0}</strong>
            <small>Workflow updates {tab === 'activity' ? '(Active)' : ''}</small>
          </div>
        </div>
      </div>

      <div className="panel notification-panel">
        <div className="notification-toolbar">
          <div className="notification-tabs">
            <button
              type="button"
              className={`product-tab-btn ${tab === 'all' ? 'active' : ''}`}
              onClick={() => {
                setTab('all')
                setFilter('all')
                setPage(1)
              }}
            >
              <Bell size={14} />
              All Notifications
            </button>
            <button
              type="button"
              className={`product-tab-btn ${tab === 'followups' ? 'active' : ''}`}
              onClick={() => {
                setTab('followups')
                setFilter('all')
                setPage(1)
              }}
            >
              <CalendarClock size={14} />
              Follow-ups {summary.followups ? `(${summary.followups})` : ''}
            </button>
            <button
              type="button"
              className={`product-tab-btn ${tab === 'activity' ? 'active' : ''}`}
              onClick={() => {
                setTab('activity')
                setFilter('all')
                setPage(1)
              }}
            >
              <Workflow size={14} />
              Workflow Activity {summary.activity ? `(${summary.activity})` : ''}
            </button>
          </div>

          <div className="search notification-search">
            <Search />
            <input
              value={search}
              placeholder="Lead name, phone, actor or activity…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {(search || filter !== 'all' || tab !== 'all') && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setSearch('')
                setTab('all')
                setFilter('all')
                setPage(1)
              }}
              title="Reset Filters"
              style={{ height: '36px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="notification-filters">
          {filterOptions.map((x) => (
            <button
              key={x}
              type="button"
              className={`secondary-button ${filter === x ? 'active' : ''}`}
              onClick={() => {
                setFilter(x)
                setPage(1)
              }}
            >
              {x === 'unread' ? `Unread (${summary.unread || 0})` : x}
            </button>
          ))}
        </div>

        {error && <div className="alert error">{error}</div>}

        {loading ? (
          <div className="table-empty">
            <span className="spinner" />Loading notifications…
          </div>
        ) : !rows.length ? (
          <div className="table-empty">
            No {tab === 'followups' ? 'follow-ups' : tab === 'activity' ? 'workflow activity' : 'notifications'} found.
          </div>
        ) : (
          <div className="notification-list">
            {rows.map((row) => (
              <article key={row.eventKey} className={`notification-card ${row.unread ? 'unread' : ''}`}>
                <span className={`notification-type-icon ${row.category === 'followup' ? 'followup' : ''}`}>
                  {row.category === 'followup' ? <Clock3 /> : <FileCheck2 />}
                </span>
                <div className="notification-card-content">
                  <div className="notification-card-title">
                    <strong>
                      {row.category === 'followup'
                        ? row.title || 'Follow-up Reminder'
                        : actionLabel(row.action || row.title)}
                    </strong>
                    {row.unread && <span className="unread-badge">New</span>}
                    {row.isOverdue && <span className="badge overdue" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontSize: '9px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px' }}>Overdue</span>}
                    <span className="notification-time">
                      {displayDate(row.scheduledAt || row.createdAt)}
                    </span>
                  </div>

                  <div className="notification-lead-line">
                    {row.ticketId ? (
                      <>
                        <b>{row.ticketNumber || `Ticket #${row.ticketId}`}</b>
                        <span>{row.ticketSubject || 'Ticket follow-up'}</span>
                        {row.customerName && <span>Client: {row.customerName}</span>}
                        <span>Priority: {row.ticketPriority || 'Medium'}</span>
                      </>
                    ) : (
                      <>
                        <b>{row.customerName || 'Unknown Lead'}</b>
                        {row.leadId && <span>Lead #{row.leadId}</span>}
                        {row.applicationNumber && <span>Application: {row.applicationNumber}</span>}
                      </>
                    )}
                  </div>

                  <div className="notification-meta">
                    <span>
                      <Phone />
                      {row.phone || 'Phone unavailable'}
                    </span>
                    <span>
                      <Workflow />
                      {row.ticketId
                        ? 'Ticket Follow-up'
                        : row.category === 'followup'
                          ? 'Lead Follow-up'
                          : stageLabel(row)}
                    </span>
                    <span>
                      <UserRound />
                      {row.actorName
                        ? `${row.actorName}${row.actorRole ? ` (${row.actorRole})` : ''}`
                        : row.ticketAssigneeName
                          ? `Assigned to: ${row.ticketAssigneeName}`
                          : row.leadOwnerName
                            ? `Owner: ${row.leadOwnerName}`
                            : 'System'}
                    </span>
                  </div>

                  <p>{row.notes || `${actionLabel(row.action)} was completed successfully.`}</p>
                </div>

                <button type="button" className="notification-view-button" onClick={() => open(row)}>
                  {row.ticketId ? 'View Ticket' : 'View Lead'} <ArrowRight />
                </button>
              </article>
            ))}
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="notification-pagination">
            <small>
              Page {page} of {pagination.pages} · {pagination.total} records
            </small>
            <div>
              <button
                className="secondary-button"
                disabled={page <= 1}
                onClick={() => setPage((x) => x - 1)}
              >
                Previous
              </button>
              <button
                className="secondary-button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((x) => x + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
