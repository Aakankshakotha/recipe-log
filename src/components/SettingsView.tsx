import { Cloud, Download, HardDrive, Palette, Salad, Sparkles, Upload, Users } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Member, Theme } from '../types'
import { exportBackup, newId, readBackup, useStore } from '../store'
import { useNav } from '../nav'
import { useSyncState } from '../sync'
import { listImageIds } from '../lib/images'
import { photoIds } from '../lib/syncCore'
import { foodsStatus, refreshFoods } from '../lib/foodsSource'
import { syncAvailable } from '../lib/syncClient'
import { useFoodsVersion } from '../lib/useFoods'
import { ListInput, Photo, Segmented } from './ui'

export function SettingsView() {
  return (
    <section className="settings">
      <Appearance />
      <SyncSettings />
      <Family />
      <AiSettings />
      <Backup />
      <FoodList />
      <PhotoCheck />
    </section>
  )
}

function Appearance() {
  const store = useStore()
  return (
    <div className="card">
      <h3 className="settings-title">
        <Palette size={18} aria-hidden /> You & appearance
      </h3>
      <label className="field-row">
        <span>Your name</span>
        <input
          value={store.data.settings.name}
          onChange={(e) => store.updateSettings({ name: e.target.value })}
          placeholder="Shown in the greeting on Home"
        />
      </label>
      <Segmented<Theme>
        value={store.data.settings.theme}
        onChange={(theme) => store.updateSettings({ theme })}
        options={[
          { value: 'system', label: 'Auto' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />
    </div>
  )
}

function Family() {
  const store = useStore()
  const [name, setName] = useState('')

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    store.upsert('members', { id: newId(), name: name.trim(), avoid: [] })
    setName('')
  }

  return (
    <div className="card">
      <h3 className="settings-title">
        <Users size={18} aria-hidden /> Family
      </h3>
      <p className="muted small">
        Add who you cook for and what each person can't or won't eat. You'll get a warning on recipes and meals
        that contain those foods. Group words work too: <em>nuts, dairy, gluten, egg, shellfish, meat, non-veg,
        onion garlic</em>.
      </p>
      <ul className="list">
        {store.data.members.map((m) => (
          <MemberRow key={m.id} member={m} />
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        <button type="submit" disabled={!name.trim()}>
          Add person
        </button>
      </form>
    </div>
  )
}

function MemberRow({ member }: { member: Member }) {
  const store = useStore()
  return (
    <li className="member-row">
      <span className="avatar">{member.name.charAt(0).toUpperCase()}</span>
      <input
        className="member-name"
        value={member.name}
        onChange={(e) => store.upsert('members', { ...member, name: e.target.value })}
        aria-label="Name"
      />
      <ListInput
        value={member.avoid}
        onChange={(avoid) => store.upsert('members', { ...member, avoid })}
        placeholder="Avoids… e.g. peanuts, dairy"
      />
      <button
        className="icon-btn small"
        aria-label={`Remove ${member.name}`}
        onClick={() => confirm(`Remove ${member.name}?`) && store.remove('members', member.id)}
      >
        ✕
      </button>
    </li>
  )
}

function AiSettings() {
  const store = useStore()
  const key = store.data.settings.anthropicApiKey
  const [draft, setDraft] = useState(key)
  const [show, setShow] = useState(false)

  return (
    <div className="card">
      <h3 className="settings-title">
        <Sparkles size={18} aria-hidden /> AI recipe import
      </h3>
      <p className="muted small">
        Turn a photo of a cookbook page, a handwritten card or pasted text into a recipe. Uses Claude with your own
        Anthropic API key (get one at{' '}
        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
          console.anthropic.com
        </a>
        ; each import costs about a cent). The key is stored only in this browser and is never included in backups.
      </p>
      <div className="inline-form">
        <input
          type={show ? 'text' : 'password'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
        />
        <button type="button" className="ghost small" onClick={() => setShow(!show)}>
          {show ? 'Hide' : 'Show'}
        </button>
        <button
          type="button"
          disabled={draft.trim() === key}
          onClick={() => store.updateSettings({ anthropicApiKey: draft.trim() })}
        >
          Save
        </button>
      </div>
      {key && <p className="small good-text">✓ Key saved</p>}
    </div>
  )
}

function Backup() {
  const store = useStore()
  const nav = useNav()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const { recipes, meals } = store.data

  const restore = async (file: File | undefined) => {
    if (!file) return
    if (!confirm('Replace everything in the app with this backup?')) return
    setBusy(true)
    try {
      const next = await readBackup(file)
      store.replaceAll({ ...next, settings: { ...next.settings, anthropicApiKey: store.data.settings.anthropicApiKey } })
      nav.toast('Backup restored')
    } catch {
      alert('That file doesn’t look like a Recipe Log backup.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h3 className="settings-title">
        <HardDrive size={18} aria-hidden /> Backup
      </h3>
      <p className="muted small">
        Everything is saved in this browser only ({recipes.length} recipes, {meals.length} meals). Download a backup
        now and then — it includes photos — and use it to restore or move to another device.
      </p>
      <div className="row-actions">
        <button
          className="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await exportBackup(store.data)
            setBusy(false)
          }}
        >
          <Download size={15} aria-hidden /> Download backup
        </button>
        <button className="ghost" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={15} aria-hidden /> Restore from file
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            restore(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}

function SyncSettings() {
  const { state, signIn, signUp, signOut, syncNow } = useSyncState()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (state.status === 'unavailable') {
    return (
      <div className="card">
        <h3 className="settings-title">
          <Cloud size={18} aria-hidden /> Sync between devices
        </h3>
        <p className="muted small">
          Not set up. Your recipes are saved on this device only. See the README to connect a free Supabase database
          and keep your recipes on all your phones and laptops.
        </p>
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    if (mode === 'in') {
      setError(await signIn(email.trim(), password))
    } else {
      const result = await signUp(email.trim(), password)
      setError(result.error)
      setNotice(result.notice)
      if (result.notice) setMode('in')
    }
    setBusy(false)
    setPassword('')
  }

  const signedIn = state.status !== 'signed-out'
  return (
    <div className="card">
      <h3 className="settings-title">
        <Cloud size={18} aria-hidden /> Sync between devices
      </h3>
      {signedIn ? (
        <>
          <p className="small">
            Signed in as <strong>{state.email}</strong>.{' '}
            {state.status === 'syncing' && 'Syncing…'}
            {state.status === 'synced' && state.lastSynced && `Up to date, last checked ${state.lastSynced.toLocaleTimeString()}.`}
            {state.status === 'error' && <span className="error-text">Couldn't sync: {state.error}</span>}
          </p>
          {state.notice && <p className="nutri-unknown">{state.notice}</p>}
          <p className="muted small">
            Your recipes, cooks, family members and photos are kept in your account and shared with every device you sign
            in on. Only people with this login can see them. Theme and your API key stay on this device.
          </p>
          <div className="row-actions">
            <button className="ghost small" onClick={syncNow} disabled={state.status === 'syncing'}>
              Sync now
            </button>
            <button className="ghost small" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </>
      ) : (
        <form className="form" onSubmit={submit}>
          <p className="muted small">
            {mode === 'in'
              ? 'Sign in to see your recipes on every phone and laptop. Recipes saved on this device before you had an account are added to it. Signing in as a different account later shows only that account’s recipes.'
              : 'Create a free account to keep your own private recipe book on all your devices. Recipes already saved on this device are added to it.'}
          </p>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              minLength={mode === 'up' ? 8 : undefined}
              required
            />
            {mode === 'up' && <span className="hint">At least 8 characters</span>}
          </label>
          {error && <p className="error-text small">{error}</p>}
          {notice && <p className="small">{notice}</p>}
          <button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}
          </button>
          <button
            type="button"
            className="link small"
            onClick={() => {
              setMode(mode === 'in' ? 'up' : 'in')
              setError(null)
              setNotice(null)
            }}
          >
            {mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      )}
    </div>
  )
}

/** Read-only: what pictures this browser holds, and whether recipes and cooks can find theirs. */
function PhotoCheck() {
  const { data } = useStore()
  const [stored, setStored] = useState<string[] | null>(null)
  useEffect(() => {
    void listImageIds().then(setStored, () => setStored([]))
  }, [])

  if (!stored) return null
  const has = new Set(stored)
  const used = photoIds(data)
  const missing = used.filter((id) => !has.has(id))
  const unattached = stored.filter((id) => !used.includes(id))
  const recipePhotos = data.recipes.filter((r) => r.photoId).length
  const cookPhotos = data.meals.filter((m) => m.photoId).length

  return (
    <div className="card">
      <h3 className="settings-title">
        <HardDrive size={18} aria-hidden /> Photos check
      </h3>
      <ul className="photo-check">
        <li>
          Pictures stored in this browser: <strong>{stored.length}</strong>
        </li>
        <li>
          Recipes with a photo: <strong>{recipePhotos}</strong> · cooks and meals with a photo: <strong>{cookPhotos}</strong>
        </li>
        <li>
          Of those, picture file found: <strong>{used.length - missing.length}</strong> of <strong>{used.length}</strong>
          {missing.length > 0 && <span className="error-text"> ({missing.length} missing from this browser)</span>}
        </li>
        <li>
          Stored but not attached to any recipe or meal: <strong>{unattached.length}</strong>
        </li>
      </ul>
      {unattached.length > 0 && (
        <>
          <p className="muted small">These pictures are saved here but no recipe or meal points to them:</p>
          <div className="unattached-grid">
            {unattached.slice(0, 24).map((id) => (
              <Photo key={id} id={id} alt="Unattached picture" className="unattached-thumb" />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** Which list of foods the nutrition labels use: the built-in one, or the shared one from the database. */
function FoodList() {
  useFoodsVersion() // re-render when the list changes
  const [busy, setBusy] = useState(false)
  const [, bump] = useState(0)
  const status = foodsStatus()

  const refresh = async () => {
    setBusy(true)
    await refreshFoods()
    setBusy(false)
    bump((n) => n + 1)
  }

  const missingTable = status.error && /foods|relation|schema cache|404/i.test(status.error)
  return (
    <div className="card">
      <h3 className="settings-title">
        <Salad size={18} aria-hidden /> Food list
      </h3>
      <p className="small">
        <strong>{status.total}</strong> foods for the nutrition labels
        {status.fromDatabase > 0
          ? `, including ${status.fromDatabase} from your database${status.updated ? ` (updated ${status.updated.toLocaleTimeString()})` : ''}.`
          : ', all built in.'}
      </p>
      {!syncAvailable && <p className="muted small">The shared database list isn&apos;t connected on this copy of the app.</p>}
      {status.error && (
        <p className="error-text small">
          Couldn&apos;t load the database list ({status.error}). Using what the app already has.
          {missingTable && ' If you haven\'t yet, run supabase/foods.sql in Supabase.'}
        </p>
      )}
      <p className="muted small">
        To add or change a food for every device, edit the <code>foods</code> table in Supabase (Table Editor). Spellings
        must be exact: a misspelt ingredient isn&apos;t recognised.
      </p>
      {syncAvailable && (
        <div className="row-actions">
          <button className="ghost small" onClick={() => void refresh()} disabled={busy}>
            {busy ? 'Loading…' : 'Refresh the list'}
          </button>
        </div>
      )}
    </div>
  )
}
