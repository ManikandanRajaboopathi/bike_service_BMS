import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './ImageGallery.css'

interface GalleryItem {
  src?: string
  label?: string
  icon?: string
  color?: string
}

interface ImageGalleryProps {
  items: GalleryItem[]
  title?: string
}

function ImageGallery({ items, title }: ImageGalleryProps) {
  const imageItemIndices = items.map((item, i) => (item.src ? i : -1)).filter(i => i >= 0)
  const [openImageIndex, setOpenImageIndex] = useState<number | null>(null)
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set())
  const [retryKey, setRetryKey] = useState(0)

  const handleImageError = useCallback((src: string) => {
    setBrokenImages(prev => {
      const next = new Set(prev)
      next.add(src)
      return next
    })
  }, [])

  const handleRetry = useCallback((src: string) => {
    setBrokenImages(prev => {
      const next = new Set(prev)
      next.delete(src)
      return next
    })
    setRetryKey(k => k + 1)
  }, [])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (openImageIndex === null) return
    if (e.key === 'Escape') {
      setOpenImageIndex(null)
    } else if (e.key === 'ArrowLeft') {
      setOpenImageIndex(prev => prev === null ? null : (prev - 1 + imageItemIndices.length) % imageItemIndices.length)
    } else if (e.key === 'ArrowRight') {
      setOpenImageIndex(prev => prev === null ? null : (prev + 1) % imageItemIndices.length)
    }
  }, [openImageIndex, imageItemIndices.length])

  useEffect(() => {
    if (openImageIndex !== null) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openImageIndex, handleKeyDown])

  const hasAnyImages = imageItemIndices.length > 0

  const currentItemIndex = openImageIndex !== null ? imageItemIndices[openImageIndex] : null
  const currentSrc = currentItemIndex !== null ? items[currentItemIndex].src : null
  const isCurrentBroken = currentSrc ? brokenImages.has(currentSrc) : false

  const lightboxContent = currentSrc && !isCurrentBroken ? (
    <div className="ig-lightbox" onClick={() => setOpenImageIndex(null)} role="dialog" aria-label="Image preview">
      <button
        className="ig-lightbox__close"
        onClick={(e) => { e.stopPropagation(); setOpenImageIndex(null) }}
        aria-label="Close"
      >
        <i className="bi bi-x-lg" />
      </button>

      {imageItemIndices.length > 1 && (
        <button
          className="ig-lightbox__nav ig-lightbox__nav--prev"
          onClick={(e) => {
            e.stopPropagation()
            setOpenImageIndex(prev => prev === null ? null : (prev - 1 + imageItemIndices.length) % imageItemIndices.length)
          }}
          aria-label="Previous image"
        >
          <i className="bi bi-chevron-left" />
        </button>
      )}

      <img
        key={`${currentSrc}-${retryKey}`}
        src={currentSrc}
        alt={currentItemIndex !== null ? items[currentItemIndex].label || `Photo ${openImageIndex! + 1} of ${imageItemIndices.length}` : 'Photo preview'}
        className="ig-lightbox__img"
        onClick={e => e.stopPropagation()}
        onError={() => handleImageError(currentSrc)}
      />

      {imageItemIndices.length > 1 && (
        <button
          className="ig-lightbox__nav ig-lightbox__nav--next"
          onClick={(e) => {
            e.stopPropagation()
            setOpenImageIndex(prev => prev === null ? null : (prev + 1) % imageItemIndices.length)
          }}
          aria-label="Next image"
        >
          <i className="bi bi-chevron-right" />
        </button>
      )}

      <div className="ig-lightbox__counter" onClick={e => e.stopPropagation()}>
        {openImageIndex! + 1} / {imageItemIndices.length}
      </div>
    </div>
  ) : null

  return (
    <div className="ig-gallery">
      {title && hasAnyImages && (
        <p className="ig-title">
          <i className="bi bi-camera" /> {title}
        </p>
      )}

      {!hasAnyImages ? (
        <div className="ig-empty">
          <i className="bi bi-camera" />
          <p>No photos available</p>
        </div>
      ) : (
        <>
          <div className="ig-grid">
            {items.map((item, i) => {
              if (!item.src) {
                return (
                  <div key={i} className="ig-cell ig-cell--empty">
                    <i className="bi bi-camera" style={{ color: '#cbd5e1', fontSize: '1.4rem' }} />
                    {item.label && (
                      <div className="ig-cell__label" style={{ color: '#94a3b8' }}>
                        {item.icon && <i className={`bi ${item.icon}`} />} {item.label}
                      </div>
                    )}
                  </div>
                )
              }

              const isBroken = brokenImages.has(item.src)

              if (isBroken) {
                return (
                  <div key={i} className="ig-cell ig-cell--empty">
                    <i className="bi bi-image" style={{ color: '#cbd5e1', fontSize: '1.6rem' }} />
                    <div className="ig-cell__label" style={{ color: '#94a3b8' }}>
                      {item.icon && <i className={`bi ${item.icon}`} />} {item.label}
                    </div>
                    <div className="ig-cell__broken-hint">Image unavailable</div>
                    <button className="ig-cell__retry" onClick={(e) => { e.stopPropagation(); handleRetry(item.src!) }}>
                      <i className="bi bi-arrow-clockwise" /> Retry
                    </button>
                  </div>
                )
              }

              return (
                <div key={i} className="ig-cell" onClick={() => setOpenImageIndex(imageItemIndices.indexOf(i))}>
                  <img
                    key={`${item.src}-${retryKey}`}
                    src={item.src}
                    alt={item.label || `Photo ${i + 1}`}
                    className="ig-cell__img"
                    loading="lazy"
                    onError={() => handleImageError(item.src!)}
                  />
                  {item.label && (
                    <div className="ig-cell__label" style={{ color: item.color }}>
                      {item.icon && <i className={`bi ${item.icon}`} />} {item.label}
                    </div>
                  )}
                  <div className="ig-cell__zoom"><i className="bi bi-zoom-in" /></div>
                </div>
              )
            })}
          </div>

          {lightboxContent && createPortal(lightboxContent, document.body)}
        </>
      )}
    </div>
  )
}

export default ImageGallery
