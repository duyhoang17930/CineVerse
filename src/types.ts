export type MovieStatus = 'now-showing' | 'coming-soon'

export type Movie = {
  slug: string
  title: string
  poster: string
  score: number
  age?: string
  duration: number
  release: string
  genres: string[]
  country: string
  director: string
  cast: string[]
  synopsis: string
  status: MovieStatus
  imax?: boolean
}

export type Cinema = {
  slug: string
  name: string
  city: string
  address: string
  phone: string
  image: string
  features: string[]
  description: string
}

export type Article = {
  slug: string
  title: string
  image: string
  category: string
  date: string
  views: string
  excerpt: string
  body: string[]
}

export type Promotion = {
  slug: string
  title: string
  category?: string
  image: string
  period: string
  excerpt: string
  conditions: string[]
}

export type Product = {
  slug: string
  title: string
  image: string
  price: number
  category: string
}

export type Person = {
  slug: string
  name: string
  image: string
  role: 'Diễn viên' | 'Đạo diễn'
  likes: string
  bio: string
  credits: string[]
}

