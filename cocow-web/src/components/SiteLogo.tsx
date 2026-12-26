import { useState } from 'react'
import type { Website } from '../types'

export default function SiteLogo({ site }: { site: Website }) {
  const [index, setIndex] = useState(0)
  const origin = new URL(site.url).origin
  const sources = [...new Set([site.icon, origin + '/favicon.ico', origin + '/apple-touch-icon.png'].filter(Boolean))]
  return sources[index]
    ? <img className="website-icon" src={sources[index]} alt="" referrerPolicy="no-referrer"
        onError={() => setIndex(i => i + 1)} />
    : <span className="website-icon-fallback">{site.name.charAt(0).toUpperCase()}</span>
}
