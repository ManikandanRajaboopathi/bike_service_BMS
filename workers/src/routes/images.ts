// Images routes (Cloudinary)

import type { Env } from '../middleware/auth'
import { uploadImage, deleteImage, getSignedUrl, listBikeImages, base64ToArrayBuffer } from '../utils/r2'
import { jsonResponse, errorResponse } from '../utils/helpers'
import { BIKES_QUERIES } from '../db/queries'

export async function imagesRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method

  // POST /api/images/upload - Upload image
  if (path === '/api/images/upload' && method === 'POST') {
    return handleUpload(request, env)
  }

  // POST /api/images/migrate - Migrate base64 images to Cloudinary (admin only)
  if (path === '/api/images/migrate' && method === 'POST') {
    return handleMigrate(request, env)
  }

  // GET /api/images/:key - Get signed URL or serve image
  const getMatch = path.match(/^\/api\/images\/(.+)$/)
  if (getMatch && method === 'GET') {
    return handleGetImage(env, decodeURIComponent(getMatch[1]))
  }

  // DELETE /api/images/:key - Delete image
  const deleteMatch = path.match(/^\/api\/images\/(.+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteImage(env, decodeURIComponent(deleteMatch[1]))
  }

  return errorResponse('Not found', 404)
}

async function handleUpload(request: Request, env: Env): Promise<Response> {
  try {
    const contentType = request.headers.get('Content-Type')
    if (!contentType || !contentType.includes('multipart/form-data')) {
      return errorResponse('Content-Type must be multipart/form-data', 400)
    }

    const formData = await request.formData()
    const file = formData.get('file') as File
    const bikeId = parseInt(formData.get('bikeId') as string)
    const position = formData.get('position') as 'front' | 'back' | 'left' | 'right'

    if (!file || !bikeId || !position) {
      return errorResponse('Missing required fields: file, bikeId, position', 400)
    }

    if (!['front', 'back', 'left', 'right'].includes(position)) {
      return errorResponse('Position must be one of: front, back, left, right', 400)
    }

    if (!file.type.startsWith('image/')) {
      return errorResponse('File must be an image', 400)
    }

    if (file.size > 10 * 1024 * 1024) {
      return errorResponse('File size must be less than 10MB', 400)
    }

    const result = await uploadImage(env.IMAGES_CLOUDINARY ?? '', file, bikeId, position)

    return jsonResponse(result, 201)
  } catch (err) {
    console.error('[Images] Upload error:', err)
    return errorResponse('Failed to upload image', 500)
  }
}

async function handleMigrate(request: Request, env: Env): Promise<Response> {
  try {
    // Verify admin session (already done by middleware)
    const user = (request as any).user
    if (!user || user.username !== 'admin') {
      return errorResponse('Admin access required', 403)
    }

    // Fetch all bikes with base64 images
    const bikesResult = await env.DB.prepare(BIKES_QUERIES.getAll).all()
    const bikes = bikesResult.results || []

    let success = 0
    let failed = 0
    const errors: string[] = []

    for (const bike of bikes) {
      const positions = [
        { key: 'image_front', position: 'front' },
        { key: 'image_back', position: 'back' },
        { key: 'image_left', position: 'left' },
        { key: 'image_right', position: 'right' },
      ]

      for (const { key, position } of positions) {
        const base64 = bike[key]
        if (!base64 || typeof base64 !== 'string' || !base64.startsWith('data:image/')) {
          continue
        }

        try {
          const arrayBuffer = base64ToArrayBuffer(base64)
          const file = new File([arrayBuffer], `${position}.webp`, { type: 'image/webp' })
          const result = await uploadImage(env.IMAGES_CLOUDINARY ?? '', file, bike.id, position)

          // Update bike record with Cloudinary URL
          const r2Url = `https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${env.IMAGES_CLOUDINARY ?? 'bike-images'}/files:${key}_${Date.now()}.webp`
          await env.DB.prepare(`UPDATE bikes SET ${key} = ? WHERE id = ?`).bind(r2Url, bike.id).run()

          success++
        } catch (err) {
          failed++
          errors.push(`Bike ${bike.id} ${position}: ${err}`)
        }
      }
    }

    return jsonResponse({ success, failed, errors, message: `Migration complete: ${success} uploaded, ${failed} failed` })
  } catch (err) {
    console.error('[Images] Migration error:', err)
    return errorResponse('Failed to migrate images', 500)
  }
}

async function handleGetImage(env: Env, key: string): Promise<Response> {
  try {
    const object = await fetch(`https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${env.IMAGES_CLOUDINARY ?? 'bike-images'}/files/${key}`, {
      method: 'GET',
    }).then(res => res.json())
    if (!object) {
      return errorResponse('Image not found', 404)
    }

    const headers = new Headers()
    headers.set('Content-Type', object.httpMetadata?.contentType || 'image/webp')
    headers.set('Cache-Control', 'public, max-age=31536000')
    headers.set('ETag', object.httpMetadata?.etag || '')

    return new Response(object.body, { headers })
  } catch (err) {
    console.error('[Images] GET error:', err)
    return errorResponse('Failed to get image', 500)
  }
}

async function handleDeleteImage(env: Env, key: string): Promise<Response> {
  try {
    const success = await fetch(`https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${env.IMAGES_CLOUDINARY ?? 'bike-images'}/files/${key}`, {
      method: 'DELETE',
    }).then(() => true).catch(() => false)

    if (!success) {
      return errorResponse('Image not found', 404)
    }

    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Images] DELETE error:', err)
    return errorResponse('Failed to delete image', 500)
  }
}

// Migration helper: upload base64 images from D1 to Cloudinary and collect keys
export async function migrateBase64Images(env: Env, bikes: any[]): Promise<{
  success: number
  failed: number
  errors: string[]
}> {
  let success = 0
  let failed = 0
  const errors: string[] = []

  for (const bike of bikes) {
    const positions = [
      { key: 'image_front', position: 'front' },
      { key: 'image_back', position: 'back' },
      { key: 'image_left', position: 'left' },
      { key: 'image_right', position: 'right' },
    ]

    for (const { key, position } of positions) {
      const base64 = bike[key]
      if (!base64 || typeof base64 !== 'string' || !base64.startsWith('data:image/')) {
        continue
      }

      try {
        const arrayBuffer = base64ToArrayBuffer(base64)
        const file = new File([arrayBuffer], `${position}.webp`, { type: 'image/webp' })
        const result = await uploadImage(env.IMAGES_CLOUDINARY ?? '', file, bike.id, position)

        // Update bike record with Cloudinary URL
        const r2Url = `https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${env.IMAGES_CLOUDINARY ?? 'bike-images'}/files:${key}_${Date.now()}.webp`
        await env.DB.prepare(`UPDATE bikes SET ${key} = ? WHERE id = ?`).bind(r2Url, bike.id).run()

        success++
      } catch (err) {
        failed++
        errors.push(`Bike ${bike.id} ${position}: ${err}`)
      }
    }
  }

  return { success, failed, errors }
}
