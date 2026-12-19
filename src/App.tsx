import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Camera, CheckCircle2, GraduationCap, Plus, Search, Sparkles } from 'lucide-react'
import { getAll, saveItem } from './storage'
import type { Book, Unit, Vocabulary } from './types'

const makeId = () => crypto.randomUUID()

export default function App() {
  const [books, setBooks] = useState<Book[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [words, setWords] = useState<Vocabulary[]>([])
  const [selectedUnit, setSelectedUnit] = useState('all')
  const [english, setEnglish] = useState('')
  const [german, setGerman] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    Promise.all([getAll<Book>('books'), getAll<Unit>('units'), getAll<Vocabulary>('vocabulary')])
      .then(([b, u, v]) => {
        if (!b.length) {
          const book = { id: makeId(), name: 'Englisch – Schulbuch' }
          const unit = { id: makeId(), name: 'Unit 1', bookId: book.id }
          saveItem('books', book); saveItem('units', unit)
          setBooks([book]); setUnits([unit])
        } else { setBooks(b); setUnits(u) }
        setWords(v)
      })
  }, [])

  const activeUnit = units[0]
  const visibleWords = useMemo(() => words.filter(w =>
    (selectedUnit === 'all' || w.unitId === selectedUnit) &&
    `${w.english} ${w.german}`.toLowerCase().includes(search.toLowerCase())
  ), [words, selectedUnit, search])

  async function addWord() {
    if (!english.trim() || !german.trim() || !activeUnit) return
    const word: Vocabulary = {
      id: makeId(), english: english.trim(), german: german.trim(),
      bookId: activeUnit.bookId, unitId: selectedUnit === 'all' ? activeUnit.id : selectedUnit,
      createdAt: Date.now()
    }
    await saveItem('vocabulary', word)
    setWords(current => [...current, word])
    setEnglish(''); setGerman('')
    setNotice('Vokabel gespeichert.')
    setTimeout(() => setNotice(''), 2500)
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><GraduationCap size={23}/></div><div><strong>VocabMaster</strong><small>Englisch lernen. Schritt für Schritt.</small></div></div>
      <span className="offline"><span/> Offline-Speicherung</span>
    </header>
    <section className="welcome">
      <div><p className="eyebrow">DEIN VOKABELTRAINER</p><h1>Hallo! Bereit zum Lernen?</h1><p>Wähle deine Unit und übe genau die Vokabeln, die du gerade brauchst.</p></div>
      <div className="welcome-art"><BookOpen size={54}/><Sparkles size={20}/></div>
    </section>
    <section className="stats">
      <div className="stat"><span>Gespeicherte Vokabeln</span><strong>{words.length}</strong></div>
      <div className="stat"><span>Schulbücher</span><strong>{books.length}</strong></div>
      <div className="stat"><span>Units</span><strong>{units.length}</strong></div>
    </section>
    <section className="panel">
      <div className="section-heading"><div><p className="eyebrow">GEZIELT LERNEN</p><h2>Welche Unit möchtest du üben?</h2></div></div>
      <div className="unit-row">
        <button className={selectedUnit === 'all' ? 'unit active' : 'unit'} onClick={() => setSelectedUnit('all')}>Alle Units</button>
        {units.map(unit => <button key={unit.id} className={selectedUnit === unit.id ? 'unit active' : 'unit'} onClick={() => setSelectedUnit(unit.id)}>{unit.name}</button>)}
      </div>
      <p className="helper">Ein Test oder eine Übung soll nur Wörter aus der ausgewählten Unit verwenden.</p>
    </section>
    <section className="grid">
      <div className="panel add-panel">
        <div className="section-heading"><div><p className="eyebrow">VOKABELVERWALTUNG</p><h2>Neue Vokabel hinzufügen</h2></div><Plus size={21}/></div>
        <label>Englisches Wort<input value={english} onChange={e => setEnglish(e.target.value)} placeholder="z. B. holiday"/></label>
        <label>Deutsche Übersetzung<input value={german} onChange={e => setGerman(e.target.value)} placeholder="z. B. Urlaub"/></label>
        <button className="primary" onClick={addWord} disabled={!english.trim() || !german.trim()}><Plus size={18}/> Vokabel speichern</button>
        {notice && <p className="success"><CheckCircle2 size={16}/>{notice}</p>}
      </div>
      <div className="panel photo-panel">
        <div className="photo-icon"><Camera size={25}/></div><p className="eyebrow">SCHULBUCH-IMPORT</p><h2>Vokabelseite fotografieren</h2><p>Der Fotoimport mit Texterkennung wird als nächstes Modul ergänzt. Erkannte Wörter können vor dem Speichern überprüft werden.</p><span className="planned">In Planung</span>
      </div>
    </section>
    <section className="panel">
      <div className="section-heading"><div><p className="eyebrow">DEINE SAMMLUNG</p><h2>Vokabelliste</h2></div><span className="count">{visibleWords.length} Wörter</span></div>
      <div className="search"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Vokabel suchen..."/></div>
      {visibleWords.length ? <div className="word-list">{visibleWords.map(word => <div className="word" key={word.id}><strong>{word.english}</strong><span>{word.german}</span></div>)}</div> : <div className="empty"><BookOpen size={28}/><strong>Noch keine Vokabeln</strong><span>Füge oben deine erste Vokabel hinzu.</span></div>}
    </section>
    <footer>VocabMaster · Deine persönliche Lernhilfe</footer>
  </main>
}
