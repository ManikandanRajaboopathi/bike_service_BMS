const MAX_DIMENSION = 1200
const JPEG_QUALITY = 0.85

/**
 * Reads an image File using FileReader and compresses it via HTML Canvas.
 * Returns a Promise that resolves to a base64 JPEG Data URL.
 * Never rejects — gracefully falls back to the original base64 Data URL if canvas resizing fails.
 */
export function compressImage(file: File): Promise<string> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) {
      console.warn('[compressImage] Invalid file type:', file.type)
      resolve('')
      return
    }

    const reader = new FileReader()

    reader.onerror = (e) => {
      console.error('[compressImage] FileReader failed:', e)
      resolve('')
    }

    reader.onload = () => {
      const dataUrl = reader.result as string
      if (!dataUrl) {
        resolve('')
        return
      }

      // Load into image element to resize
      const img = new Image()

      img.onload = () => {
        try {
          let { width, height } = img
          if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height)
            width = Math.round(width * ratio)
            height = Math.round(height * ratio)
          }

          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            resolve(dataUrl)
            return
          }

          ctx.drawImage(img, 0, 0, width, height)
          const compressed = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
          resolve(compressed || dataUrl)
        } catch (err) {
          console.warn('[compressImage] Canvas compression exception, falling back to raw dataUrl:', err)
          resolve(dataUrl)
        }
      }

      img.onerror = (err) => {
        console.warn('[compressImage] Image element load error, falling back to raw dataUrl:', err)
        resolve(dataUrl)
      }

      img.src = dataUrl
    }

    reader.readAsDataURL(file)
  })
}
