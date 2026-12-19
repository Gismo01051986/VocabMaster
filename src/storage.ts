import { openDB } from 'idb'
import type { Book, Unit, Vocabulary } from './types'

const dbPromise = openDB('vocabmaster-db', 1, {
  upgrade(db) {
    db.createObjectStore('books', { keyPath: 'id' })
    db.createObjectStore('units', { keyPath: 'id' })
    db.createObjectStore('vocabulary', { keyPath: 'id' })
  }
})

export async function getAll<T>(store: string): Promise<T[]> {
  return (await dbPromise).getAll(store) as Promise<T[]>
}
export async function saveItem<T extends {id: string}>(store: string, item: T) {
  return (await dbPromise).put(store, item)
}
export async function removeItem(store: string, id: string) {
  return (await dbPromise).delete(store, id)
}
export type { Book, Unit, Vocabulary }
