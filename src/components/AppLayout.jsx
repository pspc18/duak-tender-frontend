import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MapPinned,
  Network,
  Settings,
  Globe2,
  ShieldCheck,
  Store,
  Target,
  LifeBuoy,
  Truck,
  User,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wrench,
  X,
  Package,
  Box,
  LayoutGrid,
  Sun,
  Layers,
  QrCode,
  Users as UsersIcon,
  ShieldAlert,
  FileSearch,
  SearchCheck,
  FileSpreadsheet,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import SwitchUserModal from "./SwitchUserModal";
import ChangePasswordModal from "./ChangePasswordModal";
import { api, getAccessToken, resolveMediaUrl } from "../api/client";
import FollowupReminderModal from "./FollowupReminderModal";
import Modal from "./Modal";
import LeadQuickSearch from "./LeadQuickSearch";
import defaultNotificationSound from "../sound/default.mp3";

const menuIcons = {
  "user-management": UserCog,
  employee: BriefcaseBusiness,
  stockist: Network,
  dealer: Store,
  rm: Users,
  supervisor: UserCheck,
  installer: Wrench,
  "loan-person": Landmark,
  client: User,
  hierarchy: Users,
  roles: ShieldCheck,
  supplier: Truck,
  "lead-management": Target,
  "lead-add": UserPlus,
  "lead-approval": ListChecks,
  "lead-list": ClipboardList,
  "lead-closure": CheckCircle2,
  "find-records": FileSearch,
  "search-check": SearchCheck,
  "file-search": FileSearch,
  "file-spreadsheet": FileSpreadsheet,
  "sync-pm-portal": RefreshCw,
  "refresh-cw": RefreshCw,
  ticket: LifeBuoy,
  settings: Settings,
  "states-served": MapPinned,
  "financial-settings": Landmark,
  "web-settings": Globe2,
  package: Package,
  box: Box,
  grid: LayoutGrid,
  layers: Layers,
  sun: Sun,
  "product-management": Package,
  products: Box,
  "product-categories": LayoutGrid,
  "product-serials": ShieldCheck,
  "shield-check": ShieldCheck,
  "track-serials": QrCode,
  "qr-code": QrCode,
  "billing-management": Landmark,
  billing: Landmark,
  landmark: Landmark,
};

export default function AppLayout() {
  const { user, logout, can, impersonatedBy, exitImpersonation, refreshPermissions } = useAuth();
  const refreshPermissionsRef = useRef(refreshPermissions);
  useEffect(() => { refreshPermissionsRef.current = refreshPermissions; }, [refreshPermissions]);
  const [switchUserModalOpen, setSwitchUserModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const profileDropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }
    if (profileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [profileMenuOpen]);
  const [open, setOpen] = useState(false);
  const [brandLogo, setBrandLogo] = useState(() => {
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem('duak_brand_logo') : null;
    return cached ? resolveMediaUrl(cached) : (resolveMediaUrl('/api/settings/logo') || '/logoduak.png');
  });

  useEffect(() => {
    const handleLogoChanged = (e) => {
      if (e.detail?.logoUrl) {
        const full = resolveMediaUrl(e.detail.logoUrl);
        setBrandLogo(full);
        try { localStorage.setItem('duak_brand_logo', full); } catch (_) {}
      } else {
        const logoUrlWithTs = `${resolveMediaUrl('/api/settings/logo')}?t=${Date.now()}`;
        setBrandLogo(logoUrlWithTs);
        try { localStorage.setItem('duak_brand_logo', logoUrlWithTs); } catch (_) {}
      }
    };
    window.addEventListener('duak:logo-changed', handleLogoChanged);
    return () => window.removeEventListener('duak:logo-changed', handleLogoChanged);
  }, []);
  const [live, setLive] = useState(false);
  const [menus, setMenus] = useState([]);
  const [notificationCount,setNotificationCount]=useState(0);
  const [notificationAlertsEnabled,setNotificationAlertsEnabled]=useState(null);
  const [followupAlerts,setFollowupAlerts]=useState([]);
  const [presence,setPresence]=useState({employees:[],hierarchyMembers:[]});
  const [presenceGroup,setPresenceGroup]=useState(null);
  const [openMenus, setOpenMenus] = useState({});
  const location = useLocation();
  const navigate = useNavigate();
  const notificationAudioRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const seenFollowupAlertsRef = useRef(new Set());
  const playNotificationSoundRef = useRef(null);
  const alertRecoverySinceRef = useRef(Date.now() - 120000);
  const followupAlert = followupAlerts[0] || null;
  const rememberFollowupAlert = useCallback((notification, playSound = true) => {
    if (!notification) return;
    const key = String(notification.eventKey || `${notification.entityType || 'lead'}:${notification.leadId || notification.ticketId || ''}:${notification.stage || ''}:${notification.scheduledAt || notification.title || ''}`);
    if (seenFollowupAlertsRef.current.has(key)) return;
    seenFollowupAlertsRef.current.add(key);
    setFollowupAlerts((current) => [...current, { ...notification, eventKey: key }]);
    if (playSound) playNotificationSoundRef.current?.();
  }, []);
  const closeCurrentFollowupAlert = useCallback(async (markRead = false) => {
    const current = followupAlerts[0];
    setFollowupAlerts((alerts) => alerts.slice(1));
    if (markRead && current?.eventKey) {
      try { await api('/notifications/read', { method: 'POST', body: JSON.stringify({ eventKey: current.eventKey }) }); } catch { /* Alert remains available in the notification centre. */ }
    }
  }, [followupAlerts]);
  useEffect(() => {
    try {
      const audio = new Audio(defaultNotificationSound);
      audio.preload = 'auto';
      notificationAudioRef.current = audio;
    } catch {
      /* Browser environment fallback */
    }
    const unlockAudio = () => {
      if (audioUnlockedRef.current) return;
      if (notificationAudioRef.current) {
        notificationAudioRef.current.play().then(() => {
          notificationAudioRef.current.pause();
          notificationAudioRef.current.currentTime = 0;
          audioUnlockedRef.current = true;
        }).catch(() => {
          audioUnlockedRef.current = true;
        });
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    window.addEventListener('click', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('click', unlockAudio);
    };
  }, []);
  const playNotificationSound = useCallback(() => {
    try {
      if (notificationAudioRef.current) {
        notificationAudioRef.current.currentTime = 0;
        const playPromise = notificationAudioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            const fresh = new Audio(defaultNotificationSound);
            fresh.play().catch(() => {});
          });
        }
      } else {
        const audio = new Audio(defaultNotificationSound);
        audio.play().catch(() => {});
      }
    } catch { /* Audio can be blocked until first browser interaction. */ }
  }, []);
  useEffect(() => { playNotificationSoundRef.current = playNotificationSound; }, [playNotificationSound]);
  useEffect(() => {
    let socket;
    let timer;
    const connect = async () => {
      try {
        const token = getAccessToken();
        if (!token) return;
        const defaultWsUrl = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`;
        socket = new WebSocket(import.meta.env.VITE_WS_URL || defaultWsUrl);
        socket.onopen = () =>
          socket.send(JSON.stringify({ type: "auth", token }));
        socket.onmessage = (event) => {
          const msg = JSON.parse(event.data);
          if (msg.type === "auth.ok") setLive(true);
          if (msg.type === "users.changed")
            window.dispatchEvent(new CustomEvent("duak:users-changed"));
          if (msg.type === "permissions.changed") {
            // Auth-critical updates refresh the session directly so they do
            // not depend on DOM event timing or component listener order.
            refreshPermissionsRef.current?.(msg.userId);
          }
          if (msg.type === "leads.changed")
            { window.dispatchEvent(new CustomEvent("duak:leads-changed")); window.dispatchEvent(new CustomEvent("duak:notifications-changed")); }
          if (msg.type === "notifications.changed") {
            const newCount = msg.summary ? Number(msg.summary.unread || 0) : (msg.unreadCount !== undefined ? Number(msg.unreadCount || 0) : null);
            if (newCount !== null) {
              setNotificationCount((prev) => {
                if (newCount > prev) playNotificationSoundRef.current?.();
                return newCount;
              });
            }
            window.dispatchEvent(new CustomEvent("duak:notifications-changed", { detail: { summary: msg.summary || null } }));
          }
          if (msg.type === "notification.preferences.changed") {
            alertRecoverySinceRef.current = Date.now();
            setNotificationAlertsEnabled(Boolean(msg.alertEnabled));
            if (!msg.alertEnabled) setFollowupAlerts([]);
          }
          if (msg.type === "presence.changed") window.dispatchEvent(new CustomEvent("duak:presence-changed"));
          if (msg.type === "notification.alert") {
            if (msg.summary) setNotificationCount(Number(msg.summary.unread || 0));
            else if (msg.unreadCount !== undefined) setNotificationCount(Number(msg.unreadCount || 0));
            rememberFollowupAlert(msg.notification, true);
            window.dispatchEvent(new CustomEvent("duak:notifications-changed", { detail: { summary: msg.summary || null } }));
          }
          if (msg.type === "tickets.changed")
            window.dispatchEvent(new CustomEvent("duak:tickets-changed"));
          if (msg.type === "settings.changed")
            window.dispatchEvent(new CustomEvent("duak:settings-changed"));
        };
        socket.onclose = () => {
          setLive(false);
          timer = setTimeout(connect, 5000);
        };
      } catch {
        timer = setTimeout(connect, 5000);
      }
    };
    connect();
    return () => {
      clearTimeout(timer);
      socket?.close();
    };
  }, [playNotificationSound, rememberFollowupAlert]);
  const recoverUnreadFollowupAlert = useCallback(async () => {
    if (notificationAlertsEnabled !== true) return;
    try {
      const response = await api('/notifications?tab=followups&filter=all&page=1&pageSize=5');
      const alerts = (response.data || []).filter((row) => row.unread && new Date(row.createdAt).getTime() >= alertRecoverySinceRef.current);
      alerts.reverse().forEach((row) => rememberFollowupAlert({
        eventKey: row.eventKey,
        title: row.title,
        message: row.notes,
        leadId: row.leadId,
        ticketId: row.ticketId,
        url: row.url,
        scheduledAt: row.scheduledAt,
        createdAt: row.createdAt,
        entityType: row.ticketId ? 'ticket' : 'lead',
      }, false));
    } catch { /* WebSocket remains the primary real-time transport. */ }
  }, [rememberFollowupAlert, notificationAlertsEnabled]);
  useEffect(() => {
    let active=true;
    api('/notifications/alert-preferences?scope=self').then((response)=>{
      if(active){const enabled=response.users?.[0]?.alertEnabled !== false;if(!enabled)alertRecoverySinceRef.current=Date.now();setNotificationAlertsEnabled(enabled);}
    }).catch(()=>{if(active)setNotificationAlertsEnabled(true)});
    return()=>{active=false};
  }, [user?.id]);
  useEffect(() => {
    recoverUnreadFollowupAlert();
    const timer = window.setInterval(recoverUnreadFollowupAlert, 30000);
    return () => window.clearInterval(timer);
  }, [recoverUnreadFollowupAlert, user?.id]);
  const loadNotificationCount=useCallback(()=>api('/notifications/summary').then(x=>setNotificationCount(Number(x.unread||0))).catch(()=>{}),[]);
  useEffect(()=>{loadNotificationCount();window.addEventListener('duak:notifications-changed',loadNotificationCount);return()=>window.removeEventListener('duak:notifications-changed',loadNotificationCount)},[loadNotificationCount,user?.id]);
  const loadPresence=useCallback(()=>{if(user?.role?.code!=='ADMIN')return;api('/users/online-presence').then(setPresence).catch(()=>{})},[user?.role?.code]);
  useEffect(()=>{loadPresence();window.addEventListener('duak:presence-changed',loadPresence);return()=>window.removeEventListener('duak:presence-changed',loadPresence)},[loadPresence]);
  const loadMenus = useCallback(async () => {
    try {
      const data = await api("/navigation");
      const isAdminOrAdminEmployee = user?.role?.code === 'ADMIN' || (user?.role?.code === 'EMPLOYEE' && Boolean(user?.hasGlobalScope || user?.isGlobalScope));
      const filterMenus = (items) => {
        return (items || [])
          .filter((item) => {
            const label = (item.label || "").toLowerCase();
            const route = (item.route || "").toLowerCase();
            const code = (item.code || "").toUpperCase();

            if (
              code === "LOAN_PERSON" ||
              item.id === 106 ||
              route.includes("group=loan-person") ||
              label === "loan person"
            ) {
              return false;
            }

            if (!isAdminOrAdminEmployee) {
              if (
                code === "FIND_RECORDS" ||
                code === "SYNC_PM_PORTAL" ||
                code === "UPDATE_LEAD_DATA" ||
                code === "IMPORT_LEADS_EXCEL" ||
                item.id === 208 ||
                route.includes("import-excel") ||
                item.id === 205 ||
                item.id === 206 ||
                item.id === 207 ||
                route.includes("find-records") ||
                route.includes("sync-pm-portal") ||
                route.includes("update-data") ||
                label.includes("find/create records") ||
                label.includes("sync leads with pm portal") ||
                label === "update data"
              ) {
                return false;
              }
            }

            return true;
          })
          .map((item) => ({
            ...item,
            children: item.children ? filterMenus(item.children) : [],
          }));
      };
      setMenus(filterMenus(data.items || []));
    } catch {
      setMenus([]);
    }
  }, [user?.role?.code, user?.hasGlobalScope, user?.isGlobalScope]);

  useEffect(() => {
    loadMenus();
    window.addEventListener("duak:auth-changed", loadMenus);
    return () => window.removeEventListener("duak:auth-changed", loadMenus);
  }, [loadMenus, user?.id]);
  useEffect(() => setOpen(false), [location.pathname]);
  const currentRoute = `${location.pathname}${location.search}`;
  const isAdminOrImpersonated = user.role?.code === 'ADMIN' || Boolean(impersonatedBy);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', width: '100%' }}>
      {/* Top Persistent Impersonation Header Bar */}
      {impersonatedBy && (
        <div
          style={{
            background: 'linear-gradient(90deg, #b45309 0%, #d97706 100%)',
            color: '#ffffff',
            padding: '0 20px',
            height: '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.12)',
            zIndex: 1100,
            position: 'sticky',
            top: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <ShieldAlert size={17} color="#fef08a" />
            <span>
              You are currently viewing as: <strong style={{ color: '#fef08a' }}>{user.name}</strong> ({user.role?.name || 'User'} {user.phone ? `· ${user.phone}` : ''})
            </span>
            <span
              style={{
                background: 'rgba(0,0,0,0.22)',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '10.5px',
                color: '#fed7aa'
              }}
            >
              Impersonated by Admin ({impersonatedBy.name})
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              style={{
                background: '#ffffff',
                color: '#b45309',
                border: 'none',
                borderRadius: '4px',
                padding: '4px 12px',
                fontWeight: 700,
                fontSize: '11.5px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
              }}
              onClick={async () => {
                await exitImpersonation();
                navigate('/dashboard');
              }}
            >
              <LogOut size={13} /> Return to Admin Dashboard
            </button>
          </div>
        </div>
      )}

      <div className="app-shell" style={{ flex: 1 }}>
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        style={impersonatedBy ? { top: '38px', height: 'calc(100vh - 38px)' } : undefined}
      >
        <div className="brand" style={{ display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
          <Link to="/dashboard" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%" }}>
            <img
              src={brandLogo}
              alt="Duak Energy"
              style={{ height: "42px", maxWidth: "185px", objectFit: "contain" }}
              onError={(e) => {
                const fallbackApi = resolveMediaUrl('/api/settings/logo');
                if (e.currentTarget.src !== fallbackApi && e.currentTarget.src !== `${fallbackApi}?t=0`) {
                  e.currentTarget.src = `${fallbackApi}?t=0`;
                } else if (e.currentTarget.src !== window.location.origin + '/logoduak.png') {
                  e.currentTarget.src = '/logoduak.png';
                }
              }}
            />
          </Link>
          <button
            className="icon-button close-nav"
            onClick={() => setOpen(false)}
            style={{ position: "absolute", right: "0" }}
          >
            <X />
          </button>
        </div>
        <nav>
          <p className="nav-label">Workspace</p>
          {can("dashboard.view") && (
            <NavLink to="/dashboard">
              <LayoutDashboard />
              Dashboard
            </NavLink>
          )}
          {menus.map((menu) => {
            const ParentIcon = menuIcons[menu.icon] || UserCog;
            const hasChildren = Array.isArray(menu.children) && menu.children.length > 0;
            const expanded = openMenus[menu.id] ?? true;

            if (!hasChildren) {
              if (!menu.route) return null;
              return (
                <NavLink
                  key={menu.id}
                  to={menu.route}
                  className={({ isActive }) => (isActive ? "active" : "")}
                  title={`Menu ID: ${menu.id}`}
                >
                  <ParentIcon />
                  <span>{menu.label}</span>
                </NavLink>
              );
            }

            return (
              <div className="nav-group" key={menu.id}>
                <button
                  type="button"
                  className={`nav-parent ${menu.children?.some((item) => currentRoute === item.route) ? "current" : ""}`}
                  onClick={() =>
                    setOpenMenus((value) => ({
                      ...value,
                      [menu.id]: !expanded,
                    }))
                  }
                >
                  <ParentIcon />
                  <span>{menu.label}</span>
                  <ChevronDown className={expanded ? "rotated" : ""} />
                </button>
                {expanded && (
                  <div className="nav-children">
                    {menu.children.map((item) => {
                      const Icon = menuIcons[item.icon] || User;
                      return (
                        <Link
                          className={
                            currentRoute === item.route ? "active" : ""
                          }
                          aria-current={
                            currentRoute === item.route ? "page" : undefined
                          }
                          key={item.id}
                          to={item.route}
                          title={`Menu ID: ${item.id}`}
                        >
                          <Icon />
                          <span>{item.label}</span>
                          <small>#{item.id}</small>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">
            {(user.name || "?")
              .split(" ")
              .map((x) => x[0])
              .slice(0, 2)
              .join("")}
          </div>
          <div>
            <strong>{user.name}</strong>
            <small>{user.role.name}</small>
          </div>
          <button className="icon-button" title="Log out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      {open && (
        <button
          className="nav-backdrop"
          style={impersonatedBy ? { top: '38px', height: 'calc(100vh - 38px)' } : undefined}
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        />
      )}
      <main className="main">
        <header className="topbar">
          <button
            className="icon-button menu-button"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <div className="live-status">
            <i className={live ? "online" : ""} />
            {live ? "Live" : "Connecting"}
          </div>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "10px" }}>
            {can("leads.view") && <LeadQuickSearch />}
            <div className="top-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {user.role?.code==='ADMIN'&&<>
                <button type="button" className="secondary-button" onClick={()=>setPresenceGroup('employees')} title="View online employees" style={{height:32,padding:'0 9px',fontSize:10.5,gap:5}}><BriefcaseBusiness size={13} color="#2563eb"/><span>Employees</span><b style={{minWidth:17,height:17,padding:'0 4px',borderRadius:9,display:'grid',placeItems:'center',background:'#2563eb',color:'#fff',fontSize:9}}>{presence.employees?.length||0}</b></button>
                <button type="button" className="secondary-button" onClick={()=>setPresenceGroup('hierarchyMembers')} title="View online hierarchy users" style={{height:32,padding:'0 9px',fontSize:10.5,gap:5}}><Network size={13} color="#059669"/><span>Users</span><b style={{minWidth:17,height:17,padding:'0 4px',borderRadius:9,display:'grid',placeItems:'center',background:'#059669',color:'#fff',fontSize:9}}>{presence.hierarchyMembers?.length||0}</b></button>
              </>}
              {(user.role?.code === 'ADMIN' || Boolean(impersonatedBy)) && (
                <button
                  type="button"
                  className="secondary-button"
                  style={{
                    height: '32px',
                    padding: '0 10px',
                    fontSize: '11.5px',
                    gap: '5px',
                    border: impersonatedBy ? '1px solid #fcd34d' : '1px solid #cbd5e1',
                    background: impersonatedBy ? '#fffbeb' : '#ffffff',
                    color: impersonatedBy ? '#b45309' : '#1e293b',
                    fontWeight: 600
                  }}
                  onClick={() => setSwitchUserModalOpen(true)}
                  title="Switch to Downline Hierarchy User Account"
                >
                  <UsersIcon size={14} color={impersonatedBy ? '#b45309' : 'var(--blue)'} />
                  <span>Switch User</span>
                </button>
              )}
              <button className="icon-button" onClick={()=>navigate('/notifications')} title="Notifications" style={{position:'relative'}}>
                <Bell size={19} />
                {notificationCount>0&&<span style={{position:'absolute',top:-5,right:-5,minWidth:16,height:16,padding:'0 4px',borderRadius:8,display:'grid',placeItems:'center',background:'#dc2626',color:'#fff',fontSize:9,fontWeight:800,border:'2px solid #fff'}}>{notificationCount>99?'99+':notificationCount}</span>}
              </button>
              <div ref={profileDropdownRef} style={{ position: "relative" }}>
                <button
                  type="button"
                  className={`profile-button ${profileMenuOpen ? "active" : ""}`}
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                  style={{
                    cursor: "pointer",
                    padding: "4px 8px 4px 6px",
                    borderRadius: "6px",
                    transition: "background 0.15s ease",
                    background: profileMenuOpen ? "#f1f5f9" : "transparent",
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    border: "none",
                  }}
                >
                  <span className="avatar small">{user.name?.[0] || "?"}</span>
                  <span style={{ fontWeight: 700, color: "#1e293b", fontSize: "12px" }}>{user.name}</span>
                  <ChevronDown
                    size={14}
                    style={{
                      transition: "transform 0.2s ease",
                      transform: profileMenuOpen ? "rotate(180deg)" : "rotate(0deg)",
                      color: "#64748b",
                    }}
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    className="profile-dropdown-menu"
                    style={{
                      position: "absolute",
                      top: "calc(100% + 8px)",
                      right: 0,
                      width: "235px",
                      background: "#ffffff",
                      borderRadius: "8px",
                      boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.15), 0 8px 10px -6px rgba(15, 23, 42, 0.1)",
                      border: "1px solid #e2e8f0",
                      padding: "6px",
                      zIndex: 1050,
                      display: "flex",
                      flexDirection: "column",
                      gap: "2px",
                      animation: "fadeInDropdown 0.15s ease-out",
                    }}
                  >
                    {/* User Profile Card Header */}
                    <div
                      style={{
                        padding: "8px 10px 10px",
                        borderBottom: "1px solid #f1f5f9",
                        marginBottom: "4px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                        <span
                          className="avatar"
                          style={{
                            width: "32px",
                            height: "32px",
                            fontSize: "12.5px",
                            fontWeight: 800,
                            borderRadius: "50%",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            display: "grid",
                            placeItems: "center",
                            flexShrink: 0,
                          }}
                        >
                          {user.name?.[0] || "?"}
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong
                            style={{
                              display: "block",
                              fontSize: "12.5px",
                              fontWeight: 700,
                              color: "#0f172a",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={user.name}
                          >
                            {user.name}
                          </strong>
                          <span
                            style={{
                              display: "inline-block",
                              marginTop: "2px",
                              fontSize: "9px",
                              fontWeight: 700,
                              color: "#0e62ab",
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              padding: "1px 5px",
                              borderRadius: "4px",
                              textTransform: "uppercase",
                              letterSpacing: "0.3px",
                            }}
                          >
                            {user.role?.name || user.role_name || user.role?.code || "User"}
                          </span>
                        </div>
                      </div>
                      {(user.phone || user.email) && (
                        <div
                          style={{
                            marginTop: "6px",
                            fontSize: "10.5px",
                            color: "#64748b",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {user.phone || user.email}
                        </div>
                      )}
                    </div>

                    {/* Change Password Option */}
                    <button
                      type="button"
                      className="profile-menu-item"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setChangePasswordModalOpen(true);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "6px",
                        border: "none",
                        background: "transparent",
                        color: "#1e293b",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "background 0.15s ease, color 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#f1f5f9";
                        e.currentTarget.style.color = "#0e62ab";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "transparent";
                        e.currentTarget.style.color = "#1e293b";
                      }}
                    >
                      <KeyRound size={14} style={{ color: "#0e62ab", flexShrink: 0 }} />
                      <span>Change Password</span>
                    </button>

                    {/* Exit Impersonation Option (if active) */}
                    {impersonatedBy && (
                      <button
                        type="button"
                        className="profile-menu-item"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          exitImpersonation();
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "9px",
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: "6px",
                          border: "none",
                          background: "transparent",
                          color: "#b45309",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "background 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#fffbeb";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "transparent";
                        }}
                      >
                        <LogOut size={14} style={{ color: "#b45309", flexShrink: 0 }} />
                        <span>Return to Admin</span>
                      </button>
                    )}

                    <div style={{ height: "1px", background: "#f1f5f9", margin: "3px 0" }} />

                    {/* Logout Option */}
                    <button
                      type="button"
                      className="profile-menu-item"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "6px",
                        border: "none",
                        background: "transparent",
                        color: "#dc2626",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#fef2f2";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "transparent";
                      }}
                    >
                      <LogOut size={14} style={{ color: "#dc2626", flexShrink: 0 }} />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
      {/* GLOBAL SWITCH USER HIERARCHY MODAL */}
      {switchUserModalOpen && (
        <SwitchUserModal
          isOpen={switchUserModalOpen}
          onClose={() => setSwitchUserModalOpen(false)}
        />
      )}
      {/* CHANGE PASSWORD MODAL */}
      {changePasswordModalOpen && (
        <ChangePasswordModal
          isOpen={changePasswordModalOpen}
          onClose={() => setChangePasswordModalOpen(false)}
        />
      )}
      {followupAlert&&<FollowupReminderModal reminder={followupAlert} onClose={()=>closeCurrentFollowupAlert(true)} onOpen={()=>{const target=followupAlert.url||(followupAlert.ticketId?'/tickets':`/leads/${followupAlert.leadId}/workflow`);closeCurrentFollowupAlert(true);navigate(target)}}/>}
      {presenceGroup&&(()=>{const members=presence[presenceGroup]||[],employeeGroup=presenceGroup==='employees';return <Modal className="presence-modal" title={employeeGroup?'Online Employees':'Online Hierarchy Users'} subtitle={`${members.length} ${members.length===1?'user is':'users are'} currently online`} onClose={()=>setPresenceGroup(null)} width="620px"><div className="presence-modal-list">{members.length===0?<div className="table-empty">No {employeeGroup?'employees':'hierarchy users'} are online right now.</div>:<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(255px,1fr))',gap:8}}>{members.map(member=><div key={member.id} style={{display:'grid',gridTemplateColumns:'38px minmax(0,1fr)',gap:10,alignItems:'center',padding:'10px 11px',border:'1px solid var(--line)',borderRadius:7,background:'#fff'}}><span style={{width:36,height:36,borderRadius:'50%',display:'grid',placeItems:'center',background:employeeGroup?'#eff6ff':'#ecfdf5',color:employeeGroup?'#1d4ed8':'#047857',fontWeight:800,position:'relative'}}>{member.name?.[0]||'?'}<i style={{position:'absolute',right:0,bottom:0,width:10,height:10,borderRadius:'50%',background:'#22c55e',border:'2px solid #fff'}}/></span><span style={{minWidth:0}}><strong title={member.name} style={{display:'block',fontSize:12,color:'#172033',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{member.name}</strong><small style={{display:'block',fontSize:10,color:'var(--muted)',marginTop:2}}>{member.roleName}</small><small style={{display:'block',fontSize:10.5,color:'#475569',marginTop:2}}>{member.phone||member.email||'Contact unavailable'}</small></span></div>)}</div>}</div><footer className="modal-actions presence-modal-actions"><button type="button" className="secondary-button" onClick={()=>setPresenceGroup(null)}>Close</button></footer></Modal>})()}
    </div>
  );
}
