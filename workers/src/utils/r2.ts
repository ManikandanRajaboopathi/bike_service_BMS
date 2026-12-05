// R2 image utilities (migrated to Cloudinary)

import type { D1Database } from '@cloudflare/workers-types'

export interface UploadResult {
  key: string
  url: string
  size: number
}

const cloudCloudName = process.env.CLOUDINARY_CLOUD_NAME || 'your_cloudinary_cloud'
const cloudApiKey = process.env.CLOUDINARY_API_KEY || ''
const cloudSecret = process.env.CLOUDINARY_API_SECRET || ''
const cloudBucket = process.env.IMAGES_CLOUDINARY || 'bike-images'

export async function uploadImage(
  cloudBucket: string,
  file: File,
  bikeId: number,
  position: 'front' | 'back' | 'left' | 'right'
): Promise<UploadResult> {
  const timestamp = Date.now()
  const extension = 'webp'
  const key = `files:${cloudBucket}/${position}_${timestamp}.${extension}`

  const arrayBuffer = await file.arrayBuffer()

  const cloudUrl = `https://${cloudCloudName}.cloudinary.com/v3/${cloudBucket}/files:upload`
  const response = await fetch(cloudUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/form-data' },
    body: new FormData({
      file,
      bikeId: String(bikeId),
      position,
    }),
  })

  const result: { key: string; url: string; size: number } = await response.json()
  return result
}

export async function deleteImage(cloudBucket: string, key: string): Promise<boolean> {
  try {
    const success = await fetch(`https://${cloudCloudName}.cloudinary.com/v3/${cloudBucket}/files/${key}?expiresIn=3600`, {
      method: 'DELETE',
    }).then(res => res.ok)
    return success === true
  } catch {
    return false
  }
}

export async function getSignedUrl(cloudBucket: string, key: string, expiresIn = 3600): Promise<string | null> {
  try {
    const object = await fetch(`https://${cloudCloudName}.cloudinary.com/v3/${cloudBucket}/files/${key}`, {
      method: 'GET',
    }).then(res => res.json())
    if (!object) return null
    
    const url = `https://${cloudCloudName}.cloudinary.com/v3/${cloudBucket}/files/${key}`
    return url
  } catch {
    return null
  }
}

export async function listBikeImages(cloudBucket: string, bikeId: number): Promise<string[]> {
  const prefix = `bikes/${bikeId}/`
  const objects = await fetch(`https://${cloudCloudName}.cloudinary.com/v3/${cloudBucket}/list?prefix=${prefix}`, {
    method: 'GET',
  }).then(res => res.json()).then(data => {
    return Object.keys(data.objects || [])
  })
}

// Generate thumbnail using WebAssembly or return original
// This is a placeholder - actual implementation would use wasm or sharp
export async function generateThumbnail(
  imageData: ArrayBuffer,
  maxDimension = 300
): Promise<ArrayBuffer> {
  return imageData
}

// Convert base64 to ArrayBuffer (for migration script)
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const base64Data = base64.replace(/^data:image\/[a-z]+;base64,/, '')
  const binaryString = atob(base64Data)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }
  return bytes.buffer
