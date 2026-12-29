import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { runInNewContext } from 'node:vm'
import { apply } from '../index.js'

function home(t) {
  const prev = process.env.DSH_HOME
  const dir = mkdtempSync(join(tmpdir(), 'notes-wall-test-'))
  process.env.DSH_HOME = dir
  t.after(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    rmSync(dir, { recursive: true, force: true })
  })
  mkdirSync(join(dir, 'notes-wall'))
  return join(dir, 'notes-wall', 'notes.json')
}

function mount(t) {
  let route
  apply({
    effect: fn => t.after(fn()),
    webServer: { register(r) { route = r; return () => { route = null } } },
  })
  assert.equal(route.path, '/plugin/notes-wall')
  return async (op, site = 'same-origin', expected = 200) => {
    const req = Readable.from(op ? [Buffer.from(JSON.stringify(op))] : [])
    Object.assign(req, {
      url: route.path + (op ? '/op' : '/state'), method: op ? 'POST' : 'GET',
      socket: { remoteAddress: '127.0.0.1' },
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site },
    })
    let result
    await route.handler(req, {
      writeHead(status) { assert.equal(status, expected) },
      end(data) { result = JSON.parse(data) },
    })
    return result
  }
}

test('legacy arrays and current documents preserve notes on edit and reload', async t => {
  const file = home(t)
  const old = { id: 'old', text: '原便签', color: 'mint', pinned: true, createdAt: 123 }
  writeFileSync(file, JSON.stringify([old]))
  const request = mount(t)
  const saved = await request({ type: 'update', id: old.id, width: 320, format: { bold: true } })
  const created = await request({ type: 'create', text: 'new' })
  const reload = mount(t)
  const { notes } = await reload()
  assert.equal(notes.length, 2)
  assert.deepEqual(notes[1], saved.note)
  for (const [key, value] of Object.entries(old)) assert.equal(notes[1][key], value)
  assert.equal(notes[1].format.bold, true)
  assert.equal(notes[1].width, 320)
  await reload({ type: 'delete', id: created.note.id })
  assert.deepEqual((await mount(t)()).notes, [saved.note])
})

test('cross-site edits are refused without writing the document', async t => {
  const file = home(t)
  writeFileSync(file, '[]')
  const result = await mount(t)({ type: 'create', text: 'blocked' }, 'cross-site', 403)
  assert.equal(result.error, 'cross-origin')
  assert.equal(readFileSync(file, 'utf8'), '[]')
})

test('client registers and releases both seats and locale dictionaries', () => {
  const dispose = [], seats = new Map(), locales = new Set()
  const ctx = {
    effect: f => dispose.push(f()),
    locale: {
      bind: () => key => key,
      register(ns, lang) { locales.add(lang); return () => locales.delete(lang) },
    },
    slots: {
      inject: (name, f) => dispose.push(f()),
      register(slot, component) {
        assert.equal(typeof component, 'function')
        seats.set(slot.name, slot.id ?? slot.key)
        return () => seats.delete(slot.name)
      },
    },
  }
  let mod
  const window = { __ModuleLoader__: { load(value) { mod = value } } }
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window })
  assert.equal(mod.id, '@local/notes-wall')
  mod.factory(name => { assert.equal(name, 'react'); return {} }).apply(ctx)
  assert.equal(seats.get('sidebar.panellist'), 'notes-wall')
  assert.equal(seats.get('main'), 'notes-wall')
  assert.ok(locales.has('zh') && locales.has('en'))
  for (const fn of dispose.reverse()) fn()
  assert.equal(seats.size + locales.size, 0)
})
