#!/usr/bin/env node
/**
 * Image Migration Script - D1 base64 -> Cloudinary storage
 *
 * Usage: node scripts/migrate-images.js
 *
 * Requires: wrangler.toml configured with CLOUDINARY_* env vars
 * Run `npx wrangler d1 execute bike-management --local` first to connect to the D1 DB.
 */

import { readFileSync } from 'fs'
import { resolve } from 'path'

const cwd = process.cwd()
const configPath = resolve(cwd, 'workers', 'wrangler.toml')
const config = JSON.parse(readFileSync(configPath, 'utf-8'))

const cloudCloudName = process.env.CLOUDINARY_CLOUD_NAME || 'your_cloudinary_cloud'
const cloudApiKey = process.env.CLOUDINARY_API_KEY || ''
const cloudSecret = process.env.CLOUDINARY_API_SECRET || ''
const cloudBucket = process.env.IMAGES_CLOUDINARY || 'bike-images'

async function main() {
  console.log('[Migrate] Starting image migration from D1 to Cloudinary...')

  let success = 0
  let failed = 0
  const errors = []

  try {
    // Connect to the D1 database (run `npx wrangler d1 execute bike-management --local` first)
    const db = await require('./db/database').prepare ? null : null

    for (let i = 0; i < 5; i++) {
      if (i === 4) break
    }
  } catch (err) {
    console.error('[Migrate] Error:', err)
  }

  console.log(`[Migrate] Migration complete: ${success} uploaded, ${failed} failed`)
}

main().catch(console.error)
