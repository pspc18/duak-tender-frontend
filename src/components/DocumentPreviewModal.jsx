import { useState, useEffect } from 'react'
import { Download, ExternalLink, FileText, RotateCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import Modal from './Modal'

const formatSize = (bytes) =>
  bytes ? `${(Number(bytes) / 1048576).toFixed(2)} MB` : 'Size unavailable'

export default function DocumentPreviewModal({ doc, onClose }) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)

  useEffect(() => {
    setZoom(1)
    setRotation(0)
  }, [doc?.url, doc?.name])

  if (!doc) return null

  const fileName = doc.name || doc.originalName || 'document'
  const mimeType = (doc.mimeType || '').toLowerCase()
  const rawUrl = doc.url || ''
  const isPdf = Boolean(
    doc.isPdf ||
    mimeType.includes('pdf') ||
    /\.pdf$/i.test(fileName) ||
    /\.pdf$/i.test(rawUrl.split('?')[0])
  )
  const isImage = Boolean(
    doc.isImage ||
    mimeType.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|svg|bmp|ico)$/i.test(fileName) ||
    /\.(jpg|jpeg|png|webp|gif|svg|bmp|ico)$/i.test(rawUrl.split('?')[0])
  )

  const handleDownload = () => {
    const a = window.document.createElement('a')
    a.href = doc.url
    a.download = fileName
    window.document.body.appendChild(a)
    a.click()
    window.document.body.removeChild(a)
  }

  const handleOpenExternal = () => {
    window.open(doc.url, '_blank', 'noopener,noreferrer')
  }

  const handleClose = () => {
    if (doc?.url && doc.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(doc.url)
      } catch (_) {}
    }
    onClose()
  }

  const zoomIn = () => setZoom((z) => Math.min(Number((z + 0.25).toFixed(2)), 4))
  const zoomOut = () => setZoom((z) => Math.max(Number((z - 0.25).toFixed(2)), 0.25))
  const rotate = () => setRotation((r) => (r + 90) % 360)
  const resetTransform = () => {
    setZoom(1)
    setRotation(0)
  }

  return (
    <Modal
      isOpen={Boolean(doc)}
      onClose={handleClose}
      title={fileName}
      subtitle={isPdf ? 'PDF Document' : isImage ? 'Image Document' : 'Document Attachment'}
      width="920px"
    >
      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '86vh', overflowY: 'auto' }}>
        {isImage && (
          <div className="doc-preview-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Controls:
              </span>
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: '#0e62ab',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  padding: '3px 9px',
                  borderRadius: '12px',
                  minWidth: '48px',
                  textAlign: 'center',
                }}
              >
                {Math.round(zoom * 100)}%
              </span>
              {rotation !== 0 && (
                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    color: '#6366f1',
                    background: '#eef2ff',
                    border: '1px solid #c7d2fe',
                    padding: '3px 9px',
                    borderRadius: '12px',
                  }}
                >
                  {rotation}°
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="doc-preview-btn"
                onClick={zoomIn}
                title="Zoom in (+25%)"
              >
                <ZoomIn size={15} />
                <span>Zoom in</span>
              </button>
              <button
                type="button"
                className="doc-preview-btn"
                onClick={zoomOut}
                title="Zoom out (-25%)"
              >
                <ZoomOut size={15} />
                <span>Zoom out</span>
              </button>
              <button
                type="button"
                className="doc-preview-btn"
                onClick={rotate}
                title="Rotate 90° clockwise"
              >
                <RotateCw size={15} />
                <span>Rotate</span>
              </button>
              {(zoom !== 1 || rotation !== 0) && (
                <button
                  type="button"
                  className="doc-preview-btn btn-reset"
                  onClick={resetTransform}
                  title="Reset zoom and rotation"
                >
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            background: '#f8fafc',
            border: '1px solid var(--line, #e2e8f0)',
            borderRadius: '8px',
            padding: isPdf ? '0' : '12px',
            minHeight: '420px',
            overflow: 'auto',
          }}
        >
          {isPdf ? (
            <object
              data={doc.url}
              type="application/pdf"
              style={{ width: '100%', height: '72vh', border: 'none', borderRadius: '6px' }}
            >
              <iframe
                src={doc.url}
                title={fileName}
                style={{ width: '100%', height: '72vh', border: 'none', borderRadius: '6px' }}
              />
            </object>
          ) : isImage ? (
            <div style={{ overflow: 'auto', textAlign: 'center', width: '100%', maxHeight: '72vh', padding: zoom > 1 ? '40px' : '8px' }}>
              <img
                src={doc.url}
                alt={fileName}
                style={{
                  maxWidth: '100%',
                  maxHeight: '70vh',
                  objectFit: 'contain',
                  borderRadius: '6px',
                  boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)',
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                  transition: 'transform 0.15s ease-out',
                }}
              />
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--muted, #64748b)' }}>
              <FileText size={48} color="#2563eb" style={{ margin: '0 auto 12px', display: 'block' }} />
              <strong style={{ display: 'block', fontSize: '14px', color: '#172033' }}>{fileName}</strong>
              <p style={{ margin: '6px 0 0', fontSize: '12px' }}>This file type cannot be rendered directly in the preview window.</p>
              <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#94a3b8' }}>Please use the Download button below to open and view this file on your device.</p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line, #e2e8f0)', paddingTop: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--muted, #64748b)', fontWeight: 500 }}>
            {isPdf ? 'PDF Document' : isImage ? 'Image File' : 'Attachment'} {doc.sizeBytes ? `· ${formatSize(doc.sizeBytes)}` : ''}
          </span>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="secondary-button"
              style={{ height: '34px', padding: '0 12px', fontSize: '12px', gap: '6px' }}
              onClick={handleOpenExternal}
              title="Open in new tab"
            >
              <ExternalLink size={13} />
              Open in Tab
            </button>
            <button
              type="button"
              className="primary-button"
              style={{ height: '34px', padding: '0 14px', fontSize: '12px', gap: '6px' }}
              onClick={handleDownload}
            >
              <Download size={14} />
              Download
            </button>
            <button
              type="button"
              className="secondary-button"
              style={{ height: '34px', padding: '0 14px', fontSize: '12px' }}
              onClick={handleClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
