import SiteLogo from './SiteLogo'
import { useAuth } from '../context/AuthContext'
import { useState, useEffect } from 'react'
import { useI18n } from '../i18n/I18nContext'
import { fetchCategories, fetchWebsites } from '../api'
import type { Website, Category } from '../types'
import Header from './Header'
import SearchEngine from './SearchEngine'
import './home.css'

interface HomeProps {
  revision: number
  onLoginClick: () => void
  onOpenMyWebsites?: () => void
  onOpenAdmin?: () => void
  onOpenAdminWebsites?: () => void
}

export default function Home({ revision, onLoginClick, onOpenMyWebsites, onOpenAdmin, onOpenAdminWebsites }: HomeProps) {
  const { user } = useAuth()
  const { t } = useI18n()
  const [websites, setWebsites] = useState<Website[]>([])
  const [catalogCategories, setCategories] = useState<Category[]>([])
  const categories = [{ id: 'all', name: t.categories.all, icon: '🌐', sortOrder: 0 }, ...catalogCategories]
  const [selectedCategory, setSelectedCategory] = useState('all')
  const requestKey = JSON.stringify([selectedCategory, revision, user?.sub])
  const [loadedKey, setLoadedKey] = useState('')
  const loading = loadedKey !== requestKey
  const [error, setError] = useState(false)
  const [categoryError, setCategoryError] = useState(false)

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => setCategoryError(true))
  }, [])

  // Fetch websites
  useEffect(() => {
    let active = true
    fetchWebsites(selectedCategory)
      .then(data => {
        if (!active) return
        setWebsites(data)
        setError(false)
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoadedKey(requestKey))
    return () => { active = false }
  }, [selectedCategory, requestKey])

  return (
    <div className="home">
      <Header onLoginClick={onLoginClick} onOpenMyWebsites={onOpenMyWebsites} onOpenAdmin={onOpenAdmin} onOpenAdminWebsites={onOpenAdminWebsites} />
      
      <main className="main">
        <div className="home-ambient" aria-hidden="true" />
        <div className="container">
          {/* Search Engine */}
          <SearchEngine />

          {/* Category Filter */}
          {categoryError && <p role="alert">{t.common.loadFailed}</p>}
          <nav className="categories" aria-label={t.common.categoryFilter}>
            <div className="categories-scroll">
              {categories.map((category) => (
                <button
                  key={category.id}
                  className={`category-btn ${selectedCategory === category.id ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(category.id)}
                  aria-pressed={selectedCategory === category.id}
                >
                  <span className="category-icon">{category.icon}</span>
                  <span className="category-name">
                    {category.name}
                  </span>
                </button>
              ))}
            </div>
          </nav>

          {/* Website Grid */}
          <div className="content">
            {loading ? (
              <div className="loading">
                <div className="loading-spinner" />
                <p className="loading-text">{t.nav.loading}</p>
              </div>
            ) : error ? (
              <div className="error">
                <svg
                  className="error-icon"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="error-text">{t.common.loadFailed}</p>
              </div>
            ) : websites.length === 0 ? (
              <div className="empty">
                <svg
                  className="empty-icon"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M12 12h.01M12 12h.01M12 12h.01M12 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="empty-text">{t.nav.noWebsites}</p>
              </div>
            ) : (
              <div className="website-grid">
                {websites.map((website) => (
                  <a
                    key={website.id}
                    href={website.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="website-card"
                  >
                    {website.isFeatured && (
                      <div className="featured-badge">
                        <svg
                          fill="currentColor"
                          viewBox="0 0 20 20"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      </div>
                    )}
                    
                    <div className="website-icon-wrapper">
                      <SiteLogo key={website.url} site={website} />
                    </div>

                    <div className="website-content">
                      <h3 className="website-name">{website.name}</h3>
                      <div className="website-url">{new URL(website.url).hostname}</div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <p className="footer-text">
            © {new Date().getFullYear()} {t.site.title}
          </p>
        </div>
      </footer>
    </div>
  )
}
