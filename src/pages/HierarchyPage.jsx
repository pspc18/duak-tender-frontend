import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronRight,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Users,
  Crown,
  Network,
  Store,
  UserCheck,
  BriefcaseBusiness,
  Wrench,
  ShieldCheck,
  User,
  Sparkles,
  Layers,
  Filter,
  X,
  Copy,
  Check,
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'

// Distinct visual palette & icon for each role in the solar hierarchy
const getRoleTheme = (roleCode) => {
  const code = String(roleCode || "").toUpperCase();
  switch (code) {
    case "ADMIN":
      return {
        bg: "#fbf9ff",
        border: "#d8b4fe",
        text: "#6b21a8",
        badgeBg: "#7c3aed",
        avatarBg: "#6d28d9",
        icon: Crown,
        label: "Admin",
      };
    case "STATE_DISTRIBUTOR":
      return {
        bg: "#fffbeb",
        border: "#fde68a",
        text: "#92400e",
        badgeBg: "#d97706",
        avatarBg: "#b45309",
        icon: Network,
        label: "State Circle",
      };
    case "DISTRICT_DISTRIBUTOR":
      return {
        bg: "#f0f9ff",
        border: "#bae6fd",
        text: "#075985",
        badgeBg: "#0284c7",
        avatarBg: "#0369a1",
        icon: Building2,
        label: "District Circle",
      };
    case "DEALER":
      return {
        bg: "#f0fdf4",
        border: "#bbf7d0",
        text: "#166534",
        badgeBg: "#16a34a",
        avatarBg: "#15803d",
        icon: Store,
        label: "Division",
      };
    case "RM":
      return {
        bg: "#f0fdfa",
        border: "#99f6e4",
        text: "#115e59",
        badgeBg: "#0d9488",
        avatarBg: "#0f766e",
        icon: UserCheck,
        label: "Sub Division",
      };
    case "SUPERVISOR":
      return {
        bg: "#f5f3ff",
        border: "#ddd6fe",
        text: "#5b21b6",
        badgeBg: "#7c3aed",
        avatarBg: "#6d28d9",
        icon: UserCheck,
        label: "Feeder",
      };
    case "EMPLOYEE":
      return {
        bg: "#f8fafc",
        border: "#cbd5e1",
        text: "#334155",
        badgeBg: "#475569",
        avatarBg: "#334155",
        icon: BriefcaseBusiness,
        label: "Employee",
      };
    case "INSTALLER":
      return {
        bg: "#fff7ed",
        border: "#fed7aa",
        text: "#c2410c",
        badgeBg: "#ea580c",
        avatarBg: "#c2410c",
        icon: Wrench,
        label: "Installer",
      };
    case "BANKER":
      return {
        bg: "#eef2ff",
        border: "#c7d2fe",
        text: "#3730a3",
        badgeBg: "#4f46e5",
        avatarBg: "#4338ca",
        icon: ShieldCheck,
        label: "Banker",
      };
    case "CLIENT":
    default:
      return {
        bg: "#ffffff",
        border: "#e2e8f0",
        text: "#334155",
        badgeBg: "#64748b",
        avatarBg: "#64748b",
        icon: User,
        label: "Client",
      };
  }
};

export default function HierarchyPage() {
  useEffect(() => {
    document.title = "Hierarchy Chain | Duak Energy Pvt Ltd";
  }, []);

  const { user: authUser } = useAuth()
  const [hierarchyData, setHierarchyData] = useState({ chain: [], downline: [], stats: null })
  const [expandedTreeNodes, setExpandedTreeNodes] = useState({})
  const [treeSearch, setTreeSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all') // 'all' | 'distributors' | 'dealers' | 'clients'
  const [depthPreset, setDepthPreset] = useState('all') // 'all' | 'distributors' | 'dealers'
  const [copiedId, setCopiedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const copyText = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text));
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const load = useCallback(async () => {
    if (!authUser?.id) return
    setLoading(true)
    setError('')
    try {
      const data = await api(`/users/${authUser.id}/hierarchy-chain`)
      setHierarchyData({
        chain: Array.isArray(data?.chain) ? data.chain : [],
        downline: Array.isArray(data?.downline) ? data.downline : [],
        stats: data?.stats || null
      })
    } catch (e) {
      setError(e.message || 'Failed to load hierarchy')
    } finally {
      setLoading(false)
    }
  }, [authUser?.id])

  useEffect(() => {
    load()
    window.addEventListener('duak:users-changed', load)
    return () => window.removeEventListener('duak:users-changed', load)
  }, [load])

  // Assemble connected root tree
  const chain = hierarchyData.chain || []
  const downline = hierarchyData.downline || []

  let rootNode = null
  if (chain.length > 0) {
    rootNode = { ...chain[0], children: [] }
    let curr = rootNode
    for (let i = 1; i < chain.length; i++) {
      const nextAnc = { ...chain[i], children: [] }
      curr.children = [nextAnc]
      curr = nextAnc
    }
    curr.children = downline
  } else if (authUser) {
    rootNode = { ...authUser, children: downline }
  }

  // Accurate counts for all roles present across entire tree
  const roleCounts = useMemo(() => {
    const counts = {
      total: 0,
      distributors: 0,
      dealers: 0,
      rms: 0,
      supervisors: 0,
      installers: 0,
      bankers: 0,
      employees: 0,
      clients: 0,
    };
    const countNodes = (node) => {
      if (!node) return;
      const code = String(node.role?.code || "").toUpperCase();
      if (code === "BANKER") return;
      counts.total += 1;
      if (code === "CLIENT") {
        counts.clients += 1;
      } else if (code === "DEALER") {
        counts.dealers += 1;
      } else if (code.includes("DISTRIBUTOR")) {
        counts.distributors += 1;
      } else if (code === "RM") {
        counts.rms += 1;
      } else if (code === "SUPERVISOR") {
        counts.supervisors += 1;
      } else if (code === "INSTALLER") {
        counts.installers += 1;
      } else if (code === "BANKER") {
        counts.bankers += 1;
      } else if (code === "EMPLOYEE") {
        counts.employees += 1;
      }
      (node.children || []).forEach(countNodes);
    };
    if (rootNode) countNodes(rootNode);
    return counts;
  }, [rootNode]);

  // Generic depth preset expander: reveals nodes up to targetRoleKey and collapses downlines beyond it
  const expandUpToRole = (targetKey) => {
    setDepthPreset(targetKey);
    const newExp = {};

    if (targetKey === "all") {
      setExpandedTreeNodes({});
      return;
    }

    if (targetKey === "collapsed") {
      const visit = (node) => {
        if (node?.children?.length) {
          newExp[node.id] = false;
          node.children.forEach(visit);
        }
      };
      visit(rootNode);
      setExpandedTreeNodes(newExp);
      return;
    }

    const isTargetRole = (node) => {
      const code = String(node.role?.code || "").toUpperCase();
      if (targetKey === "distributors") return code.includes("DISTRIBUTOR");
      if (targetKey === "dealers") return code === "DEALER";
      if (targetKey === "rms") return code === "RM";
      if (targetKey === "supervisors") return code === "SUPERVISOR";
      if (targetKey === "installers") return code === "INSTALLER";
      if (targetKey === "bankers") return code === "BANKER";
      if (targetKey === "employees") return code === "EMPLOYEE";
      return false;
    };

    const targetRankMap = {
      distributors: 2,
      dealers: 3,
      rms: 4,
      supervisors: 4,
      installers: 5,
      bankers: 5,
      employees: 5,
    };
    const targetRank = targetRankMap[targetKey] || 3;

    const getRank = (node) => {
      const code = String(node.role?.code || "").toUpperCase();
      if (code === "ADMIN") return 0;
      if (code === "STATE_DISTRIBUTOR") return 1;
      if (code === "DISTRICT_DISTRIBUTOR") return 2;
      if (code === "DEALER") return 3;
      if (code === "RM" || code === "SUPERVISOR") return 4;
      if (code === "INSTALLER" || code === "BANKER" || code === "EMPLOYEE") return 5;
      return 6;
    };

    const hasTargetInSubtree = (node) => {
      if (!node) return false;
      if (isTargetRole(node)) return true;
      return (node.children || []).some(hasTargetInSubtree);
    };

    const visit = (node) => {
      if (!node) return;
      const isTarget = isTargetRole(node);
      const nodeRank = getRank(node);

      if (isTarget) {
        // Target role reached: visible, but its downline is collapsed
        newExp[node.id] = false;
        const collapseChildren = (sub) => {
          newExp[sub.id] = false;
          (sub.children || []).forEach(collapseChildren);
        };
        (node.children || []).forEach(collapseChildren);
      } else if (hasTargetInSubtree(node) || nodeRank < targetRank) {
        // Ancestor of target or higher rank in hierarchy: expand to reveal down to target
        newExp[node.id] = true;
        (node.children || []).forEach(visit);
      } else {
        // Parallel branch at or below target rank without target: collapse
        newExp[node.id] = false;
        const collapseChildren = (sub) => {
          newExp[sub.id] = false;
          (sub.children || []).forEach(collapseChildren);
        };
        (node.children || []).forEach(collapseChildren);
      }
    };

    visit(rootNode);
    setExpandedTreeNodes(newExp);
  };

  const collapseAll = () => expandUpToRole("collapsed");
  const expandAll = () => expandUpToRole("all");

  // Node filtering by role
  const matchesFilter = (node) => {
    const code = String(node.role?.code || "").toUpperCase();
    if (code === "BANKER") return false;
    if (roleFilter === "all") return true;

    if (roleFilter === "distributors") {
      return code.includes("DISTRIBUTOR") || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "dealers") {
      return code === "DEALER" || code.includes("DISTRIBUTOR") || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "rms") {
      return code === "RM" || code === "DEALER" || code.includes("DISTRIBUTOR") || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "supervisors") {
      return code === "SUPERVISOR" || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "installers") {
      return code === "INSTALLER" || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "bankers") {
      return code === "BANKER" || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "employees") {
      return code === "EMPLOYEE" || (node.children || []).some(matchesFilter);
    }
    if (roleFilter === "clients") {
      return code === "CLIENT" || (node.children || []).some(matchesFilter);
    }
    return true;
  };

  // Recursive tree node renderer
  function renderNode(node, depth = 0, guideLines = []) {
    const code = String(node.role?.code || "").toUpperCase();
    if (!matchesFilter(node)) return null;

    let visibleChildren = (node.children || []).filter(matchesFilter);
    if (treeSearch) {
      const q = treeSearch.toLowerCase()
      const matchesSearch = (n) => {
        const matchThis = (n.name || '').toLowerCase().includes(q) ||
                          (n.phone || '').includes(q) ||
                          (n.firmName || '').toLowerCase().includes(q) ||
                          (n.role?.name || '').toLowerCase().includes(q) ||
                          String(n.id).includes(q)
        const matchChildren = (n.children || []).some(matchesSearch)
        return matchThis || matchChildren
      }
      if (!matchesSearch(node)) return null;
      visibleChildren = visibleChildren.filter(matchesSearch)
    }

    const hasChildren = visibleChildren.length > 0;
    const isExpanded = expandedTreeNodes[node.id] !== false
    const isTarget = node.id === authUser?.id
    const theme = getRoleTheme(node.role?.code);
    const IconComponent = theme.icon;
    const roleName = node.role?.name || theme.label;

    return (
      <div key={node.id} className="tree-node-wrapper">
        <div className="tree-node-row">
          {/* Green Connecting Lines */}
          {depth > 0 && (
            <div className="tree-level-indent">
              {guideLines.map((hasLine, gIdx) => (
                <div
                  key={gIdx}
                  className={`tree-guide-col ${gIdx === guideLines.length - 1 ? 'is-connector' : hasLine ? 'has-line' : ''}`}
                />
              ))}
            </div>
          )}

          {/* Node Card */}
          <div
            className={`tree-node-card ${isTarget ? 'is-target' : ''}`}
            style={{
              backgroundColor: isTarget ? '#ecfdf5' : theme.bg,
              borderColor: isTarget ? '#10b981' : theme.border,
            }}
          >
            {hasChildren ? (
              <button
                type="button"
                className="tree-toggle-btn"
                onClick={() => setExpandedTreeNodes(prev => ({ ...prev, [node.id]: !isExpanded }))}
                title={isExpanded ? 'Collapse' : 'Expand'}
              >
                {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
            ) : (
              <div className="tree-toggle-placeholder" />
            )}

            {/* Avatar Square Box with Tag */}
            <div className="tree-avatar-box" style={{ backgroundColor: theme.avatarBg }}>
              <IconComponent size={14} color="#fff" />
              <span className="tree-avatar-tag">
                #{node.id}
              </span>
            </div>

            {/* Member Details */}
            <div className="tree-content">
              <div className="tree-title-row">
                <strong className="tree-node-name" style={{ color: isTarget ? '#065f46' : '#0f172a' }}>
                  {node.name || 'Unnamed'}
                </strong>
                <span className="tree-role-badge" style={{ backgroundColor: theme.badgeBg }}>
                  {roleName}
                </span>
                {isTarget && (
                  <span className="tree-selected-badge">
                    <Sparkles size={10} /> YOU (LOGGED IN)
                  </span>
                )}
                {hasChildren && (
                  <button
                    type="button"
                    className="tree-downline-chip"
                    onClick={() => setExpandedTreeNodes(prev => ({ ...prev, [node.id]: !isExpanded }))}
                  >
                    <Users size={11} />
                    <span>{visibleChildren.length} {visibleChildren.length === 1 ? 'downline' : 'downlines'}</span>
                  </button>
                )}
              </div>

              <div className="tree-meta-row">
                {node.firmName && (
                  <span className="tree-meta-item tree-meta-firm">
                    <Building2 size={11} color="#475569" />
                    <span>{node.firmName}</span>
                  </span>
                )}
                {node.phone && (
                  <span
                    className="tree-meta-item tree-meta-clickable"
                    onClick={() => copyText(`hier-${node.id}`, node.phone)}
                    title="Click to copy phone"
                  >
                    <Phone size={11} color="#0284c7" />
                    <span>{node.phone}</span>
                    {copiedId === `hier-${node.id}` ? <Check size={11} color="#16a34a" /> : <Copy size={10} color="#94a3b8" />}
                  </span>
                )}
                <span className="tree-meta-item">
                  <MapPin size={11} color="#e11d48" />
                  <span>{[node.districtName, node.stateName].filter(Boolean).join(', ') || 'Unknown Location'}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Render Children Recursively */}
        {hasChildren && isExpanded && (
          <div className="tree-children-container">
            {visibleChildren.map((child, cIdx) => {
              const isLast = cIdx === visibleChildren.length - 1
              return renderNode(child, depth + 1, [...guideLines, !isLast])
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Organization Network</p>
          <h1>Downline Hierarchy Tree</h1>
          <p>
            Complete downline team & reporting structure for <strong>{authUser?.name}</strong>.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button className="secondary-button" onClick={load}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
        {error ? (
          <div className="alert error" style={{ margin: '16px' }}>{error}</div>
        ) : loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
            <div style={{ display: 'inline-block', width: '28px', height: '28px', border: '3px solid #cbd5e1', borderTopColor: '#0284c7', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '10px' }} />
            <div style={{ fontWeight: 600, fontSize: '13px' }}>Loading downline hierarchy tree…</div>
          </div>
        ) : !rootNode ? (
          <div className="table-empty" style={{ margin: '30px' }}>No hierarchy records found.</div>
        ) : (
          <div>
            {/* Search, Filter & Depth Controls Bar */}
            <div className="tree-controls-bar">
              <div className="tree-search-wrapper">
                <Search size={13} className="tree-search-icon" />
                <input
                  type="search"
                  placeholder="Filter members in tree…"
                  value={treeSearch}
                  onChange={(e) => setTreeSearch(e.target.value)}
                  className="tree-search-input"
                />
                {treeSearch && (
                  <button
                    type="button"
                    onClick={() => setTreeSearch('')}
                    className="tree-search-clear"
                    title="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Middle: Role Filter Tabs */}
              <div className="tree-filter-chips">
                <span className="tree-filter-label"><Filter size={11} /> Filter:</span>
                <button
                  type="button"
                  className={`tree-filter-chip ${roleFilter === "all" ? "active" : ""}`}
                  onClick={() => setRoleFilter("all")}
                >
                  All ({roleCounts.total})
                </button>
                {roleCounts.distributors > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "distributors" ? "active" : ""}`}
                    onClick={() => setRoleFilter("distributors")}
                  >
                    Circles ({roleCounts.distributors})
                  </button>
                )}
                {roleCounts.dealers > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "dealers" ? "active" : ""}`}
                    onClick={() => setRoleFilter("dealers")}
                  >
                    Divisions ({roleCounts.dealers})
                  </button>
                )}
                {roleCounts.rms > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "rms" ? "active" : ""}`}
                    onClick={() => setRoleFilter("rms")}
                  >
                    Sub Divisions ({roleCounts.rms})
                  </button>
                )}
                {roleCounts.supervisors > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "supervisors" ? "active" : ""}`}
                    onClick={() => setRoleFilter("supervisors")}
                  >
                    Feeders ({roleCounts.supervisors})
                  </button>
                )}
                {roleCounts.installers > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "installers" ? "active" : ""}`}
                    onClick={() => setRoleFilter("installers")}
                  >
                    Installers ({roleCounts.installers})
                  </button>
                )}
                {roleCounts.employees > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "employees" ? "active" : ""}`}
                    onClick={() => setRoleFilter("employees")}
                  >
                    Employees ({roleCounts.employees})
                  </button>
                )}
                {roleCounts.clients > 0 && (
                  <button
                    type="button"
                    className={`tree-filter-chip ${roleFilter === "clients" ? "active" : ""}`}
                    onClick={() => setRoleFilter("clients")}
                  >
                    Clients ({roleCounts.clients})
                  </button>
                )}
              </div>

              {/* Right: Depth Presets & Collapse Controls */}
              <div className="tree-controls-buttons">
                <div className="tree-depth-preset-group">
                  <span className="tree-depth-label"><Layers size={11} /> Depth:</span>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "distributors" ? "active" : ""}`}
                    onClick={() => expandUpToRole("distributors")}
                    disabled={roleCounts.distributors === 0}
                    title={roleCounts.distributors === 0 ? "No circles in this branch" : "Show only Circles"}
                  >
                    Circles
                  </button>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "dealers" ? "active" : ""}`}
                    onClick={() => expandUpToRole("dealers")}
                    disabled={roleCounts.dealers === 0}
                    title={roleCounts.dealers === 0 ? "No divisions in this branch" : "Show up to Divisions (Sub Divisions and Clients collapsed)"}
                  >
                    Up to Divisions
                  </button>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "rms" ? "active" : ""}`}
                    onClick={() => expandUpToRole("rms")}
                    disabled={roleCounts.rms === 0}
                    title={roleCounts.rms === 0 ? "No sub divisions in this branch" : "Show up to Sub Divisions"}
                  >
                    Up to Sub Divisions
                  </button>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "supervisors" ? "active" : ""}`}
                    onClick={() => expandUpToRole("supervisors")}
                    disabled={roleCounts.supervisors === 0}
                    title={roleCounts.supervisors === 0 ? "No feeders in this branch" : "Show up to Feeders"}
                  >
                    Up to Feeders
                  </button>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "installers" ? "active" : ""}`}
                    onClick={() => expandUpToRole("installers")}
                    disabled={roleCounts.installers === 0}
                    title={roleCounts.installers === 0 ? "No installers in this branch" : "Show up to Installers"}
                  >
                    Up to Installers
                  </button>
                  <button
                    type="button"
                    className={`tree-depth-btn ${depthPreset === "all" ? "active" : ""}`}
                    onClick={() => expandUpToRole("all")}
                    title="Expand entire tree down to clients"
                  >
                    All (Clients)
                  </button>
                </div>

                <span className="tree-ctrl-divider" />

                <button
                  type="button"
                  onClick={collapseAll}
                  className="tree-action-btn"
                  title="Collapse all child nodes"
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Tree Viewport */}
            <div className="tree-scroll-viewport" style={{ maxHeight: '72vh', background: '#f8fafc' }}>
              <div className="indented-tree-container">
                {renderNode(rootNode, 0, [])}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
