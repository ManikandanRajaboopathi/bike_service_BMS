/**
 * Preload script — runs in a privileged context before the renderer loads.
 * Exposes a minimal, typed API to the renderer via contextBridge.
 * This is the ONLY communication channel between renderer and main process.
 */

import { contextBridge, ipcRenderer } from 'electron'

// ─── Type definitions (shared with renderer via window.electron) ─────────────

export type ElectronAPI = {
  /** Returns the current application version */
  getAppVersion: () => Promise<string>

  /**
   * Send a one-way message to the main process.
   * @param channel - The IPC channel name
   * @param args    - Optional arguments
   */
  send: (channel: string, ...args: unknown[]) => void

  /**
   * Invoke a handler in the main process and await its response.
   * @param channel - The IPC channel name
   * @param args    - Optional arguments
   */
  invoke: <T = unknown>(channel: string, ...args: unknown[]) => Promise<T>

  /**
   * Listen for a message from the main process.
   * @param channel  - The IPC channel name
   * @param listener - Callback invoked when the message arrives
   * @returns A cleanup function to remove the listener
   */
  on: (
    channel: string,
    listener: (...args: unknown[]) => void
  ) => () => void
}

// ─── Allowed IPC channels ────────────────────────────────────────────────────
// Allowlists prevent the renderer from calling arbitrary IPC channels.

const ALLOWED_INVOKE_CHANNELS: readonly string[] = [
  'app:version',
  'app:reload',
  // DB Backup & Restore
  'db:backup',
  'db:restore',
  'db:listLocalBackups',
  // Yards
  'yards:getAll',
  'yards:add',
  'yards:update',
  'yards:delete',
  // Bikes
  'bikes:getAll',
  'bikes:add',
  'bikes:update',
  'bikes:delete',
  'bikes:sell',
  'bikes:updateStatus',
  // Sales
  'sales:getAll',
  'sales:delete',
  // Workers
  'workers:getAll',
  'workers:add',
  'workers:update',
  'workers:delete',
  // Attendance
  'attendance:getByMonth',
  'attendance:mark',
  // Expenses
  'expenses:getAll',
  'expenses:add',
  'expenses:update',
  'expenses:delete',
]

const ALLOWED_SEND_CHANNELS: readonly string[] = [
  // Add one-way send channels here
]

const ALLOWED_RECEIVE_CHANNELS: readonly string[] = [
  // Add channels the renderer can listen to here
]

// ─── Expose API ──────────────────────────────────────────────────────────────

const electronAPI: ElectronAPI = {
  getAppVersion: () => ipcRenderer.invoke('app:version'),

  send: (channel, ...args) => {
    if (ALLOWED_SEND_CHANNELS.includes(channel)) {
      ipcRenderer.send(channel, ...args)
    } else {
      console.warn(`[Preload] Blocked send on unauthorized channel: "${channel}"`)
    }
  },

  invoke: (channel, ...args) => {
    if (ALLOWED_INVOKE_CHANNELS.includes(channel)) {
      return ipcRenderer.invoke(channel, ...args)
    }
    return Promise.reject(
      new Error(`[Preload] Invoke blocked on unauthorized channel: "${channel}"`)
    )
  },

  on: (channel, listener) => {
    if (!ALLOWED_RECEIVE_CHANNELS.includes(channel)) {
      console.warn(`[Preload] Blocked listener on unauthorized channel: "${channel}"`)
      return () => { }
    }
    const wrapped = (_event: Electron.IpcRendererEvent, ...args: unknown[]) =>
      listener(...args)
    ipcRenderer.on(channel, wrapped)
    return () => ipcRenderer.removeListener(channel, wrapped)
  }
}

contextBridge.exposeInMainWorld('electron', electronAPI)
