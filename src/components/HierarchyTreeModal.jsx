import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  MapPin,
  Phone,
  Search,
  Users,
  Crown,
  ShieldCheck,
  Store,
  User,
  ArrowRight,
  Check,
  Copy,
  Network,
  Filter,
  Eye,
  EyeOff,
  Layers,
  GitBranch,
  X,
  UserCheck,
  BriefcaseBusiness,
  Wrench,
  Sparkles,
  Workflow,
  ListTree,
  SlidersHorizontal,
} from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";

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
    case "LEAD":
      return {
        bg: "#fefce8",
        border: "#fde047",
        text: "#854d0e",
        badgeBg: "#ca8a04",
        avatarBg: "#a16207",
        icon: User,
        label: "Lead",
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

const matchesSearch = (node, query) => {
  if (!query) return true;
  const value = query.toLowerCase();
  return (
    [node.name, node.phone, node.firmName, node.role?.name, node.districtName, node.stateName, String(node.id)]
      .filter(Boolean)
      .some((item) => String(item).toLowerCase().includes(value)) ||
    (node.children || []).some((child) => matchesSearch(child, query))
  );
};

// Builds the lead-wise tree: Admin → … → every user the lead is owned by / assigned to.
// Build strictly one single-level reporting chain down to the lead/client node.
const buildLeadTree = (result) => {
  const lead = result?.lead || null;
  const rawNodes = Array.isArray(result?.nodes) ? result.nodes : [];
  if (!rawNodes.length) return { root: null, chain: [] };

  const nodeMap = new Map(rawNodes.map((n) => [Number(n.id), n]));
  const rolePriority = {
    SUPERVISOR: 5,
    RM: 4,
    DEALER: 3,
    DISTRICT_DISTRIBUTOR: 2,
    STATE_DISTRIBUTOR: 1,
    ADMIN: 0,
  };

  const linkedNodes = rawNodes.filter((n) => Array.isArray(n.links) && n.links.length > 0);
  const feederNode = linkedNodes.find((n) => n.links.includes("Feeder") || n.role?.code === "SUPERVISOR");
  const primaryTailId = Array.isArray(result?.primaryPath) && result.primaryPath.length
    ? Number(result.primaryPath[result.primaryPath.length - 1])
    : null;
  const deepestLinked = linkedNodes
    .slice()
    .sort((a, b) => (rolePriority[b.role?.code] ?? -1) - (rolePriority[a.role?.code] ?? -1))[0];

  const targetNode =
    feederNode ||
    (primaryTailId && nodeMap.get(primaryTailId)) ||
    deepestLinked ||
    rawNodes[rawNodes.length - 1];

  const chain = [];
  const seen = new Set();
  let cur = targetNode;
  while (cur && !seen.has(Number(cur.id)) && chain.length < 30) {
    seen.add(Number(cur.id));
    chain.unshift({ ...cur });
    cur = cur.parentId ? nodeMap.get(Number(cur.parentId)) : null;
  }

  const leafLeadNode = lead
    ? {
        id: `lead-${lead.id}-${targetNode.id}`,
        isLead: true,
        name: lead.name,
        phone: lead.phone,
        consumerNo: lead.consumerNo,
        role: { code: "LEAD", name: "Lead" },
        children: [],
      }
    : null;

  let childTree = leafLeadNode ? [leafLeadNode] : [];
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    childTree = [{ ...chain[i], children: childTree }];
  }

  return { root: childTree[0] || null, chain };
};

const LINK_STYLES = {
  "Lead Owner": { bg: "#eef2ff", color: "#3730a3", border: "#c7d2fe" },
  Assigned: { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  Feeder: { bg: "#f5f3ff", color: "#6d28d9", border: "#ddd6fe" },
  Installer: { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  Banker: { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
};

export default function HierarchyTreeModal({ member, subjectName, onClose, leadId }) {
  // 'lead' = only the users this lead is assigned to (default when opened from a lead), 'team' = full network
  const [scope, setScope] = useState(leadId ? "lead" : "team");
  const [data, setData] = useState({ chain: [], downline: [], stats: null, tree: null });
  const [expanded, setExpanded] = useState({});
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // 'all' | 'distributors' | 'dealers' | 'clients'
  const [viewMode, setViewMode] = useState("tree"); // 'tree' | 'pathway'
  const [depthPreset, setDepthPreset] = useState("all"); // 'all' | 'distributors' | 'dealers'
  const [hideClients, setHideClients] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const copyText = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text));
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  useEffect(() => {
    const isLeadScope = scope === "lead" && leadId;
    if (!isLeadScope && !member?.id) return;
    setLoading(true);
    setError("");
    setSearch("");
    setExpanded({});
    setRoleFilter("all");
    setDepthPreset("all");
    setHideClients(false);
    const request = isLeadScope
      ? api(`/leads/${leadId}/assignment-tree`).then((result) => {
          const { root, chain } = buildLeadTree(result);
          setData({ chain, downline: [], stats: null, tree: root });
        })
      : api(`/users/${member.id}/hierarchy-chain`).then((result) => {
          const chain = Array.isArray(result?.chain) ? result.chain : [];
          const downline = Array.isArray(result?.downline) ? result.downline : [];
          setData({ chain, downline, stats: result?.stats || null, tree: null });
          // Auto-expand direct target upline nodes by default
          const initExpanded = {};
          chain.forEach((c) => { initExpanded[c.id] = true; });
          initExpanded[member.id] = true;
          setExpanded(initExpanded);
        });
    request
      .catch((reason) => setError(reason.message || "Failed to load hierarchy"))
      .finally(() => setLoading(false));
  }, [member?.id, leadId, scope]);

  const isLeadScope = scope === "lead" && Boolean(leadId);
  // Highlighted user in the upline bar / pathway: main assignee for a lead, else the selected member
  const focusId = isLeadScope ? data.chain[data.chain.length - 1]?.id : member?.id;

  // Construct complete organizational tree from upline chain down to downline children
  const rootNode = useMemo(() => {
    if (data.tree) return data.tree;
    if (!data.chain.length) {
      return member ? { ...member, children: data.downline } : null;
    }
    const root = { ...data.chain[0], children: [] };
    let current = root;
    for (let index = 1; index < data.chain.length; index += 1) {
      const next = { ...data.chain[index], children: [] };
      current.children = [next];
      current = next;
    }
    current.children = data.downline;
    return root;
  }, [data, member]);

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
      if (code === "BANKER" && !isLeadScope) return;
      if (code === "LEAD") return;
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
  }, [rootNode, isLeadScope]);

  // Compute breakdown (direct clients & direct partner roles) for every member node in hierarchy
  const nodeBreakdowns = useMemo(() => {
    const map = new Map();
    if (!rootNode) return map;

    const compute = (node) => {
      const breakdown = {
        totalDownline: 0,
        directDownline: 0,
        directClients: 0,
        directDealers: 0,
        directDistributors: 0,
        directRms: 0,
        directSupervisors: 0,
        directInstallers: 0,
        directBankers: 0,
        directEmployees: 0,
        clients: 0,
        dealers: 0,
        distributors: 0,
        rms: 0,
        supervisors: 0,
        installers: 0,
        bankers: 0,
        employees: 0,
      };

      const children = node.children || [];
      for (const child of children) {
        const childCode = String(child.role?.code || "").toUpperCase();
        breakdown.directDownline += 1;
        if (childCode === "CLIENT") {
          breakdown.directClients += 1;
        } else if (childCode === "DEALER") {
          breakdown.directDealers += 1;
        } else if (childCode.includes("DISTRIBUTOR")) {
          breakdown.directDistributors += 1;
        } else if (childCode === "RM") {
          breakdown.directRms += 1;
        } else if (childCode === "SUPERVISOR") {
          breakdown.directSupervisors += 1;
        } else if (childCode === "INSTALLER") {
          breakdown.directInstallers += 1;
        } else if (childCode === "BANKER") {
          breakdown.directBankers += 1;
        } else if (childCode === "EMPLOYEE") {
          breakdown.directEmployees += 1;
        }

        const childBreakdown = compute(child);

        breakdown.totalDownline += 1 + childBreakdown.totalDownline;
        if (childCode === "CLIENT") {
          breakdown.clients += 1;
        } else if (childCode === "DEALER") {
          breakdown.dealers += 1;
        } else if (childCode.includes("DISTRIBUTOR")) {
          breakdown.distributors += 1;
        } else if (childCode === "RM") {
          breakdown.rms += 1;
        } else if (childCode === "SUPERVISOR") {
          breakdown.supervisors += 1;
        } else if (childCode === "INSTALLER") {
          breakdown.installers += 1;
        } else if (childCode === "BANKER") {
          breakdown.bankers += 1;
        } else if (childCode === "EMPLOYEE") {
          breakdown.employees += 1;
        }

        breakdown.clients += childBreakdown.clients;
        breakdown.dealers += childBreakdown.dealers;
        breakdown.distributors += childBreakdown.distributors;
        breakdown.rms += childBreakdown.rms;
        breakdown.supervisors += childBreakdown.supervisors;
        breakdown.installers += childBreakdown.installers;
        breakdown.bankers += childBreakdown.bankers;
        breakdown.employees += childBreakdown.employees;
      }

      map.set(node.id, breakdown);
      map.set(Number(node.id), breakdown);
      map.set(String(node.id), breakdown);
      return breakdown;
    };

    compute(rootNode);
    return map;
  }, [rootNode]);

  // Generic depth preset expander: reveals nodes up to targetRoleKey and collapses downlines beyond it
  const expandUpToRole = (targetKey) => {
    setDepthPreset(targetKey);
    const newExp = {};

    if (targetKey === "all") {
      setHideClients(false);
      setExpanded({});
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
      setExpanded(newExp);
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
    setExpanded(newExp);
  };

  const collapseAll = () => expandUpToRole("collapsed");
  const expandAll = () => expandUpToRole("all");

  // Node filtering by role
  const matchesFilter = (node) => {
    const code = String(node.role?.code || "").toUpperCase();
    if (code === "BANKER" && !isLeadScope) return false;
    if (hideClients && code === "CLIENT") return false;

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

  // Visible member count reflecting active search, filters and hideClients toggle
  const visibleCount = useMemo(() => {
    let count = 0;
    const visit = (node) => {
      if (!node) return;
      if (!node.isLead && matchesSearch(node, search) && matchesFilter(node)) {
        count += 1;
      }
      (node.children || []).forEach(visit);
    };
    if (rootNode) visit(rootNode);
    return count;
  }, [rootNode, search, roleFilter, hideClients]);

  // Render a clean tree node
  const renderTreeNode = (node, depth = 0, guides = []) => {
    if (!matchesSearch(node, search)) return null;
    if (!matchesFilter(node)) return null;

    const children = (node.children || []).filter((child) =>
      matchesSearch(child, search) && matchesFilter(child)
    );
    const hasChildren = children.length > 0;
    const isExpanded = expanded[node.id] !== false;
    const nodeLinks = Array.isArray(node.links) ? node.links : [];
    const isTarget = isLeadScope ? nodeLinks.length > 0 : Number(node.id) === Number(member?.id);
    const theme = getRoleTheme(node.role?.code);
    const IconComponent = theme.icon;
    const roleName = node.role?.name || theme.label;
    const isClientNode = String(node.role?.code || "").toUpperCase() === "CLIENT";
    const breakdown = !isClientNode ? (nodeBreakdowns.get(node.id) || null) : null;

    return (
      <div key={node.id} className="tree-node-wrapper">
        <div className="tree-node-row">
          {depth > 0 && (
            <div className="tree-level-indent">
              {guides.map((hasLine, index) => (
                <div
                  key={`${node.id}-${index}`}
                  className={`tree-guide-col ${index === guides.length - 1 ? "is-connector" : hasLine ? "has-line" : ""}`}
                />
              ))}
            </div>
          )}

          <div
            className={`tree-node-card ${isTarget ? "is-target" : ""}`}
            style={{
              backgroundColor: isTarget ? "#ecfdf5" : theme.bg,
              borderColor: isTarget ? "#10b981" : theme.border,
            }}
          >
            {hasChildren ? (
              <button
                type="button"
                className="tree-toggle-btn"
                onClick={() =>
                  setExpanded((current) => ({
                    ...current,
                    [node.id]: !isExpanded,
                  }))
                }
                title={isExpanded ? "Collapse branch" : "Expand branch"}
              >
                {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
            ) : (
              <div className="tree-toggle-placeholder" />
            )}

            <div className="tree-avatar-box" style={{ backgroundColor: theme.avatarBg }}>
              <IconComponent size={14} color="#fff" />
              {!node.isLead && <span className="tree-avatar-tag">#{node.id}</span>}
            </div>

            <div className="tree-content">
              <div className="tree-title-row">
                <strong className="tree-node-name" style={{ color: isTarget ? "#065f46" : "#0f172a" }}>
                  {node.name || "Unnamed"}
                </strong>
                <span className="tree-role-badge" style={{ backgroundColor: theme.badgeBg }}>
                  {roleName}
                </span>
                {isTarget && !isLeadScope && (
                  <span className="tree-selected-badge">
                    <Sparkles size={10} /> TARGET
                  </span>
                )}
                {isLeadScope && nodeLinks.map((label) => {
                  const st = LINK_STYLES[label] || LINK_STYLES.Assigned;
                  return (
                    <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: "3px", padding: "1px 7px", borderRadius: "999px", fontSize: "10px", fontWeight: 700, background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                      <Check size={10} /> {label}
                    </span>
                  );
                })}
                {node.isLead && (
                  <span className="tree-selected-badge">
                    <Sparkles size={10} /> THIS LEAD
                  </span>
                )}
                {!isLeadScope && !isClientNode && breakdown && breakdown.directClients > 0 && (
                  <span
                    className="tree-client-chip has-clients"
                    title={`Direct clients of ${node.name}: ${breakdown.directClients}`}
                  >
                    <UserCheck size={11} />
                    <span><strong>{breakdown.directClients}</strong> {breakdown.directClients === 1 ? "Client" : "Clients"}</span>
                  </span>
                )}
                {!isLeadScope && !isClientNode && breakdown && (
                  <>
                    {breakdown.directDistributors > 0 && (
                      <span className="tree-breakdown-chip distributor" title={`${breakdown.directDistributors} direct Circles`}>
                        <ShieldCheck size={10} /> {breakdown.directDistributors} {breakdown.directDistributors === 1 ? "Circle" : "Circles"}
                      </span>
                    )}
                    {breakdown.directDealers > 0 && (
                      <span className="tree-breakdown-chip dealer" title={`${breakdown.directDealers} direct Divisions`}>
                        <Store size={10} /> {breakdown.directDealers} {breakdown.directDealers === 1 ? "Div" : "Divs"}
                      </span>
                    )}
                    {breakdown.directRms > 0 && (
                      <span className="tree-breakdown-chip rm" title={`${breakdown.directRms} direct Sub Divisions`}>
                        <BriefcaseBusiness size={10} /> {breakdown.directRms} Sub Div
                      </span>
                    )}
                    {breakdown.directSupervisors > 0 && (
                      <span className="tree-breakdown-chip supervisor" title={`${breakdown.directSupervisors} direct Feeders`} style={{ background: '#f5f3ff', color: '#6d28d9', borderColor: '#ddd6fe' }}>
                        <UserCheck size={10} /> {breakdown.directSupervisors} {breakdown.directSupervisors === 1 ? "Feeder" : "Feeders"}
                      </span>
                    )}
                    {breakdown.directInstallers > 0 && (
                      <span className="tree-breakdown-chip installer" title={`${breakdown.directInstallers} direct Installers`}>
                        <Wrench size={10} /> {breakdown.directInstallers} {breakdown.directInstallers === 1 ? "Inst" : "Insts"}
                      </span>
                    )}
                  </>
                )}
                {hasChildren && !isLeadScope && (
                  <button
                    type="button"
                    className="tree-downline-chip"
                    onClick={() =>
                      setExpanded((current) => ({
                        ...current,
                        [node.id]: !isExpanded,
                      }))
                    }
                  >
                    <Users size={11} />
                    <span>{children.length} {children.length === 1 ? "downline" : "downlines"}</span>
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
                    onClick={() => copyText(`phone-${node.id}`, node.phone)}
                    title="Click to copy phone"
                  >
                    <Phone size={11} color="#0284c7" />
                    <span>{node.phone}</span>
                    {copiedId === `phone-${node.id}` ? <Check size={11} color="#16a34a" /> : <Copy size={10} color="#94a3b8" />}
                  </span>
                )}
                {node.isLead ? (
                  node.consumerNo && (
                    <span className="tree-meta-item">
                      <Building2 size={11} color="#475569" />
                      <span>Consumer No. {node.consumerNo}</span>
                    </span>
                  )
                ) : (
                  <span className="tree-meta-item">
                    <MapPin size={11} color="#e11d48" />
                    <span>{[node.districtName, node.stateName].filter(Boolean).join(", ") || "Unknown Location"}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="tree-children-container">
            {children.map((child, index) =>
              renderTreeNode(child, depth + 1, [
                ...guides,
                index !== children.length - 1,
              ]),
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      title="Organizational Hierarchy Tree"
      subtitle={isLeadScope
        ? `Assignment hierarchy for lead ${subjectName || ""} – only the users this lead is assigned to`
        : `Reporting hierarchy & network for ${subjectName || member?.name || "Member"}`}
      onClose={onClose}
      width="1080px"
      className="hierarchy-tree-custom-modal"
      headerActions={
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {/* View Mode Switcher in Header */}
          <div className="modal-header-view-toggle">
            <button
              type="button"
              className={`tree-view-tab-btn ${viewMode === "tree" ? "active" : ""}`}
              onClick={() => setViewMode("tree")}
              title="Visual Tree View"
            >
              <ListTree size={12} />
              <span>Tree</span>
            </button>
            <button
              type="button"
              className={`tree-view-tab-btn ${viewMode === "pathway" ? "active" : ""}`}
              onClick={() => setViewMode("pathway")}
              title="Detailed Pipeline Pathway"
            >
              <Workflow size={12} />
              <span>Pathway</span>
            </button>
          </div>

          {/* Lead scope: assigned path only (default) ↔ full team network */}
          {leadId && member?.id && (
            <button
              type="button"
              className={`tree-action-btn ${!isLeadScope ? "active" : ""}`}
              style={{ padding: "4px 9px", fontSize: "11px", height: "27px", borderRadius: "5px", display: "inline-flex", alignItems: "center", gap: "5px", background: !isLeadScope ? "#eff6ff" : "#ffffff", borderColor: !isLeadScope ? "#2563eb" : "#cbd5e1", color: !isLeadScope ? "#1d4ed8" : "#475569", fontWeight: 600 }}
              onClick={() => setScope((cur) => (cur === "lead" ? "team" : "lead"))}
              title={isLeadScope ? "Show the complete team network of the lead owner" : "Show only the users this lead is assigned to"}
            >
              {isLeadScope ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{isLeadScope ? "Show Full Team" : "Assigned Only"}</span>
            </button>
          )}

          {/* Quick Collapse in Header */}
          <button
            type="button"
            className="tree-action-btn"
            style={{ padding: "4px 9px", fontSize: "11px", height: "27px", borderRadius: "5px" }}
            onClick={collapseAll}
            title="Collapse all child nodes"
          >
            Collapse All
          </button>

          {/* Toggle Hide / Show Clients in Header */}
          {roleCounts.clients > 0 && (
            <button
              type="button"
              className={`tree-action-btn ${hideClients ? "active" : ""}`}
              style={{
                padding: "4px 9px",
                fontSize: "11px",
                height: "27px",
                borderRadius: "5px",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                background: hideClients ? "#eff6ff" : "#ffffff",
                borderColor: hideClients ? "#2563eb" : "#cbd5e1",
                color: hideClients ? "#1d4ed8" : "#475569",
                fontWeight: hideClients ? 700 : 600,
              }}
              onClick={() => {
                setHideClients((prev) => {
                  const next = !prev;
                  if (next && roleFilter === "clients") {
                    setRoleFilter("all");
                  }
                  return next;
                });
              }}
              title={hideClients ? "Show all client nodes in hierarchy tree" : "Hide all client nodes from hierarchy tree"}
            >
              {hideClients ? <Eye size={12} color="#1d4ed8" /> : <EyeOff size={12} color="#64748b" />}
              <span>{hideClients ? "Show Clients" : "Hide Clients"}</span>
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="hierarchy-modal-state">
          <span className="spinner" />
          <span>Loading organization hierarchy…</span>
        </div>
      ) : error ? (
        <div className="alert error hierarchy-modal-error">{error}</div>
      ) : !rootNode ? (
        <div className="hierarchy-modal-state">No hierarchy records found.</div>
      ) : (
        <div className="hierarchy-modal-body">
          {/* 1. DIRECT REPORTING CHAIN BREADCRUMB / STEPPER (COMPACT SINGLE LINE) */}
          {data.chain.length > 0 && (
            <div className="reporting-chain-bar">
              <div className="reporting-chain-header">
                <GitBranch size={12} className="text-emerald-600" />
                <span>Upline:</span>
              </div>
              <div className="reporting-chain-steps">
                {data.chain.map((step, idx) => {
                  const theme = getRoleTheme(step.role?.code);
                  const IconComponent = theme.icon;
                  const isLast = idx === data.chain.length - 1;
                  const isSelected = Number(step.id) === Number(focusId);

                  return (
                    <div key={step.id} className="chain-step-item">
                      <div
                        className={`chain-step-pill ${isSelected ? "is-selected" : ""}`}
                        style={{
                          borderColor: isSelected ? "#10b981" : theme.border,
                          backgroundColor: isSelected ? "#ecfdf5" : theme.bg,
                        }}
                      >
                        <div className="chain-step-avatar" style={{ backgroundColor: theme.avatarBg }}>
                          <IconComponent size={10} color="#fff" />
                        </div>
                        <div className="chain-step-info">
                          <div className="chain-step-name-row">
                            <span className="chain-step-name">{step.name}</span>
                            <span className="chain-step-badge" style={{ backgroundColor: theme.badgeBg }}>
                              {step.role?.name || theme.label}
                            </span>
                            {isSelected && <span className="chain-target-tag">{isLeadScope ? "ASSIGNED" : "TARGET"}</span>}
                            {!isLeadScope && nodeBreakdowns.get(step.id)?.directClients > 0 && (
                              <span
                                className="chain-step-client-badge has-clients"
                                title={`${step.name} has ${nodeBreakdowns.get(step.id).directClients} direct clients`}
                              >
                                <UserCheck size={9} />
                                <span>{nodeBreakdowns.get(step.id).directClients} {nodeBreakdowns.get(step.id).directClients === 1 ? "client" : "clients"}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        {step.phone && (
                          <span
                            className="chain-step-meta cursor-pointer hover:underline"
                            onClick={() => copyText(`chain-${step.id}`, step.phone)}
                            title="Click to copy"
                          >
                            {step.phone}
                          </span>
                        )}
                        {step.districtName && <span className="chain-step-meta">· {step.districtName}</span>}
                      </div>
                      {!isLast && (
                        <div className="chain-step-arrow">
                          <ArrowRight size={12} color="#94a3b8" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. COMPACT UNIFIED CONTROLS & FILTER TOOLBAR */}
          <div className="tree-controls-bar">
            {/* Left Group: Search + Depth Presets */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <div className="tree-search-wrapper">
                <Search className="tree-search-icon" size={12} />
                <input
                  type="search"
                  placeholder="Search name, phone, role…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="tree-search-input"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="tree-search-clear"
                    title="Clear search"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>

              <div className="tree-depth-preset-group">
                <span className="tree-depth-label"><Layers size={10} /> Depth:</span>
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
            </div>

            {/* Right Group: Role Filter Tabs */}
            <div className="tree-filter-chips">
              <span className="tree-filter-label"><Filter size={10} /> Filter:</span>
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
                  onClick={() => {
                    setRoleFilter("clients");
                    setHideClients(false);
                  }}
                  title={hideClients ? "Show and filter by clients" : "Filter by clients"}
                >
                  Clients ({roleCounts.clients})
                  {hideClients && <span style={{ fontSize: "9px", marginLeft: "3px", opacity: 0.8 }}>(Hidden)</span>}
                </button>
              )}
            </div>
          </div>

          {/* 3. SCROLLABLE TREE / PATHWAY VIEWPORT */}
          <div className="tree-scroll-viewport">
            {viewMode === "tree" ? (
              <div className="indented-tree-container">
                {renderTreeNode(rootNode)}
              </div>
            ) : (
              /* DETAILED PATHWAY FLOW */
              <div className="pathway-flow-container">
                <div className="pathway-section-heading">
                  <h3>{isLeadScope ? "Lead Assignment Chain from Admin" : "Full Reporting Chain to Top Admin"}</h3>
                  <p>{isLeadScope ? "Admin → Circle → Division → Sub Division → Feeder → Lead" : "Step-by-step hierarchical flow of management and reporting"}</p>
                </div>

                <div className="pathway-cards-list">
                  {data.chain.map((node, index) => {
                    const theme = getRoleTheme(node.role?.code);
                    const IconComponent = theme.icon;
                    const isTarget = Number(node.id) === Number(focusId);
                    const nodeBreakdown = isLeadScope ? null : nodeBreakdowns.get(node.id);

                    return (
                      <div key={node.id} className="pathway-card-wrapper">
                        <div className="pathway-level-indicator">
                          <span className="pathway-level-num">{index === 0 ? "Top" : `L${index}`}</span>
                          <span className="pathway-line-down" />
                        </div>
                        <div
                          className={`pathway-card ${isTarget ? "is-target" : ""}`}
                          style={{
                            borderColor: isTarget ? "#10b981" : theme.border,
                            background: isTarget ? "#f0fdf4" : "white",
                          }}
                        >
                          <div className="pathway-avatar-box" style={{ background: theme.avatarBg }}>
                            <IconComponent size={18} color="#fff" />
                          </div>
                          <div className="pathway-card-body">
                            <div className="pathway-top-row">
                              <h4 className="pathway-name">{node.name}</h4>
                              <span className="pathway-role-badge" style={{ background: theme.badgeBg }}>
                                {node.role?.name || theme.label}
                              </span>
                              {isTarget && (
                                <span className="pathway-target-badge">
                                  <Sparkles size={11} /> {isLeadScope ? "ASSIGNED TO" : "CURRENT TARGET"}
                                </span>
                              )}
                              {nodeBreakdown && nodeBreakdown.directClients > 0 && (
                                <span
                                  className="pathway-client-chip has-clients"
                                  title={`Direct clients of ${node.name}: ${nodeBreakdown.directClients}`}
                                >
                                  <UserCheck size={11} />
                                  <span><strong>{nodeBreakdown.directClients}</strong> {nodeBreakdown.directClients === 1 ? "Client" : "Clients"}</span>
                                </span>
                              )}
                              <span className="pathway-id-pill">ID #{node.id}</span>
                            </div>
                            <div className="pathway-details-grid">
                              {node.firmName && (
                                <div className="pathway-detail-item">
                                  <Building2 size={13} color="#64748b" />
                                  <span>Firm: <strong>{node.firmName}</strong></span>
                                </div>
                              )}
                              {node.phone && (
                                <div
                                  className="pathway-detail-item cursor-pointer"
                                  onClick={() => copyText(`path-phone-${node.id}`, node.phone)}
                                >
                                  <Phone size={13} color="#0284c7" />
                                  <span>{node.phone}</span>
                                  {copiedId === `path-phone-${node.id}` ? <Check size={12} color="#16a34a" /> : <Copy size={11} color="#94a3b8" />}
                                </div>
                              )}
                              <div className="pathway-detail-item">
                                <MapPin size={13} color="#e11d48" />
                                <span>{[node.districtName, node.stateName].filter(Boolean).join(", ") || "Unknown Location"}</span>
                              </div>
                            </div>
                            {nodeBreakdown && (nodeBreakdown.directClients > 0 || nodeBreakdown.directDownline > 0) && (
                              <div className="pathway-breakdown-row">
                                <span className="pathway-breakdown-label">Direct Team & Clients:</span>
                                <div className="pathway-breakdown-tags">
                                  {nodeBreakdown.directClients > 0 && (
                                    <span className="pathway-breakdown-tag client">
                                      <UserCheck size={11} /> <strong>{nodeBreakdown.directClients}</strong> Direct Clients
                                    </span>
                                  )}
                                  {nodeBreakdown.directDistributors > 0 && (
                                    <span className="pathway-breakdown-tag distributor">
                                      <ShieldCheck size={11} /> {nodeBreakdown.directDistributors} {nodeBreakdown.directDistributors === 1 ? "Distributor" : "Distributors"}
                                    </span>
                                  )}
                                  {nodeBreakdown.directDealers > 0 && (
                                    <span className="pathway-breakdown-tag dealer">
                                      <Store size={11} /> {nodeBreakdown.directDealers} {nodeBreakdown.directDealers === 1 ? "Dealer" : "Dealers"}
                                    </span>
                                  )}
                                  {nodeBreakdown.directRms > 0 && (
                                    <span className="pathway-breakdown-tag rm">
                                      <BriefcaseBusiness size={11} /> {nodeBreakdown.directRms} RMs
                                    </span>
                                  )}
                                  {nodeBreakdown.directInstallers > 0 && (
                                    <span className="pathway-breakdown-tag installer">
                                      <Wrench size={11} /> {nodeBreakdown.directInstallers} {nodeBreakdown.directInstallers === 1 ? "Installer" : "Installers"}
                                    </span>
                                  )}
                                  {nodeBreakdown.directDownline > 0 && (
                                    <span className="pathway-breakdown-tag total">
                                      <Users size={11} /> {nodeBreakdown.directDownline} Direct Downlines
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 4. FIXED FOOTER */}
          <footer className="tree-footer-actions">
            <div className="tree-footer-summary">
              <span>Showing: <strong>{visibleCount}</strong> {visibleCount === 1 ? "member" : "members"}</span>
              <i>·</i>
              <span>{isLeadScope ? "Lead" : "Selected"}: <strong style={{ color: "#059669" }}>{subjectName || member?.name}</strong></span>
            </div>
            <button className="primary-button" onClick={onClose}>
              Close
            </button>
          </footer>
        </div>
      )}
    </Modal>
  );
}
