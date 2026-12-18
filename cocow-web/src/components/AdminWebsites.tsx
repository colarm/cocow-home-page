import { useState, useEffect, useCallback } from 'react'
import { useI18n } from '../i18n/I18nContext'
import { useAuth } from '../context/AuthContext'
import {
  fetchAdminWebsites,
  createWebsite,
  updateWebsite,
  deleteWebsite,
  fetchAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../api'
import type { WebsiteWithCategory, Category, WebsiteInput, CategoryInput } from '../types'
import './AdminWebsites.css'

type Tab = 'websites' | 'categories'

type ModalState =
  | { type: 'website'; editing: WebsiteWithCategory | null }
  | { type: 'category'; editing: Category | null }
  | null

interface FormState {
  name: string
  url: string
  icon: string
  categoryId: string
  isFeatured: boolean
  sortOrder: number
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

interface AdminWebsitesProps {
  onBack: () => void
}

export default function AdminWebsites({ onBack }: AdminWebsitesProps) {
  const { t } = useI18n()
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('websites')
  const [websites, setWebsites] = useState<WebsiteWithCategory[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<FormState>({
    name: '',
    url: '',
    icon: '',
    categoryId: '',
    isFeatured: false,
    sortOrder: 0,
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [ws, cs] = await Promise.all([
        fetchAdminWebsites(),
        fetchAdminCategories(),
      ])
      setWebsites(ws)
      setCategories(cs)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const flashSuccess = useCallback((msg: string) => {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 3000)
  }, [])

  const openWebsiteModal = useCallback(
    (website: WebsiteWithCategory | null) => {
      setForm({
        name: website?.name ?? '',
        url: website?.url ?? '',
        icon: website?.icon ?? '',
        categoryId: website?.categoryId ?? categories[0]?.id ?? '',
        isFeatured: website?.isFeatured ?? false,
        sortOrder: 0,
      })
      setModal({ type: 'website', editing: website })
      setError(null)
    },
    [categories],
  )

  const openCategoryModal = useCallback((category: Category | null) => {
    setForm({
      name: category?.name ?? '',
      url: '',
      icon: category?.icon ?? '',
      categoryId: '',
      isFeatured: false,
      sortOrder: category?.sortOrder ?? 0,
    })
    setModal({ type: 'category', editing: category })
    setError(null)
  }, [])

  const handleSave = useCallback(async () => {
    if (!modal) return

    setSaving(true)
    setError(null)
    try {
      if (modal.type === 'website') {
        if (!form.name.trim() || !form.url.trim() || !form.categoryId) {
          setError(t.adminWebsites.requiredFields)
          setSaving(false)
          return
        }
        const payload: WebsiteInput = {
          name: form.name.trim(),
          url: form.url.trim(),
          icon: form.icon.trim(),
          categoryId: form.categoryId,
          isFeatured: form.isFeatured,
        }
        if (modal.editing) {
          const updated = await updateWebsite(modal.editing.id, payload)
          setWebsites(prev => prev.map(w => (w.id === updated.id ? updated : w)))
        } else {
          const created = await createWebsite(payload)
          setWebsites(prev => [created, ...prev])
        }
      } else {
        if (!form.name.trim() || !form.icon.trim()) {
          setError(t.adminWebsites.requiredFields)
          setSaving(false)
          return
        }
        const payload: CategoryInput = {
          name: form.name.trim(),
          icon: form.icon.trim(),
          sortOrder: form.sortOrder,
        }
        if (modal.editing) {
          const updated = await updateCategory(modal.editing.id, payload)
          setCategories(prev => prev.map(c => (c.id === updated.id ? updated : c)))
        } else {
          const created = await createCategory(payload)
          setCategories(prev => [...prev, created])
        }
      }
      flashSuccess(t.adminWebsites.saved)
      setModal(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }, [modal, form, flashSuccess, t])

  const handleDeleteWebsite = useCallback(
    async (website: WebsiteWithCategory) => {
      if (!window.confirm(t.adminWebsites.deleteConfirmWebsite)) return
      try {
        await deleteWebsite(website.id)
        setWebsites(prev => prev.filter(w => w.id !== website.id))
        flashSuccess(t.adminWebsites.deleted)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete')
      }
    },
    [flashSuccess, t],
  )

  const handleDeleteCategory = useCallback(
    async (category: Category) => {
      if (!window.confirm(t.adminWebsites.deleteConfirmCategory)) return
      try {
        await deleteCategory(category.id)
        setCategories(prev => prev.filter(c => c.id !== category.id))
        flashSuccess(t.adminWebsites.deleted)
      } catch (err) {
        if (err instanceof Error && err.message === 'CATEGORY_NOT_EMPTY') {
          setError(t.adminWebsites.categoryNotEmpty)
        } else {
          setError(err instanceof Error ? err.message : 'Failed to delete')
        }
      }
    },
    [flashSuccess, t],
  )

  const updateForm = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }, [])

  return (
    <div className="admin aw">
      {/* Header */}
      <header className="admin-header">
        <div className="container">
          <div className="admin-header-content">
            <button className="admin-back-btn" onClick={onBack}>
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="20" height="20">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>{t.admin.back}</span>
            </button>
            <h1 className="admin-title">{t.adminWebsites.title}</h1>
            <div className="admin-user-badge">
              <span>{user?.email ?? user?.username ?? 'Admin'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="admin-main">
        <div className="container">
          {/* Tabs */}
          <div className="aw-tabs">
            <button
              className={`aw-tab ${tab === 'websites' ? 'aw-tab--active' : ''}`}
              onClick={() => setTab('websites')}
            >
              {t.adminWebsites.tabWebsites}
            </button>
            <button
              className={`aw-tab ${tab === 'categories' ? 'aw-tab--active' : ''}`}
              onClick={() => setTab('categories')}
            >
              {t.adminWebsites.tabCategories}
            </button>
          </div>

          {/* Messages */}
          {error && (
            <div className="admin-message admin-message--error">
              <span>{error}</span>
              <button onClick={() => setError(null)}>&times;</button>
            </div>
          )}
          {successMsg && (
            <div className="admin-message admin-message--success">
              <span>{successMsg}</span>
              <button onClick={() => setSuccessMsg(null)}>&times;</button>
            </div>
          )}

          {loading ? (
            <div className="admin-loading">
              <div className="admin-spinner" />
              <p>{t.nav.loading}</p>
            </div>
          ) : tab === 'websites' ? (
            <>
              <div className="aw-toolbar">
                <button className="aw-btn aw-btn--primary" onClick={() => openWebsiteModal(null)}>
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="16" height="16">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{t.adminWebsites.addWebsite}</span>
                </button>
              </div>

              {websites.length === 0 ? (
                <div className="admin-empty">
                  <p>{t.adminWebsites.emptyWebsites}</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th className="admin-th">{t.adminWebsites.name}</th>
                        <th className="admin-th">{t.adminWebsites.url}</th>
                        <th className="admin-th">{t.adminWebsites.category}</th>
                        <th className="admin-th">{t.adminWebsites.featured}</th>
                        <th className="admin-th">{t.admin.actions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {websites.map(w => (
                        <tr key={w.id} className="admin-tr">
                          <td className="admin-td">
                            <div className="aw-site-name">
                              <span className="aw-site-icon">
                                {w.icon ? (
                                  <img src={w.icon} alt={w.name} />
                                ) : (
                                  w.name.charAt(0).toUpperCase()
                                )}
                              </span>
                              <span>{w.name}</span>
                            </div>
                          </td>
                          <td className="admin-td">{safeHostname(w.url)}</td>
                          <td className="admin-td">{w.category?.name ?? '—'}</td>
                          <td className="admin-td">
                            {w.isFeatured && (
                              <span className="aw-badge">{t.adminWebsites.featured}</span>
                            )}
                          </td>
                          <td className="admin-td">
                            <div className="admin-role-actions">
                              <button className="admin-role-btn" onClick={() => openWebsiteModal(w)}>
                                {t.adminWebsites.edit}
                              </button>
                              <button
                                className="admin-role-btn admin-role-btn--active"
                                onClick={() => handleDeleteWebsite(w)}
                              >
                                {t.adminWebsites.delete}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="aw-toolbar">
                <button className="aw-btn aw-btn--primary" onClick={() => openCategoryModal(null)}>
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="16" height="16">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{t.adminWebsites.addCategory}</span>
                </button>
              </div>

              {categories.length === 0 ? (
                <div className="admin-empty">
                  <p>{t.adminWebsites.emptyCategories}</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th className="admin-th">{t.adminWebsites.icon}</th>
                        <th className="admin-th">{t.adminWebsites.name}</th>
                        <th className="admin-th">{t.adminWebsites.sortOrder}</th>
                        <th className="admin-th">{t.admin.actions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map(c => (
                        <tr key={c.id} className="admin-tr">
                          <td className="admin-td">
                            <span className="aw-cat-icon">{c.icon}</span>
                          </td>
                          <td className="admin-td">{c.name}</td>
                          <td className="admin-td">{c.sortOrder}</td>
                          <td className="admin-td">
                            <div className="admin-role-actions">
                              <button className="admin-role-btn" onClick={() => openCategoryModal(c)}>
                                {t.adminWebsites.edit}
                              </button>
                              <button
                                className="admin-role-btn admin-role-btn--active"
                                onClick={() => handleDeleteCategory(c)}
                              >
                                {t.adminWebsites.delete}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Modal */}
      {modal && (
        <div className="aw-modal-overlay" onClick={() => !saving && setModal(null)}>
          <div className="aw-modal" onClick={e => e.stopPropagation()}>
            <div className="aw-modal-header">
              <h2 className="aw-modal-title">
                {modal.type === 'website'
                  ? modal.editing
                    ? t.adminWebsites.editWebsite
                    : t.adminWebsites.addWebsite
                  : modal.editing
                    ? t.adminWebsites.editCategory
                    : t.adminWebsites.addCategory}
              </h2>
              <button className="uw-close-btn" onClick={() => setModal(null)} aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" width="20" height="20">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="aw-modal-body">
              <label className="aw-field">
                <span className="aw-label">{t.adminWebsites.name}</span>
                <input
                  type="text"
                  className="aw-input"
                  value={form.name}
                  onChange={e => updateForm('name', e.target.value)}
                  autoFocus
                />
              </label>

              {modal.type === 'website' && (
                <>
                  <label className="aw-field">
                    <span className="aw-label">{t.adminWebsites.url}</span>
                    <input
                      type="text"
                      className="aw-input"
                      placeholder="https://example.com"
                      value={form.url}
                      onChange={e => updateForm('url', e.target.value)}
                    />
                  </label>
                  <label className="aw-field">
                    <span className="aw-label">{t.adminWebsites.category}</span>
                    <select
                      className="aw-input"
                      value={form.categoryId}
                      onChange={e => updateForm('categoryId', e.target.value)}
                    >
                      <option value="" disabled>
                        {t.adminWebsites.selectCategory}
                      </option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.icon} {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="aw-field">
                    <span className="aw-label">{t.adminWebsites.icon}</span>
                    <input
                      type="text"
                      className="aw-input"
                      placeholder={t.adminWebsites.iconPlaceholder}
                      value={form.icon}
                      onChange={e => updateForm('icon', e.target.value)}
                    />
                  </label>
                  <label className="aw-checkbox">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={e => updateForm('isFeatured', e.target.checked)}
                    />
                    <span>{t.adminWebsites.featured}</span>
                  </label>
                </>
              )}

              {modal.type === 'category' && (
                <>
                  <label className="aw-field">
                    <span className="aw-label">{t.adminWebsites.icon}</span>
                    <input
                      type="text"
                      className="aw-input"
                      placeholder="🌐"
                      value={form.icon}
                      onChange={e => updateForm('icon', e.target.value)}
                    />
                  </label>
                  <label className="aw-field">
                    <span className="aw-label">{t.adminWebsites.sortOrder}</span>
                    <input
                      type="number"
                      className="aw-input"
                      value={form.sortOrder}
                      onChange={e => updateForm('sortOrder', Number(e.target.value))}
                    />
                  </label>
                </>
              )}
            </div>

            <div className="aw-modal-footer">
              <button className="aw-btn" onClick={() => setModal(null)} disabled={saving}>
                {t.common.cancel}
              </button>
              <button className="aw-btn aw-btn--primary" onClick={handleSave} disabled={saving}>
                {saving ? t.nav.loading : t.adminWebsites.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
