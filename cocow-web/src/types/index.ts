export type Language = 'en-us' | 'en-gb' | 'zh-cn' | 'zh-tw' | 'zh-hk' | 'ja-jp' | 'ko-kr' | 'es-es' | 'fr-fr' | 'de-de' | 'pt-br' | 'ru-ru' | 'it-it' | 'ar-sa'

export interface Website {
  id: string
  name: string  // 网站显示名称（字面值，直接渲染）
  url: string
  icon: string  // 图标 URL
  categoryId: string | null
  isFeatured?: boolean
}

export interface Category {
  id: string
  name: string  // 分类显示名称（字面值）
  icon: string
  sortOrder: number
}

// 管理端列表返回的网站，附带所属分类
export interface WebsiteWithCategory extends Website {
  category?: Category
}

// 创建/更新网站的载荷
export interface WebsiteInput {
  name: string
  url: string
  icon: string
  categoryId: string
  isFeatured: boolean
}

// 创建/更新分类的载荷
export interface CategoryInput {
  name: string
  icon: string
  sortOrder: number
}

export interface UserWebsite {
  id: string
  userId: string
  websiteId: string
  displayOrder: number
  isPinned: boolean
  createdAt: string
  website: Website & { category?: Category | null }
}

export interface LocalUser {
  sub: string
  role: 'VIEWER' | 'ADMIN'
  createdAt: string
  updatedAt: string
}
