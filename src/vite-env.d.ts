/// <reference types="vite/client" />

/**
 * Augments the global Window interface with the Electron IPC bridge
 * that is exposed by the preload script via contextBridge.
 */
interface Window {
  electron: import('../electron/preload').ElectronAPI
}
