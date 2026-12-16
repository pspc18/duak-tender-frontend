import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, User } from "lucide-react";
import { api } from "../api/client";

const SECTION_COLORS = {
  orange: { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  blue:   { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  green:  { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
  red:    { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" },
  gray:   { bg: "#f8fafc", color: "#475569", border: "#e2e8f0" },
};

export default function LeadQuickSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);
  const navigate = useNavigate();

  const search = useCallback(async (q) => {
    if (q.length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    try {
      const data = await api(`/leads/quick-search?q=${encodeURIComponent(q)}`);
      setResults(data.items || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (query.length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    debounceRef.current = setTimeout(() => search(query), 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, search]);

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
  };

  const handleSelect = (item) => {
    navigate(item.redirectUrl);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  const showDropdown = open && query.length >= 2;
  const showMarquee = !query && !focused;

  return (
    <div ref={containerRef} style={{ position: "relative", width: "320px", flexShrink: 0, zIndex: 105 }}>
      {/* Inject marquee keyframes once */}
      <style>{`
        @keyframes lqs-marquee {
          0%   { transform: translateX(105%); }
          100% { transform: translateX(-105%); }
        }
      `}</style>
      <div
        style={{
          display: "flex", alignItems: "center", gap: "6px",
          background: "#f1f5f9", border: "1px solid",
          borderColor: open ? "#94a3b8" : "#e2e8f0",
          borderRadius: "7px", padding: "0 10px", height: "34px",
          transition: "border-color 0.15s", position: "relative",
        }}
      >
        <Search size={14} color="#94a3b8" style={{ flexShrink: 0 }} />

        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder="Find leads..."
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => { setFocused(true); setOpen(true); }}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            outline: "none",
            fontSize: "12.5px",
            color: "#0f172a",
            minWidth: 0,
            caretColor: "#334155",
          }}
        />
        {query && (
          <button type="button" onClick={() => { setQuery(""); setResults([]); setOpen(false); }}
            style={{ background: "none", border: "none", cursor: "pointer", display: "flex", padding: 0 }}>
            <X size={13} color="#94a3b8" />
          </button>
        )}
      </div>
      {showDropdown && (
        <div style={{
          position: "absolute", top: "calc(100% + 5px)", left: 0,
          width: "360px", maxWidth: "calc(100vw - 32px)",
          maxHeight: "440px", overflowY: "auto",
          background: "#fff", border: "1px solid #e2e8f0", borderRadius: "9px",
          boxShadow: "0 10px 28px rgba(0,0,0,0.16)", zIndex: 9999,
        }}>
          {loading && (
            <div style={{ padding: "12px 14px", fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>Searching...</div>
          )}
          {!loading && results.length === 0 && (
            <div style={{ padding: "12px 14px", fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>
              No leads found for <strong>"{query}"</strong>
            </div>
          )}
          {!loading && results.length > 0 && (
            <ul style={{ listStyle: "none", margin: 0, padding: "4px 0" }}>
              {results.map((item) => {
                const clr = SECTION_COLORS[item.sectionColor] || SECTION_COLORS.blue;
                return (
                  <li key={item.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <button
                      type="button" onClick={() => handleSelect(item)}
                      style={{
                        width: "100%", display: "flex", alignItems: "flex-start",
                        justifyContent: "space-between", gap: "10px",
                        padding: "9px 13px", background: "none", border: "none",
                        cursor: "pointer", textAlign: "left", transition: "background 0.1s",
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                      onMouseLeave={(e) => e.currentTarget.style.background = "none"}
                    >
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {item.name}
                        </span>
                        <span style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "2px", alignItems: "center" }}>
                          {item.phone && (
                            <span style={{ fontSize: "11px", color: "#64748b" }}>{item.phone}</span>
                          )}
                          {item.consumerNo && (
                            <span style={{ fontSize: "10.5px", color: "#7c3aed", background: "#f5f3ff", padding: "0 5px", borderRadius: "4px" }}>
                              C# {item.consumerNo}
                            </span>
                          )}
                          {item.applicationNumber && (
                            <span style={{ fontSize: "10.5px", color: "#0369a1", background: "#f0f9ff", padding: "0 5px", borderRadius: "4px" }}>
                              App# {item.applicationNumber}
                            </span>
                          )}
                        </span>
                        {item.leadOwnerName && (
                          <span style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "4px" }}>
                            <span style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3.5px",
                              fontSize: "10.5px",
                              color: "#475569",
                              background: "#f8fafc",
                              border: "1px solid #e2e8f0",
                              padding: "1px 6px",
                              borderRadius: "4px",
                              maxWidth: "100%",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap"
                            }}>
                              <User size={10} color="#64748b" style={{ flexShrink: 0 }} />
                              <span style={{ color: "#64748b" }}>Lead Owner:</span>
                              <strong style={{ fontWeight: 600, color: "#0f172a" }}>
                                {item.leadOwnerName}
                              </strong>
                              {item.leadOwnerRole && (
                                <span style={{ fontSize: "9.5px", color: "#64748b" }}>• {item.leadOwnerRole}</span>
                              )}
                            </span>
                          </span>
                        )}
                      </span>
                      <span style={{
                        flexShrink: 0, fontSize: "10.5px", fontWeight: 600,
                        padding: "2px 8px", borderRadius: "20px", marginTop: "2px",
                        background: clr.bg, color: clr.color, border: `1px solid ${clr.border}`, whiteSpace: "nowrap",
                      }}>
                        {item.section}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
