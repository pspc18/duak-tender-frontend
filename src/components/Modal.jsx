import { X } from 'lucide-react'
export default function Modal({ isOpen = true, title, subtitle, headerActions, children, onClose, wide = false, width, className = '' }) {
  if (isOpen === false) return null;
  const modalStyle = width ? { width: `min(${width}, 96vw)`, maxWidth: width } : undefined;
  return (
    <div className="modal-layer" role="dialog" aria-modal="true">
      <button className="modal-backdrop" onClick={onClose} aria-label="Close" />
      <section className={`modal ${wide ? 'wide' : ''} ${className}`.trim()} style={modalStyle}>
        <header>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {headerActions && (
            <div className="modal-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', marginRight: '8px' }}>
              {headerActions}
            </div>
          )}
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
