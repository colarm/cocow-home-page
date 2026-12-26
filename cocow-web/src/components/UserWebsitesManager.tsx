import SiteLogo from './SiteLogo'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useI18n } from '../i18n/I18nContext'
import {
  fetchUserWebsites,
  fetchWebsites,
  addUserWebsite,
  removeUserWebsite,
  patchUserWebsite,
  reorderUserWebsites,
} from '../api'
import type { UserWebsite, Website } from '../types'
import './UserWebsitesManager.css'

interface UserWebsitesManagerProps {
  onChange: () => void
  onClose: () => void
}

export default function UserWebsitesManager({ onChange, onClose }: UserWebsitesManagerProps) {
  const { t } = useI18n()
  const [userWebsites, setUserWebsites] = useState<UserWebsite[]>([])
  const [catalog, setCatalog] = useState<Website[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<'invalidUrl' | 'duplicateUrl' | 'loadFailed' | 'saveFailed' | 'removeFailed' | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAddSearch, setShowAddSearch] = useState(false)
  const [directory, setDirectory] = useState(false)
  const [expanded, setExpanded] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [filter, setFilter] = useState('')
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<Website | null>(null)
  const openForm = (site: Website | null) => {
    setExpanded('')
    setDirectory(false)
    setEditing(site)
    setName(site?.name ?? '')
    setUrl(site?.url ?? '')
    setSearchQuery('')
    setError(null)
    setShowAddSearch(true)
  }
  const [saving, setSaving] = useState(false)
  const panelRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = panelRef.current!
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])

  // Fetch data
  useEffect(() => {
    Promise.all([fetchUserWebsites(), fetchWebsites(undefined, true)])
      .then(([uw, cat]) => {
        setUserWebsites(uw)
        setCatalog(cat)
        setError(null)
      })
      .catch(() => setError('loadFailed'))
      .finally(() => setLoading(false))
  }, [])

  const matches = (site: Website, query: string) =>
    [site.name, site.url].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  const ids = new Set(userWebsites.map(item => item.websiteId))
  const addResults = catalog.filter(site => !ids.has(site.id) && matches(site, searchQuery))
  const visible = userWebsites.filter(item => matches(item.website, filter))

  const handleSave = async (website?: Website) => {
    setSaving(true)
    setError(null)
    try {
      const raw = url.trim()
      const address = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw
      const parsed = URL.parse(address)
      if (!website && (!parsed || !['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)) {
        setError('invalidUrl')
        return
      }
      if (editing) {
        const updated = await patchUserWebsite(editing.id, { url: address, name })
        setUserWebsites(prev => prev.map(w => w.id === updated.id ? updated : w))
        setEditing(null)
      } else {
        const entry = await addUserWebsite(website?.id ?? { url: address, name })
        setUserWebsites(prev => prev.some(w => w.websiteId === entry.websiteId) ? prev : [...prev, entry])
      }
      onChange()
      setFilter('')
      setUrl('')
      setName('')
      setSearchQuery('')
      setShowAddSearch(false)
    } catch (err) {
      setError(err instanceof Error && err.message === 'duplicate_url' ? 'duplicateUrl' : 'saveFailed')
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = useCallback(async (websiteId: string) => {
    try {
      await removeUserWebsite(websiteId)
      setExpanded('')
      onChange()
      setUserWebsites(prev => prev.filter(uw => uw.websiteId !== websiteId))
    } catch {
      setError('removeFailed')
    }
  }, [onChange])

  const handleTogglePin = useCallback(async (entry: UserWebsite) => {
    try {
      await patchUserWebsite(entry.websiteId, { isPinned: !entry.isPinned })
      setUserWebsites(await fetchUserWebsites())
      onChange()
    } catch {
      setError('saveFailed')
    }
  }, [onChange])

  const handleMove = useCallback(async (websiteId: string, direction: 'up' | 'down') => {
    const idx = userWebsites.findIndex(uw => uw.websiteId === websiteId)
    if (idx < 0) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= userWebsites.length) return

    const current = userWebsites[idx]!
    const target = userWebsites[swapIdx]!
    // 置顶项与普通项之间不允许上下移动（置顶项始终排在前面）
    if (current.isPinned !== target.isPinned) return

    const next = [...userWebsites]
    ;[next[idx], next[swapIdx]] = [next[swapIdx], next[idx]]

    try {
      // 重新编号 displayOrder（0..n-1），保证连续且无冲突
      await reorderUserWebsites(next.map((uw, i) => ({ websiteId: uw.websiteId, displayOrder: i })))
      onChange()
      setUserWebsites(next.map((uw, i) => ({ ...uw, displayOrder: i })))
    } catch {
      setError('saveFailed')
    }
  }, [userWebsites, onChange])

  const labels = t.userWebsites
  const admin = t.adminWebsites
  const back = () => {
    if (saving) return
    setError(null)
    if (showAddSearch) {
      setShowAddSearch(false)
      setEditing(null)
    } else if (expanded) setExpanded('')
    else onClose()
  }

  const run = async (action: () => Promise<void>) => {
    setSaving(true)
    setError(null)
    try { await action() } finally { setSaving(false) }
  }

  const search = (value: string, change: (text: string) => void, hint: string) => (
    <label className="uw-search">
      <Icon name="search" />
      <input type="search" placeholder={hint} aria-label={hint} value={value}
        onChange={e => change(e.target.value)} />
    </label>
  )

  const details = (site: Website) => (
    <>
      <span className="uw-list-item-icon"><SiteLogo key={site.url} site={site} /></span>
      <span className="uw-details"><strong>{site.name}</strong><small dir="ltr">{new URL(site.url).host}</small></span>
    </>
  )

  return (
    <dialog ref={panelRef} className="uw-dialog" aria-labelledby="uw-title"
      onCancel={e => { e.preventDefault(); back() }}
      onClick={e => { if (e.target === e.currentTarget && !saving) onClose() }}>
      <div className="uw-panel">
        <header>
          <h2 id="uw-title">{showAddSearch ? (editing ? admin.editWebsite : labels.add) : labels.title}</h2>
          {!showAddSearch && !loading && <span className="uw-count">{userWebsites.length}</span>}
          <div className="uw-spacer" />
          {!showAddSearch && <button className="uw-primary" disabled={loading || saving} onClick={() => openForm(null)}>
            <Icon name="plus" />{labels.add}
          </button>}
          <button className="uw-close-btn" aria-label={showAddSearch ? t.common.cancel : t.common.close} disabled={saving}
            onClick={() => showAddSearch ? back() : onClose()}><Icon name="close" /></button>
        </header>
        {error && <div className="uw-error" role="alert">{error === 'invalidUrl' || error === 'duplicateUrl' ? labels[error] : t.common[error]}</div>}
        {loading ? <p className="uw-empty">{t.nav.loading}</p> : showAddSearch ? (
          <div className="uw-scroll">
            {!editing && <div className="uw-switch">
              <button aria-pressed={!directory} onClick={() => setDirectory(false)}>{labels.customUrl}</button>
              <button aria-pressed={directory} onClick={() => setDirectory(true)}>{labels.directory}</button>
            </div>}
            {directory ? <>
              {search(searchQuery, setSearchQuery, labels.searchPlaceholder)}
              {addResults.map(site => (
                <button className="uw-row uw-result" key={site.id} disabled={saving} onClick={() => handleSave(site)}>
                  {details(site)}<Icon name="plus" />
                </button>
              ))}
              {!addResults.length && <p className="uw-empty">{labels.noResults}</p>}
            </> : (
              <form onSubmit={e => { e.preventDefault(); void handleSave() }}>
                <label>{admin.url}
                  <input required autoFocus dir="ltr" inputMode="url" placeholder="https://example.com" value={url}
                    onChange={e => setUrl(e.target.value)} />
                </label>
                <label>{admin.name}
                  <input maxLength={100} placeholder={labels.nameHint}
                    value={name} onChange={e => setName(e.target.value)} />
                </label>
                <small>{editing?.categoryId
                  ? labels.copyHint
                  : labels.privacyHint}</small>
                <footer>
                  <button disabled={saving} type="button" onClick={back}>{t.common.cancel}</button>
                  <button disabled={saving || !url.trim()} className="uw-primary">{editing ? admin.save : labels.add}</button>
                </footer>
              </form>
            )}
          </div>
        ) : <>
          {search(filter, value => { setFilter(value); setExpanded('') }, labels.filter)}
          <div className="uw-scroll">
            {!visible.length && <div className="uw-empty"><Icon name={filter ? 'search' : 'bookmark'} />
              <p>{filter ? labels.noResults : labels.empty}</p></div>}
            {[true, false].map(pinned => {
              const group = visible.filter(item => item.isPinned === pinned)
              if (!group.length) return null
              return <section key={String(pinned)}>
                <h3>{pinned ? labels.pinned : labels.list} · {group.length}</h3>
                {group.map(({ website: site, ...item }, index) => {
                  const open = expanded === item.id
                  const pin = pinned ? labels.unpin : labels.pin
                  return <div key={item.id} className="uw-entry" data-open={open}>
                    <div className="uw-row">
                      <a href={site.url} target="_blank" rel="noopener noreferrer" title={site.url}>{details(site)}</a>
                      <button title={pin} aria-label={pin} aria-pressed={pinned} disabled={saving}
                        onClick={() => run(() => handleTogglePin({ ...item, website: site }))}><Icon name="bookmark" /></button>
                      <button title={admin.editWebsite} aria-label={admin.editWebsite + ' ' + site.name}
                        disabled={saving} onClick={() => openForm(site)}><Icon name="edit" /></button>
                      <button aria-label={labels.more} aria-expanded={open}
                        onClick={() => { setExpanded(open ? '' : item.id); setConfirming(false) }}><Icon name="more" /></button>
                    </div>
                    {open && <div className="uw-tools">
                      {confirming ? <>
                        <span>{labels.confirmRemove}</span>
                        <button onClick={() => setConfirming(false)}>{t.common.cancel}</button>
                        <button className="uw-danger" disabled={saving} onClick={() => run(() => handleRemove(site.id))}>{labels.remove}</button>
                      </> : <>
                        {!filter.trim() && <>
                          <button disabled={saving || !index} onClick={() => run(() => handleMove(site.id, 'up'))}>↑ {labels.moveUp}</button>
                          <button disabled={saving || index === group.length - 1} onClick={() => run(() => handleMove(site.id, 'down'))}>↓ {labels.moveDown}</button>
                        </>}
                        <button className="uw-danger" onClick={() => setConfirming(true)}>{labels.remove}</button>
                      </>}
                    </div>}
                  </div>
                })}
              </section>
            })}
          </div>
        </>}
      </div>
    </dialog>
  )
}

const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18 18 6',
  bookmark: 'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
}

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="17" height="17" aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
}
