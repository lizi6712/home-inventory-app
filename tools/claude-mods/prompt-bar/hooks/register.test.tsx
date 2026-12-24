import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-bar',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 19 },
    view: {},
  },
} as const

const SURFACES = ['terminal', 'desktop'] as const
const HOUR = 3_600_000

type World = { usage: any; box: string; calls: number; reply: string; edit?: string }

function world(on: any, state: World) {
  mock.clock(on, { now: 1_000_000 })
  on('session.usage', () => ({ value: state.usage }))
  on('session.model', () => ({ value: 'test-model' }))
  on('prompt.read', () => ({ value: { text: state.box, cursor: state.box.length } }))
  on('prompt.fill', (_: unknown, e: any) => {
    state.box = e.text

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('model.complete', () => {
    state.calls += 1
    if (state.edit !== undefined) state.box = state.edit

    return {
      value: {
        isAnswered: true,
        text: state.reply,
        usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      },
    }
  })
  on('ui.toast', () => ({ value: undefined }))
}

const full = {
  startedAt: 0,
  context: { tokens: 46000, window: 200000, percent: 23 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 48.5 },
    { kind: 'seven_day', percentUsed: 91 },
  ],
  promptCache: { isWarm: true, expiresAt: 1_000_000 + HOUR - 8 * 60_000, ttl: '1h' },
}

const texts = async (ui: any) =>
  (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join(' | ')

for (const surface of SURFACES) {
  test(`${surface}: shows the engine's figures, no model call`, async ($, on) => {
    const state: World = { usage: full, box: '', calls: 0, reply: '' }
    world(on, state)
    const ui = await $.ui.mount({ ...BAND, surface })
    const all = await texts(ui)

    expect(all).toContain('23%')
    expect(all).toContain('48.5%')
    expect(all).toContain('91%')
    expect(all).toContain('Cache warm 52m left (1h)')
    expect(all).not.toContain('n/a')
    expect(state.calls).toBe(0)
    await ui.unmount()
  })

  test(`${surface}: missing figures read n/a with a reason`, async ($, on) => {
    const state: World = {
      usage: { startedAt: 0, context: { window: 200000 }, rateLimits: [] },
      box: '',
      calls: 0,
      reply: '',
    }
    world(on, state)
    const ui = await $.ui.mount({ ...BAND, surface })
    const all = await texts(ui)

    expect(all).toContain('Cache n/a')
    expect(all).toMatch(/Context.*n\/a/)
    expect(all).toContain('subscription only')
    expect(all).not.toContain('%')
    await ui.unmount()
  })

  test(`${surface}: expired cache is cold, reset window is n/a`, async ($, on) => {
    const state: World = {
      usage: {
        ...full,
        rateLimits: [{ kind: 'five_hour', percentUsed: 80, resetsAt: new Date(0).toISOString() }],
        promptCache: { isWarm: true, expiresAt: 999_999, ttl: '1h' },
      },
      box: '',
      calls: 0,
      reply: '',
    }
    world(on, state)
    const ui = await $.ui.mount({ ...BAND, surface })
    const all = await texts(ui)

    expect(all).toContain('Cache cold')
    expect(all).toContain('window reset')
    expect(all).not.toContain('80%')
    await ui.unmount()
  })

  test(`${surface}: rewrite, warn on changed facts, restore, keep edits`, async ($, on) => {
    const state: World = { usage: full, box: 'check the 1250 gap', calls: 0, reply: 'Investigate the gap of 99.' }
    world(on, state)
    const ui = await $.ui.mount({ ...BAND, surface })

    await ui.press({ key: 'master' })
    expect(state.calls).toBe(1)
    expect(state.box).toBe('Investigate the gap of 99.')
    expect(await texts(ui)).toContain('missing: 1250')
    expect(await texts(ui)).toContain('new: 99')

    state.box = 'my edited rewrite'
    await ui.press({ key: 'swap' })
    expect(state.box).toBe('check the 1250 gap')
    await ui.press({ key: 'swap' })
    expect(state.box).toBe('my edited rewrite')
    await ui.unmount()
  })

  test(`${surface}: leaves the box alone when it should`, async ($, on) => {
    const state: World = { usage: full, box: '   ', calls: 0, reply: 'x' }
    world(on, state)
    const ui = await $.ui.mount({ ...BAND, surface })

    await ui.press({ key: 'master' })
    state.box = '/compact'
    await ui.press({ key: 'master' })
    expect(state.calls).toBe(0)

    state.box = 'see [Pasted text #1 +20 lines]'
    state.reply = 'Review it.'
    await ui.press({ key: 'master' })
    expect(state.box).toBe('see [Pasted text #1 +20 lines]')

    state.box = 'first'
    state.edit = 'typed while waiting'
    await ui.press({ key: 'master' })
    expect(state.box).toBe('typed while waiting')
    await ui.unmount()
  })
}
