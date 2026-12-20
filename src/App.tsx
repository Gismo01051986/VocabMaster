
import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, Camera, CheckCircle2, GraduationCap,
  Plus, Search, Sparkles, RotateCw, ArrowRight,
  ChevronLeft, ChevronRight
} from 'lucide-react'
import { getAll, saveItem } from './storage'
import type { Book, Unit, Vocabulary } from './types'

const makeId = () => crypto.randomUUID()

type Direction = 'en-de' | 'de-en'

export default function App() {
  const [books, setBooks] = useState<Book[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [words, setWords] = useState<Vocabulary[]>([])
  const [selectedUnit, setSelectedUnit] = useState('all')
  const [english, setEnglish] = useState('')
  const [german, setGerman] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')

  const [studyQueue, setStudyQueue] = useState<Vocabulary[]>([])
  const [studyIndex, setStudyIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [direction, setDirection] = useState<Direction>('en-de')

  useEffect(() => {
    Promise.all([
      getAll<Book>('books'),
      getAll<Unit>('units'),
      getAll<Vocabulary>('vocabulary')
    ]).then(([b, u, v]) => {
      if (!b.length) {
        const book = { id: makeId(), name: 'Englisch – Schulbuch' }
        const unit = { id: makeId(), name: 'Unit 1', bookId: book.id }
        saveItem('books', book)
        saveItem('units', unit)
        setBooks([book])
        setUnits([unit])
      } else {
        setBooks(b)
        setUnits(u)
      }
      setWords(v)
    })
  }, [])

  const activeUnit = units.find(u => u.id === selectedUnit) || units[0]

  const unitWords = useMemo(() =>
    words.filter(w =>
      selectedUnit === 'all' || w.unitId === selectedUnit
    ), [words, selectedUnit])

  const visibleWords = useMemo(() =>
    unitWords.filter(w =>
      `${w.english} ${w.german}`.toLowerCase().includes(search.toLowerCase())
    ), [unitWords, search])

  async function addWord() {
    if (!english.trim() || !german.trim() || !activeUnit) return

    const word: Vocabulary = {
      id: makeId(),
      english: english.trim(),
      german: german.trim(),
      bookId: activeUnit.bookId,
      unitId: activeUnit.id,
      createdAt: Date.now()
    }

    await saveItem('vocabulary', word)
    setWords(current => [...current, word])
    setEnglish('')
    setGerman('')
    setNotice('Vokabel gespeichert.')
    setTimeout(() => setNotice(''), 2500)
  }

  function startStudy(newDirection: Direction) {
    const shuffled = [...unitWords].sort(() => Math.random() - 0.5)
    setStudyQueue(shuffled)
    setStudyIndex(0)
    setFlipped(false)
    setDirection(newDirection)
  }

  function nextCard() {
    if (studyIndex < studyQueue.length - 1) {
      setStudyIndex(index => index + 1)
      setFlipped(false)
    } else {
      setStudyQueue([])
      setStudyIndex(0)
      setFlipped(false)
    }
  }

  function previousCard() {
    if (studyIndex > 0) {
      setStudyIndex(index => index - 1)
      setFlipped(false)
    }
  }

  const currentCard = studyQueue[studyIndex]

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon"><GraduationCap size={23}/></div>
          <div>
            <strong>VocabMaster</strong>
            <small>Englisch lernen. Schritt für Schritt.</small>
          </div>
        </div>
        <span className="offline"><span/> Offline-Speicherung</span>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">DEIN VOKABELTRAINER</p>
          <h1>Hallo! Bereit zum Lernen?</h1>
          <p>Wähle deine Unit und übe genau die Vokabeln, die du gerade brauchst.</p>
        </div>
        <div className="welcome-art">
          <BookOpen size={54}/>
          <Sparkles size={20}/>
        </div>
      </section>

      <section className="stats">
        <div className="stat">
          <span>Gespeicherte Vokabeln</span>
          <strong>{words.length}</strong>
        </div>
        <div className="stat">
          <span>Schulbücher</span>
          <strong>{books.length}</strong>
        </div>
        <div className="stat">
          <span>Units</span>
          <strong>{units.length}</strong>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">GEZIELT LERNEN</p>
            <h2>Welche Unit möchtest du üben?</h2>
          </div>
        </div>
        <div className="unit-row">
          <button
            className={selectedUnit === 'all' ? 'unit active' : 'unit'}
            onClick={() => {
              setSelectedUnit('all')
              setStudyQueue([])
            }}
          >
            Alle Units
          </button>
          {units.map(unit => (
            <button
              key={unit.id}
              className={selectedUnit === unit.id ? 'unit active' : 'unit'}
              onClick={() => {
                setSelectedUnit(unit.id)
                setStudyQueue([])
              }}
            >
              {unit.name}
            </button>
          ))}
        </div>
        <p className="helper">
          Übungen verwenden nur Wörter aus der ausgewählten Unit.
        </p>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">LERNMODUS 1</p>
            <h2><BookOpen size={21}/> Karteikarten</h2>
          </div>
        </div>

        {!studyQueue.length ? (
          <>
            <p>
              Wähle die Richtung. Die Karten erscheinen in zufälliger Reihenfolge.
            </p>
            <div className="unit-row">
              <button
                className="primary"
                onClick={() => startStudy('en-de')}
                disabled={!unitWords.length}
              >
                Englisch → Deutsch
              </button>
              <button
                className="primary"
                onClick={() => startStudy('de-en')}
                disabled={!unitWords.length}
              >
                Deutsch → Englisch
              </button>
            </div>
            <p className="helper">
              {unitWords.length
                ? `${unitWords.length} Vokabeln zum Üben verfügbar.`
                : 'In dieser Auswahl sind noch keine Vokabeln vorhanden.'}
            </p>
          </>
        ) : currentCard ? (
          <div className="study-area">
            <p className="helper">
              Karte {studyIndex + 1} von {studyQueue.length}
            </p>

            <div
              className="word"
              style={{
                minHeight: '130px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '14px',
                textAlign: 'center',
                padding: '24px'
              }}
            >
              <strong style={{ fontSize: '1.7rem' }}>
                {flipped
                  ? direction === 'en-de' ? currentCard.german : currentCard.english
                  : direction === 'en-de' ? currentCard.english : currentCard.german}
              </strong>
              <span>
                {flipped ? 'Übersetzung' : 'Versuche, die Übersetzung zu erinnern'}
              </span>
            </div>

            <button
              className="primary"
              style={{ width: '100%', marginTop: '14px' }}
              onClick={() => setFlipped(value => !value)}
            >
              <RotateCw size={18}/>
              {flipped ? 'Vorderseite anzeigen' : 'Übersetzung aufdecken'}
            </button>

            <div className="unit-row" style={{ marginTop: '14px' }}>
              <button
                className="unit"
                onClick={previousCard}
                disabled={studyIndex === 0}
              >
                <ChevronLeft size={18}/> Zurück
              </button>
              <button className="primary" onClick={nextCard}>
                {studyIndex === studyQueue.length - 1
                  ? 'Fertig'
                  : 'Nächste Karte'}
                <ChevronRight size={18}/>
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="grid">
        <div className="panel add-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">VOKABELVERWALTUNG</p>
              <h2>Neue Vokabel hinzufügen</h2>
            </div>
            <Plus size={21}/>
          </div>
          <label>
            Englisches Wort
            <input
              value={english}
              onChange={e => setEnglish(e.target.value)}
              placeholder="z. B. holiday"
            />
          </label>
          <label>
            Deutsche Übersetzung
            <input
              value={german}
              onChange={e => setGerman(e.target.value)}
              placeholder="z. B. Urlaub"
            />
          </label>
          <button
            className="primary"
            onClick={addWord}
            disabled={!english.trim() || !german.trim()}
          >
            <Plus size={18}/> Vokabel speichern
          </button>
          {notice && (
            <p className="success">
              <CheckCircle2 size={16}/>{notice}
            </p>
          )}
        </div>

        <div className="panel photo-panel">
          <div className="photo-icon"><Camera size={25}/></div>
          <p className="eyebrow">SCHULBUCH-IMPORT</p>
          <h2>Vokabelseite fotografieren</h2>
          <p>
            Der Fotoimport mit Texterkennung wird als nächstes Modul ergänzt.
            Erkannte Wörter können vor dem Speichern überprüft werden.
          </p>
          <span className="planned">In Planung</span>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEINE SAMMLUNG</p>
            <h2>Vokabelliste</h2>
          </div>
          <span className="count">{visibleWords.length} Wörter</span>
        </div>
        <div className="search">
          <Search size={18}/>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Vokabel suchen..."
          />
        </div>
        {visibleWords.length ? (
          <div className="word-list">
            {visibleWords.map(word => (
              <div className="word" key={word.id}>
                <strong>{word.english}</strong>
                <span>{word.german}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            <BookOpen size={28}/>
            <strong>Noch keine Vokabeln</strong>
            <span>Füge oben deine erste Vokabel hinzu.</span>
          </div>
        )}
      </section>

      <footer>VocabMaster · Deine persönliche Lernhilfe</footer>
    </main>
  )
}
