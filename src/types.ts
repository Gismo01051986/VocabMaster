export type Vocabulary = {
  id: string
  english: string
  german: string
  example?: string
  bookId: string
  unitId: string
  createdAt: number
}

export type Unit = {
  id: string
  name: string
  bookId: string
  archived?: boolean
}

export type Book = {
  id: string
  name: string
}
