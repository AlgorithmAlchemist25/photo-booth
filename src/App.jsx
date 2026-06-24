import { useEffect, useRef, useState } from 'react'
import './App.css'

const filters = [
  { name: 'Classic', css: 'contrast(0.92) sepia(0.45) brightness(1.05)' },
  { name: 'Warm Glow', css: 'sepia(0.35) brightness(1.1) contrast(1.1)' },
  { name: 'Film', css: 'grayscale(0.2) contrast(1.15) saturate(0.8)' },
  { name: 'Fade', css: 'brightness(1.05) saturate(0.9) sepia(0.15)' },
  { name: 'Noir', css: 'grayscale(1) contrast(1.2) brightness(0.9)' },
  { name: 'Glow', css: 'brightness(1.15) saturate(1.2) sepia(0.1)' },
  { name: 'Retro', css: 'contrast(1.05) saturate(0.7) hue-rotate(-10deg)' },
  { name: 'Dusty', css: 'sepia(0.55) contrast(0.95) brightness(0.92)' },
]

function App() {
  const [stage, setStage] = useState('select')
  const [selectedCount, setSelectedCount] = useState(4)
  const [photos, setPhotos] = useState([])
  const [activeFilter, setActiveFilter] = useState(0)
  const [cameraError, setCameraError] = useState('')
  const [retakeIndex, setRetakeIndex] = useState(null)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)

  const canCapture = photos.length < selectedCount || retakeIndex !== null
  const canNext = photos.length === selectedCount

  const openCamera = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera not supported in this browser.')
      return
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      })
      streamRef.current = mediaStream
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
      }
    } catch (error) {
      setCameraError('Allow camera access or refresh to use the live preview.')
    }
  }

  useEffect(() => {
    if (stage !== 'capture') {
      return
    }

    openCamera()

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [stage])

  const capturePhoto = () => {
    if (!videoRef.current) {
      return
    }

    const width = 300
    const height = 480
    const canvas = canvasRef.current || document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return

    context.filter = filters[activeFilter].css
    context.drawImage(videoRef.current, 0, 0, width, height)
    const src = canvas.toDataURL('image/jpeg', 0.9)
    const nextPhoto = {
      id: `${Date.now()}-${photos.length}`,
      src,
      filter: filters[activeFilter].name,
    }

    if (retakeIndex !== null) {
      setPhotos((prev) => prev.map((item, index) => (index === retakeIndex ? nextPhoto : item)))
      setRetakeIndex(null)
      return
    }

    setPhotos((prev) => [...prev, nextPhoto])
  }

  const deletePhotoAtIndex = (index) => {
    setPhotos((prev) => prev.filter((_, itemIndex) => itemIndex !== index))
  }

  const retakePhotoAtIndex = (index) => {
    setRetakeIndex(index)
    if (stage !== 'capture') {
      setStage('capture')
    }
  }

  const movePhoto = (index, direction) => {
    setPhotos((prev) => {
      const next = [...prev]
      const swapIndex = index + direction
      if (swapIndex < 0 || swapIndex >= next.length) {
        return next
      }
      const temp = next[index]
      next[index] = next[swapIndex]
      next[swapIndex] = temp
      return next
    })
  }

  const startReview = () => {
    if (canNext) {
      setStage('review')
      setRetakeIndex(null)
    }
  }

  const startCapture = () => {
    setStage('capture')
    setPhotos([])
    setRetakeIndex(null)
    setCameraError('')
  }

  const downloadStrip = async () => {
    const stripWidth = 560
    const rowHeight = 210
    const stripHeight = photos.length * rowHeight + 100
    const canvas = document.createElement('canvas')
    canvas.width = stripWidth
    canvas.height = stripHeight
    const context = canvas.getContext('2d')
    if (!context) return

    context.fillStyle = '#1f1710'
    context.fillRect(0, 0, stripWidth, stripHeight)
    context.fillStyle = '#30231a'
    context.fillRect(20, 20, stripWidth - 40, stripHeight - 40)

    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index]
      const image = await new Promise((resolve) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.src = photo.src
      })
      const y = 40 + index * rowHeight
      context.fillStyle = '#1b130d'
      context.fillRect(40, y, stripWidth - 80, rowHeight - 20)
      context.drawImage(image, 40, y, stripWidth - 80, rowHeight - 20)
      context.fillStyle = '#e0cfa3'
      context.font = '18px Inter, system-ui, sans-serif'
      context.fillText(photo.filter, 50, y + rowHeight - 32)
    }

    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = 'vintage-photostrip.png'
    link.click()
  }

  const headerTitle =
    stage === 'select'
      ? 'Choose your strip length'
      : stage === 'capture'
      ? 'Capture your strip'
      : 'Review your photos'

  return (
    <div className="app-shell">
      <header className="hero-panel">
        <div>
          <span className="hero-pretitle">Vintage Booth</span>
          <h1>{headerTitle}</h1>
        </div>
      </header>

      {stage === 'select' && (
        <section className="selection-panel">
          <div className="strip-cards">
            {[4, 6, 8].map((option) => (
              <button
                key={option}
                type="button"
                className={`strip-card ${selectedCount === option ? 'selected' : ''}`}
                onClick={() => setSelectedCount(option)}
              >
                <span>{option}</span>
                <small>photos</small>
              </button>
            ))}
          </div>
          <button className="primary-button" onClick={() => setStage('capture')}>
            Start session
          </button>
        </section>
      )}

      {stage === 'capture' && (
        <section className="capture-layout">
          <div className="capture-main">
            <div className="camera-panel">
              <div className="camera-frame">
                {cameraError ? (
                  <div className="camera-fallback">
                    <p>{cameraError}</p>
                    <button type="button" onClick={() => window.location.reload()}>
                      Refresh camera
                    </button>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="camera-view"
                    style={{ filter: filters[activeFilter].css }}
                  />
                )}
              </div>
              <div className="camera-actions">
                <div className="camera-status">
                  <strong>{photos.length}/{selectedCount}</strong>
                  <span>Captured</span>
                </div>
                <button
                  type="button"
                  className="capture-button"
                  onClick={capturePhoto}
                  disabled={!canCapture || !!cameraError}
                >
                  {canCapture ? 'Capture photo' : 'Strip full'}
                </button>
              </div>
            </div>

            <div className="filter-panel">
              <div className="filter-header">
                <h2>Choose filter</h2>
                <p>Try a different look for each shot.</p>
              </div>
              <div className="filter-list">
                {filters.map((filter, index) => (
                  <button
                    key={filter.name}
                    type="button"
                    className={`filter-chip ${activeFilter === index ? 'active' : ''}`}
                    onClick={() => setActiveFilter(index)}
                    style={{ filter: filter.css }}
                  >
                    {filter.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <aside className="strip-preview">
            <div className="strip-header">
              <div>
                <h2>Photo strip</h2>
                <p>Hover for delete or retake.</p>
              </div>
              <span>{selectedCount} frames</span>
            </div>
            <div className="strip-list">
              {Array.from({ length: selectedCount }).map((_, index) => {
                const photo = photos[index]
                return (
                  <div key={index} className="strip-frame">
                    {photo ? (
                      <div className="photo-card">
                        <img src={photo.src} alt={`capture ${index + 1}`} />
                        <div className="photo-overlay">
                          <button
                            type="button"
                            onClick={() => deletePhotoAtIndex(index)}
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => retakePhotoAtIndex(index)}
                          >
                            Retake
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="photo-empty">
                        <span>Empty</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="strip-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={startReview}
                disabled={!canNext}
              >
                Next
              </button>
            </div>
          </aside>
        </section>
      )}

      {stage === 'review' && (
        <section className="review-layout">
          <div className="review-header">
            <div>
              <h2>Arrange your photos</h2>
              <p>Use the arrows below to change the order of the photos.</p>
            </div>
            <div className="review-actions">
              <button type="button" className="secondary-button" onClick={startCapture}>
                Retake all
              </button>
              <button type="button" className="primary-button" onClick={downloadStrip}>
                Download strip
              </button>
            </div>
          </div>

          <div className="review-grid">
            {photos.map((photo, index) => (
              <div key={photo.id} className="review-card">
                <img src={photo.src} alt={`selected ${index + 1}`} />
                <div className="review-meta">
                  <span>{photo.filter}</span>
                  <div className="review-buttons">
                    <button
                      type="button"
                      aria-label="Move left"
                      onClick={() => movePhoto(index, -1)}
                      disabled={index === 0}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      aria-label="Move right"
                      onClick={() => movePhoto(index, 1)}
                      disabled={index === photos.length - 1}
                    >
                      →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <canvas ref={canvasRef} className="hidden-canvas" />
    </div>
  )
}

export default App
