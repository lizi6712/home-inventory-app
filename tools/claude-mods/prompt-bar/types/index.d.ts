export type Saved = {
  original: string
  rewrite: string
  isShowingOriginal: boolean
  warning: string
}

declare module 'claude-code' {
  interface PluginState {
    'prompt-bar': { tick: number; isBusy: boolean; saved: Saved | null }
  }
}
