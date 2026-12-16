import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  ArrowRight,
  UserCheck,
  Building2,
  Phone,
  Mail,
  MapPin,
  X
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from './Modal'

export default function SwitchUserModal({ isOpen, onClose }) {
  if (!isOpen) return null

  const { user: currentUser, impersonateUser } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [roles, setRoles] = useState([])
  const [selectedRoles, setSelectedRoles] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [switchingUserId, setSwitchingUserId] = useState(null)
  const [hasSearched, setHasSearched] = useState(false)
  const searchInputRef = useRef(null)

  // Auto-focus search input and reset state on open
  useEffect(() => {
    if (isOpen) {
      setSearch('')
      setSelectedRoles([])
      setSuggestions([])
      setHasSearched(false)
      setTimeout(() => searchInputRef.current?.focus(), 50)
    }
  }, [isOpen])

  // Load role filters & live autosuggestion search
  useEffect(() => {
    if (!isOpen) return

    const q = search.trim()
    const hasRoleFilter = selectedRoles.length > 0
    const shouldFetchUsers = hasRoleFilter || q.length >= 2

    if (shouldFetchUsers) {
      setLoading(true)
    } else {
      setSuggestions([])
      setLoading(false)
      setHasSearched(false)
    }

    const delay = !shouldFetchUsers || (hasRoleFilter && q.length === 0) ? 0 : 200
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams()
        if (q) params.set('search', q)
        if (hasRoleFilter) params.set('roles', selectedRoles.join(','))

        const res = await api(`/auth/switchable-users?${params.toString()}`)
        if (Array.isArray(res.roles)) {
          setRoles(res.roles)
        }
        if (shouldFetchUsers) {
          const items = (res.users || []).filter(u => u.id !== currentUser?.id)
          setSuggestions(items)
          setHasSearched(true)
        }
      } catch (err) {
        console.error('Autosuggest error:', err)
        if (shouldFetchUsers) setSuggestions([])
      } finally {
        setLoading(false)
      }
    }, delay)

    return () => clearTimeout(timer)
  }, [isOpen, search, selectedRoles, currentUser?.id])

  const toggleRole = (roleCode) => {
    setSelectedRoles((prev) =>
      prev.includes(roleCode)
        ? prev.filter((c) => c !== roleCode)
        : [...prev, roleCode]
    )
  }

  const handleSwitch = async (targetUser) => {
    setSwitchingUserId(targetUser.id)
    try {
      await impersonateUser(targetUser.id)
      onClose()
      navigate('/dashboard')
      window.dispatchEvent(new CustomEvent('duak:auth-changed'))
    } catch (err) {
      alert(err.message || 'Failed to switch user account')
      setSwitchingUserId(null)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Switch User Account"
      width="640px"
    >
      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Role Quick Filter Buttons */}
        {roles.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setSelectedRoles([])}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '999px',
                border: `1px solid ${selectedRoles.length === 0 ? 'var(--blue)' : 'var(--line)'}`,
                background: selectedRoles.length === 0 ? 'var(--blue)' : '#f8fafc',
                color: selectedRoles.length === 0 ? '#ffffff' : '#475569',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s ease'
              }}
            >
              All
            </button>
            {roles.map((role) => {
              const isSelected = selectedRoles.includes(role.code)
              return (
                <button
                  key={role.code}
                  type="button"
                  onClick={() => toggleRole(role.code)}
                  style={{
                    height: '28px',
                    padding: '0 10px',
                    borderRadius: '999px',
                    border: `1px solid ${isSelected ? 'var(--blue)' : 'var(--line)'}`,
                    background: isSelected ? 'var(--blue)' : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#475569',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{role.name}</span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: '999px',
                      background: isSelected ? 'rgba(255, 255, 255, 0.22)' : '#e2e8f0',
                      color: isSelected ? '#ffffff' : '#475569'
                    }}
                  >
                    {role.count}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Search Bar matching Theme */}
        <div style={{ position: 'relative', width: '100%' }}>
          <div
            className="search"
            style={{
              width: '100%',
              height: '42px',
              borderRadius: '9px',
              border: '1px solid var(--line)',
              background: '#ffffff',
              padding: '0 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '9px'
            }}
          >
            <Search size={16} color="#8490a2" style={{ flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search partner by name, mobile number, or unique ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                fontSize: '13px',
                color: '#172033',
                background: 'transparent',
                fontFamily: 'inherit'
              }}
            />
            {loading && (
              <span className="spinner" style={{ width: '14px', height: '14px', flexShrink: 0, color: 'var(--blue)' }} />
            )}
            {search && !loading && (
              <button
                type="button"
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                  padding: 0,
                  color: '#64748b',
                  flexShrink: 0
                }}
                onClick={() => {
                  setSearch('')
                  setSuggestions([])
                  setHasSearched(false)
                  searchInputRef.current?.focus()
                }}
                title="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Results Container / Autosuggestions List */}
        <div style={{ minHeight: '160px', maxHeight: '380px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* 1. Default State: No search or role filter selected */}
          {search.trim().length < 2 && selectedRoles.length === 0 && (
            <div
              style={{
                padding: '36px 16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--muted)'
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  background: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#94a3b8'
                }}
              >
                <UserCheck size={20} />
              </div>
              <div>
                <strong style={{ fontSize: '13px', color: '#253047', display: 'block' }}>
                  Search Hierarchy Partner
                </strong>
                <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: 'var(--muted)', maxWidth: '360px' }}>
                  Type a user name, mobile number, or unique ID, or select role filter buttons above to view users.
                </p>
              </div>
            </div>
          )}

          {/* 2. Loading State */}
          {loading && suggestions.length === 0 && (search.trim().length >= 2 || selectedRoles.length > 0) && (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--muted)', fontSize: '12.5px' }}>
              <span className="spinner" style={{ color: 'var(--blue)' }} /> Searching hierarchy users…
            </div>
          )}

          {/* 3. Empty Results State */}
          {!loading && hasSearched && suggestions.length === 0 && (search.trim().length >= 2 || selectedRoles.length > 0) && (
            <div
              style={{
                padding: '30px 16px',
                textAlign: 'center',
                color: 'var(--muted)',
                background: '#fafbfc',
                borderRadius: '9px',
                border: '1px solid var(--line)'
              }}
            >
              <strong style={{ fontSize: '13px', color: '#374157', display: 'block' }}>
                No partners found
              </strong>
              <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: 'var(--muted)' }}>
                {search.trim()
                  ? `No active user matched "${search}"${selectedRoles.length > 0 ? ' in the selected role(s)' : ''}.`
                  : 'No active users found for the selected role(s).'}
              </p>
            </div>
          )}

          {/* 4. Autosuggestion Matches List */}
          {suggestions.map((u) => {
            const isSwitching = switchingUserId === u.id
            const roleRank = u.role?.rank ?? 4
            const badgeRankClass = roleRank === 0 ? 'rank-0' : roleRank <= 2 ? 'rank-1' : roleRank <= 3 ? 'rank-3' : 'rank-4'

            return (
              <div
                key={u.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--line)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  cursor: isSwitching ? 'wait' : 'pointer',
                  transition: 'all 0.15s ease-in-out',
                  boxShadow: '0 1px 3px rgba(20, 33, 61, 0.02)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#93c5fd'
                  e.currentTarget.style.background = '#f8faff'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--line)'
                  e.currentTarget.style.background = '#ffffff'
                }}
                onClick={() => !isSwitching && handleSwitch(u)}
              >
                {/* Left: Avatar & User Information */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: '#edf4ff',
                      color: 'var(--blue)',
                      fontWeight: 800,
                      fontSize: '13px',
                      fontFamily: '"Manrope", sans-serif',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      border: '1px solid #dbeafe'
                    }}
                  >
                    {u.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '13px', color: '#172033', fontWeight: 700 }}>{u.name}</strong>
                      <span className={`role-badge ${badgeRankClass}`} style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '4px' }}>
                        {u.role?.name || 'User'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#71809d', marginTop: '2px', flexWrap: 'wrap' }}>
                      {u.phone && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Phone size={11} color="#94a3b8" /> {u.phone}
                        </span>
                      )}
                      {u.location && u.location !== '—' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <MapPin size={11} color="#94a3b8" /> {u.location}
                        </span>
                      )}
                      {u.parent && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#505b6d' }}>
                          <Building2 size={11} color="#94a3b8" /> Upline: <b style={{ fontWeight: 600 }}>{u.parent.name}</b>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Switch Action Button */}
                <div style={{ flexShrink: 0 }}>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={isSwitching}
                    style={{
                      height: '30px',
                      padding: '0 11px',
                      fontSize: '11.5px',
                      gap: '5px',
                      borderRadius: '8px',
                      pointerEvents: 'none'
                    }}
                  >
                    {isSwitching ? (
                      <>
                        <span className="spinner" style={{ width: '11px', height: '11px' }} />
                        Switching…
                      </>
                    ) : (
                      <>
                        Switch <ArrowRight size={12} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Modal Footer matching Theme */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
            style={{ height: '32px', padding: '0 14px', fontSize: '12px', borderRadius: '8px' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  )
}
