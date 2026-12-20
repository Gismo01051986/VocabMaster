
import { openDB } from 'idb'
import type { Book, Unit, Vocabulary } from './types'

const dbPromise = openDB('vocabmaster-db', 4, {
  upgrade(db, oldVersion) {
    if (oldVersion < 1) {
      db.createObjectStore('books', { keyPath: 'id' })
      db.createObjectStore('units', { keyPath: 'id' })
      db.createObjectStore('vocabulary', { keyPath: 'id' })
    }

    if (oldVersion < 2) {
      db.createObjectStore('progress', { keyPath: 'id' })
    }

    if (oldVersion < 3) {
      db.createObjectStore('achievements', { keyPath: 'id' })
    }

    if (oldVersion < 4) {
      db.createObjectStore('weeklyProgress', { keyPath: 'id' })
    }
  }
})

export async function getAll<T>(store: string): Promise<T[]> {
  return (await dbPromise).getAll(store) as Promise<T[]>
}

export async function saveItem<T extends { id: string }>(
  store: string,
  item: T
) {
  return (await dbPromise).put(store, item)
}

export async function removeItem(store: string, id: string) {
  return (await dbPromise).delete(store, id)
}

export async function getProgress() {
  const db = await dbPromise
  return await db.get('progress', 'main') as
    { id: string; xp: number; correctAnswers?: number } | undefined
}

export async function getWeeklyProgress() {
  const db = await dbPromise
  return await db.get('weeklyProgress', 'main') as
    {
      id: string
      weekId: string
      correctAnswers: number
      studyDays: string[]
      weeklyXp: number
    } | undefined
}

export type { Book, Unit, Vocabulary }
