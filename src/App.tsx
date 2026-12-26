
import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, Camera, CheckCircle2, GraduationCap,
  Plus, Search, Sparkles, RotateCw,
  ChevronLeft, ChevronRight, ClipboardCheck,
  Trophy, Zap, Star, Flame, Award, Crown, CalendarDays
} from 'lucide-react'
import {
  getAll, saveItem, removeItem, getProgress, getWeeklyProgress
} from './storage'
import type { Book, Unit, Vocabulary } from './types'

const makeId = () => crypto.randomUUID()

function detectHorizontalLines(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')

  if (!context) return []

  const width = image.naturalWidth
  const height = image.naturalHeight

  canvas.width = width
  canvas.height = height

  context.drawImage(image, 0, 0)

  const imageData = context.getImageData(
    0,
    0,
    width,
    height
  )

  const pixels = imageData.data
  const detectedLines: number[] = []

  for (let y = 0; y < height; y++) {
    let darkPixels = 0

    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4

      const brightness =
        (pixels[index] +
          pixels[index + 1] +
          pixels[index + 2]) / 3

      if (brightness < 130) {
        darkPixels++
      }
    }

    if (darkPixels > width * 0.35) {
      detectedLines.push(y)
    }
  }

  return detectedLines
}


function groupWordsByLine<T extends {
  bbox: { x0: number; y0: number; x1: number; y1: number }
}>(words: T[]) {
  const sorted = [...words].sort(
    (a, b) =>
      (a.bbox.y0 + a.bbox.y1) / 2 -
      (b.bbox.y0 + b.bbox.y1) / 2
  )

  const lines: T[][] = []

  for (const word of sorted) {
    const centerY = (word.bbox.y0 + word.bbox.y1) / 2
    const height = word.bbox.y1 - word.bbox.y0

    let bestLine: T[] | undefined
    let bestDistance = Infinity

    for (const line of lines) {
      const lineCenter =
        line.reduce(
          (sum, item) =>
            sum + (item.bbox.y0 + item.bbox.y1) / 2,
          0
        ) / line.length

      const distance = Math.abs(lineCenter - centerY)

      if (distance < height * 0.8 && distance < bestDistance) {
        bestLine = line
        bestDistance = distance
      }
    }

    if (bestLine) {
      bestLine.push(word)
    } else {
      lines.push([word])
    }
  }

  return lines.map(line =>
    line.sort((a, b) => a.bbox.x0 - b.bbox.x0)
  )
}


type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const shuffle = <T,>(items: T[]) =>
  [...items].sort(() => Math.random() - 0.5)

type Direction = 'en-de' | 'de-en'
type TestMode = 'choice' | 'typing'

type Achievement = {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
}

type WeeklyProgress = {
  id: string
  weekId: string
  correctAnswers: number
  studyDays: string[]
  weeklyXp: number
  difficultWordIds: string[]
  difficultCorrectIds: string[]
  completedGoals: string[]
}

const achievementDefinitions = [
  { id: 'first', title: 'Erster Schritt', description: 'Eine richtige Antwort', icon: 'star' },
  { id: 'xp100', title: 'XP-Sammler', description: '100 XP gesammelt', icon: 'zap' },
  { id: 'correct10', title: 'Fleißig gelernt', description: '10 richtige Antworten', icon: 'flame' },
  { id: 'correct50', title: 'Wortmeister', description: '50 richtige Antworten', icon: 'award' },
  { id: 'level5', title: 'Level 5', description: 'Level 5 erreicht', icon: 'crown' }
]

const achievementIcons = {
  star: Star,
  zap: Zap,
  flame: Flame,
  award: Award,
  crown: Crown
}

const weeklyGoals = [
  {
    id: 'answers',
    title: 'Wochenziel',
    description: '30 richtige Antworten',
    target: 30,
    reward: 50
  },
  {
    id: 'days',
    title: 'Lernserie',
    description: 'An 3 verschiedenen Tagen lernen',
    target: 3,
    reward: 50
  },
  {
    id: 'difficult',
    title: 'Wochen-Challenge',
    description: '10 schwierige Wörter richtig lösen',
    target: 10,
    reward: 50
  }
]

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getWeekId(date = new Date()) {
  const monday = new Date(date)
  monday.setHours(0, 0, 0, 0)

  const weekday = monday.getDay()
  const daysSinceMonday = (weekday + 6) % 7
  monday.setDate(monday.getDate() - daysSinceMonday)

  return getLocalDateKey(monday)
}

function createWeeklyProgress(): WeeklyProgress {
  return {
    id: 'main',
    weekId: getWeekId(),
    correctAnswers: 0,
    studyDays: [],
    weeklyXp: 0,
    difficultWordIds: [],
    difficultCorrectIds: [],
    completedGoals: []
  }
}

export default function App() {
  const [installPrompt, setInstallPrompt] =
  useState<BeforeInstallPromptEvent | null>(null)

useEffect(() => {
  const handleInstall = (event: Event) => {
    event.preventDefault()
    setInstallPrompt(event as BeforeInstallPromptEvent)
  }

  window.addEventListener('beforeinstallprompt', handleInstall)

  return () => {
    window.removeEventListener('beforeinstallprompt', handleInstall)
  }
}, [])
  
async function installApp() {
  if (!installPrompt) return

  await installPrompt.prompt()
  const result = await installPrompt.userChoice

  if (result.outcome === 'accepted') {
    setInstallPrompt(null)
   }
  }
  
  
  const [books, setBooks] = useState<Book[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [selectedUnit, setSelectedUnit] = useState('all')
  const [search, setSearch] = useState('')
  const [english, setEnglish] = useState('')
  const [german, setGerman] = useState('')
  const [notice, setNotice] = useState('')
  const [unitToDelete, setUnitToDelete] = useState<Unit | null>(null)
  const [deleteConfirmed, setDeleteConfirmed] = useState(false)
  const [words, setWords] = useState<Vocabulary[]>([])
  const [wordToEdit, setWordToEdit] = useState<Vocabulary | null>(null)
  const [editEnglish, setEditEnglish] = useState('')
  const [editGerman, setEditGerman] = useState('')
  const [studyQueue, setStudyQueue] = useState<Vocabulary[]>([])
  const [studyIndex, setStudyIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [direction, setDirection] = useState<Direction>('en-de')

  const [testQueue, setTestQueue] = useState<Vocabulary[]>([])
  const [testIndex, setTestIndex] = useState(0)
  const [testMode, setTestMode] = useState<TestMode | null>(null)
  const [testDirection, setTestDirection] = useState<Direction>('en-de')
  const [testAnswer, setTestAnswer] = useState('')
  const [testFeedback, setTestFeedback] = useState('')
  const [testAnswered, setTestAnswered] = useState(false)
  const [testCorrect, setTestCorrect] = useState(0)

  const [xp, setXp] = useState(0)
  const [correctAnswers, setCorrectAnswers] = useState(0)
  const [unlockedIds, setUnlockedIds] = useState<string[]>([])
  const [achievementNotice, setAchievementNotice] = useState('')
  const [progressLoaded, setProgressLoaded] = useState(false)

  const [weekly, setWeekly] = useState<WeeklyProgress>(createWeeklyProgress)
    
const [photo, setPhoto] = useState<File | null>(null)
const [recognizedText, setRecognizedText] = useState('')
const [detectedLineCount, setDetectedLineCount] = useState(0)
const [ocrLoading, setOcrLoading] = useState(false)
    const [importedWords, setImportedWords] = useState<
  Array<{
    id: string
    english: string
    german: string
    uncertain: boolean
  }>
>([])

const [importUnitId, setImportUnitId] = useState('')
const [manualEnglish, setManualEnglish] = useState('')
const [manualGerman, setManualGerman] = useState('')
const [newUnitName, setNewUnitName] = useState('')
const [showImportModal, setShowImportModal] = useState(false)
  useEffect(() => {
    Promise.all([
      getAll<Book>('books'),
      getAll<Unit>('units'),
      getAll<Vocabulary>('vocabulary'),
      getProgress(),
      getAll<Achievement>('achievements'),
      getWeeklyProgress()
    ]).then(([b, u, v, progress, savedAchievements, savedWeekly]) => {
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

      const savedXp = progress?.xp ?? 0
      const savedCorrect = progress?.correctAnswers ?? 0
      const savedIds = savedAchievements.map(item => item.id)

      setWords(v)
      setXp(savedXp)
      setCorrectAnswers(savedCorrect)
      setUnlockedIds(savedIds)

      const storedWeekly = savedWeekly as unknown as WeeklyProgress | undefined
      let currentWeekly: WeeklyProgress

      if (storedWeekly?.weekId === getWeekId()) {
        currentWeekly = {
          ...createWeeklyProgress(),
          ...storedWeekly
        }
      } else {
        currentWeekly = createWeeklyProgress()
        saveItem('weeklyProgress', currentWeekly)
      }

      setWeekly(currentWeekly)
      setProgressLoaded(true)
    }).catch(error => {
      console.error('Fehler beim Laden:', error)
      setProgressLoaded(true)
    })
  }, [])

  const level = Math.floor(xp / 100) + 1
  const levelXp = xp % 100

  const activeUnit = units.find(u => u.id === selectedUnit) || units[0]

  const unitWords = useMemo(() =>
    words.filter(w =>
      selectedUnit === 'all' || w.unitId === selectedUnit
    ), [words, selectedUnit])

  const visibleWords = useMemo(() => {
  const filtered = unitWords.filter(w =>
    `${w.english} ${w.german}`.toLowerCase().includes(search.toLowerCase())
  )

  if (selectedUnit !== 'all') {
    return filtered
  }

  const uniqueWords = new Map<string, Vocabulary>()

  for (const word of filtered) {
    const key = `${word.english.trim().toLowerCase()}|${word.german.trim().toLowerCase()}`

    if (!uniqueWords.has(key)) {
      uniqueWords.set(key, word)
    }
  }

  return Array.from(uniqueWords.values())
}, [unitWords, search, selectedUnit])

  const achievements = achievementDefinitions.map(item => ({
    ...item,
    unlocked: unlockedIds.includes(item.id)
  }))

  const weeklyGoalValues: Record<string, number> = {
    answers: weekly.correctAnswers,
    days: weekly.studyDays.length,
    difficult: weekly.difficultCorrectIds.length
  }

  async function checkAchievements(newXp: number, newCorrect: number) {
    const newLevel = Math.floor(newXp / 100) + 1

    const conditions: Record<string, boolean> = {
      first: newCorrect >= 1,
      xp100: newXp >= 100,
      correct10: newCorrect >= 10,
      correct50: newCorrect >= 50,
      level5: newLevel >= 5
    }

    const newlyUnlocked = achievementDefinitions.filter(item =>
      conditions[item.id] && !unlockedIds.includes(item.id)
    )

    if (!newlyUnlocked.length) return

    const updatedIds = [
      ...unlockedIds,
      ...newlyUnlocked.map(item => item.id)
    ]

    setUnlockedIds(updatedIds)

    await Promise.all(newlyUnlocked.map(item =>
      saveItem('achievements', {
        id: item.id,
        title: item.title,
        description: item.description,
        icon: item.icon,
        unlocked: true
      })
    ))

    setAchievementNotice(
      `🏆 Erfolg freigeschaltet: ${newlyUnlocked.map(item => item.title).join(', ')}!`
    )
  }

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
    
      const addUnit = async () => {
    const bookId = activeUnit?.bookId || units[0]?.bookId

    if (!bookId) return

    const existingNumbers = units
  .filter(unit => unit.bookId === bookId && !unit.archived)
  .map(unit => {
    const match = unit.name.match(/^Unit (\d+)$/i)
    return match ? Number(match[1]) : 0
  })

let nextNumber = 1

while (existingNumbers.includes(nextNumber)) {
  nextNumber++
}

    const unit = {
      id: makeId(),
      name: `Unit ${nextNumber}`,
      bookId
    }

    await saveItem('units', unit)
    setUnits(current => [...current, unit])
    setSelectedUnit(unit.id)
    setStudyQueue([])
        stopTest()
    };

      async function renameUnit(unit: Unit) {
    const newName = window.prompt(
      'Neuer Name für diese Unit:',
      unit.name
    )

    if (!newName?.trim()) return

    const updatedUnit = {
      ...unit,
      name: newName.trim()
    }

    await saveItem('units', updatedUnit)

    setUnits(current =>
      current.map(item =>
        item.id === unit.id ? updatedUnit : item
      )
    )
    }
    async function saveEditedWord() {
  if (!wordToEdit) return
  if (!editEnglish.trim() || !editGerman.trim()) return

  const updatedWord = {
    ...wordToEdit,
    english: editEnglish.trim(),
    german: editGerman.trim()
  }

  await saveItem('vocabulary', updatedWord)

  setWords(current =>
    current.map(word =>
      word.id === updatedWord.id ? updatedWord : word
    )
  )

  setWordToEdit(null)
}

async function deleteEditedWord() {
  if (!wordToEdit) return

  const confirmed = window.confirm(
    `Möchtest du „${wordToEdit.english} – ${wordToEdit.german}“ wirklich löschen?`
  )

  if (!confirmed) return

  await removeItem('vocabulary', wordToEdit.id)

  setWords(current =>
    current.filter(word => word.id !== wordToEdit.id)
  )

  setWordToEdit(null)
    }

function deleteUnit(unit: Unit) {
  const activeUnits = units.filter(item => !item.archived)

  if (activeUnits.length <= 1) {
    window.alert('Die letzte aktive Unit kann nicht entfernt werden.')
    return
  }

  setUnitToDelete(unit)
  setDeleteConfirmed(false)
    }
    
    function openImportModal() {
  setImportedWords([])
  setNewUnitName('')
  setImportUnitId(activeUnit?.id || units[0]?.id || '')
  setShowImportModal(true)
    }

  function startStudy(newDirection: Direction) {
    setStudyQueue(shuffle(unitWords))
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

  function startTest(mode: TestMode, newDirection: Direction) {
    setTestQueue(shuffle(unitWords))
    setTestIndex(0)
    setTestMode(mode)
    setTestDirection(newDirection)
    setTestAnswer('')
    setTestFeedback('')
    setTestAnswered(false)
    setTestCorrect(0)
  }

  const currentCard = studyQueue[studyIndex]
  const testCard = testQueue[testIndex]

  const correctAnswer = testCard
    ? testDirection === 'en-de' ? testCard.german : testCard.english
    : ''

  const question = testCard
    ? testDirection === 'en-de' ? testCard.english : testCard.german
    : ''

  const choiceOptions = useMemo(() => {
    if (!testCard || testMode !== 'choice') return []

    const translations = unitWords.map(word =>
      testDirection === 'en-de' ? word.german : word.english
    )
    const uniqueAnswers = [...new Set(translations)]
    const wrongAnswers = shuffle(
      uniqueAnswers.filter(answer => answer !== correctAnswer)
    ).slice(0, 3)

    return shuffle([correctAnswer, ...wrongAnswers])
  }, [testCard, testMode, unitWords, testDirection, correctAnswer])

  async function checkAnswer(answer: string) {
    if (!testCard || testAnswered || !progressLoaded) return

    const normalize = (value: string) =>
      value.trim().toLocaleLowerCase()

    const isCorrect = normalize(answer) === normalize(correctAnswer)

    setTestAnswer(answer)
    setTestAnswered(true)

    const today = getLocalDateKey()
    const updatedWeekly: WeeklyProgress = {
      ...weekly,
      weekId: getWeekId(),
      studyDays: [...weekly.studyDays],
      difficultWordIds: [...weekly.difficultWordIds],
      difficultCorrectIds: [...weekly.difficultCorrectIds],
      completedGoals: [...weekly.completedGoals]
    }

    if (!isCorrect) {
      setTestFeedback(`Noch nicht richtig. Richtig ist: ${correctAnswer}`)

      if (!updatedWeekly.difficultWordIds.includes(testCard.id)) {
        updatedWeekly.difficultWordIds.push(testCard.id)
      }

      setWeekly(updatedWeekly)
      await saveItem('weeklyProgress', updatedWeekly)

      setTestQueue(current => {
        const alreadyWaiting = current
          .slice(testIndex + 1)
          .some(word => word.id === testCard.id)

        return alreadyWaiting ? current : [...current, testCard]
      })

      return
    }

    setTestCorrect(value => value + 1)
    updatedWeekly.correctAnswers += 1

    if (!updatedWeekly.studyDays.includes(today)) {
      updatedWeekly.studyDays.push(today)
    }

    if (
      updatedWeekly.difficultWordIds.includes(testCard.id) &&
      !updatedWeekly.difficultCorrectIds.includes(testCard.id)
    ) {
      updatedWeekly.difficultCorrectIds.push(testCard.id)
    }

    let bonusXp = 0
    const newlyCompleted: string[] = []

    for (const goal of weeklyGoals) {
      const currentValue =
        goal.id === 'answers'
          ? updatedWeekly.correctAnswers
          : goal.id === 'days'
            ? updatedWeekly.studyDays.length
            : updatedWeekly.difficultCorrectIds.length

      if (
        currentValue >= goal.target &&
        !updatedWeekly.completedGoals.includes(goal.id)
      ) {
        updatedWeekly.completedGoals.push(goal.id)
        newlyCompleted.push(goal.title)
        bonusXp += goal.reward
      }
    }

    updatedWeekly.weeklyXp += bonusXp

    const newXp = xp + 10 + bonusXp
    const newCorrect = correctAnswers + 1

    setXp(newXp)
    setCorrectAnswers(newCorrect)
    setWeekly(updatedWeekly)

    await Promise.all([
      saveItem('progress', {
        id: 'main',
        xp: newXp,
        correctAnswers: newCorrect
      }),
      saveItem('weeklyProgress', updatedWeekly)
    ])

    await checkAchievements(newXp, newCorrect)

    if (bonusXp > 0) {
      setTestFeedback(
        `Richtig! +10 XP und +${bonusXp} Bonus-XP! Wochenziel erreicht: ${newlyCompleted.join(', ')}!`
      )
    } else {
      setTestFeedback('Richtig! +10 XP! Sehr gut!')
    }
  }

  function nextTestQuestion() {
    if (testIndex < testQueue.length - 1) {
      setTestIndex(index => index + 1)
      setTestAnswer('')
      setTestFeedback('')
      setTestAnswered(false)
    } else {
      setTestQueue([])
      setTestIndex(0)
      setTestMode(null)
      setTestAnswer('')
      setTestFeedback('')
      setTestAnswered(false)
    }
  }

  function stopTest() {
    setTestQueue([])
    setTestIndex(0)
    setTestMode(null)
    setTestAnswer('')
    setTestFeedback('')
    setTestAnswered(false)
  }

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
        {installPrompt && (
  <button className="unit" onClick={installApp}>
    App installieren
  </button>
)}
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

      <section className="panel xp-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEIN LERNFORTSCHRITT</p>
            <h2><Trophy size={22}/> Level {level}</h2>
          </div>
          <div className="xp-total"><Zap size={18}/> {xp} XP</div>
        </div>
        <div className="xp-track">
          <div className="xp-fill" style={{ width: `${levelXp}%` }}/>
        </div>
        <p className="helper">
          {progressLoaded
            ? `${levelXp} von 100 XP bis Level ${level + 1}`
            : 'Lade deinen Lernfortschritt...'}
        </p>
      </section>

      <section className="panel weekly-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEINE WOCHENCHALLENGES</p>
            <h2><CalendarDays size={22}/> Diese Woche</h2>
          </div>
          <div className="xp-total">
            <Zap size={17}/> {weekly.weeklyXp} Bonus-XP
          </div>
        </div>

        <p className="helper">
          Neue Ziele gibt es jeden Montag. Deine dauerhaften Erfolge bleiben erhalten.
        </p>

        <div className="weekly-goals">
          {weeklyGoals.map(goal => {
            const value = weeklyGoalValues[goal.id] ?? 0
            const completed = weekly.completedGoals.includes(goal.id)
            const percentage = Math.min(100, (value / goal.target) * 100)

            return (
              <div className="weekly-goal" key={goal.id}>
                <div className="weekly-goal-heading">
                  <div>
                    <strong>{goal.title}</strong>
                    <span>{goal.description}</span>
                  </div>
                  <span className="weekly-reward">
                    {completed ? 'Erreicht ✓' : `+${goal.reward} XP`}
                  </span>
                </div>
                <div className="xp-track">
                  <div className="xp-fill" style={{ width: `${percentage}%` }}/>
                </div>
                <p className="helper">
                  {Math.min(value, goal.target)} / {goal.target}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {achievementNotice && (
        <section className="panel success">
          <strong>{achievementNotice}</strong>
          <button className="unit" onClick={() => setAchievementNotice('')}>
            Schließen
          </button>
        </section>
      )}

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEINE ERFOLGE</p>
            <h2><Trophy size={21}/> Trophäensammlung</h2>
          </div>
          <span className="count">
            {unlockedIds.length} / {achievementDefinitions.length}
          </span>
        </div>

        <div className="achievement-grid">
          {achievements.map(item => {
            const Icon = achievementIcons[item.icon as keyof typeof achievementIcons]
            return (
              <div
                className={item.unlocked ? 'achievement unlocked' : 'achievement locked'}
                key={item.id}
              >
                <div className="achievement-icon">
                  <Icon size={25}/>
                </div>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
                <small>{item.unlocked ? 'Freigeschaltet ✓' : 'Noch gesperrt'}</small>
              </div>
            )
          })}
        </div>
        <p className="helper">
          Richtige Antworten insgesamt: {correctAnswers}
        </p>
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
              stopTest()
            }}
          >
            Alle Units
          </button>
          {units
  .filter(unit => !unit.archived)
  .sort((a, b) =>
    a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: 'base'
    })
  )
  .map(unit => (
  <div key={unit.id} className="unit-item">
    <button
      className={selectedUnit === unit.id ? 'unit active' : 'unit'}
      onClick={() => {
        setSelectedUnit(unit.id)
        setStudyQueue([])
        stopTest()
      }}
    >
      {unit.name}
    </button>

        <button
      className="unit"
      onClick={() => renameUnit(unit)}
      title="Unit umbenennen"
    >
      ✏️
    </button>

    <button
      className="unit"
      onClick={() => deleteUnit(unit)}
      title="Unit löschen"
    >
      🗑️
    </button>
  </div>
))}
                    <button
            className="unit"
            onClick={addUnit}
            title="Neue Unit erstellen"
          >
            +
          </button>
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
            <p>Wähle die Richtung. Die Karten erscheinen in zufälliger Reihenfolge.</p>
            <div className="unit-row">
              <button className="primary" onClick={() => startStudy('en-de')} disabled={!unitWords.length}>
                Englisch → Deutsch
              </button>
              <button className="primary" onClick={() => startStudy('de-en')} disabled={!unitWords.length}>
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
            <p className="helper">Karte {studyIndex + 1} von {studyQueue.length}</p>
            <div className="word" style={{ minHeight: '130px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '14px', textAlign: 'center', padding: '24px' }}>
              <strong style={{ fontSize: '1.7rem' }}>
                {flipped
                  ? direction === 'en-de' ? currentCard.german : currentCard.english
                  : direction === 'en-de' ? currentCard.english : currentCard.german}
              </strong>
              <span>{flipped ? 'Übersetzung' : 'Versuche, die Übersetzung zu erinnern'}</span>
            </div>
            <button className="primary" style={{ width: '100%', marginTop: '14px' }} onClick={() => setFlipped(value => !value)}>
              <RotateCw size={18}/>
              {flipped ? 'Vorderseite anzeigen' : 'Übersetzung aufdecken'}
            </button>
            <div className="unit-row" style={{ marginTop: '14px' }}>
              <button className="unit" onClick={previousCard} disabled={studyIndex === 0}>
                <ChevronLeft size={18}/> Zurück
              </button>
              <button className="primary" onClick={nextCard}>
                {studyIndex === studyQueue.length - 1 ? 'Fertig' : 'Nächste Karte'}
                <ChevronRight size={18}/>
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">LERNMODUS 2</p>
            <h2><ClipboardCheck size={21}/> Vokabeltest</h2>
          </div>
        </div>

        {!testMode ? (
          <>
            <p>Teste dich selbst. Falsch beantwortete Wörter werden später noch einmal abgefragt.</p>
            <p className="helper">Multiple Choice</p>
            <div className="unit-row">
              <button className="primary" disabled={unitWords.length < 2} onClick={() => startTest('choice', 'en-de')}>
                Englisch → Deutsch
              </button>
              <button className="primary" disabled={unitWords.length < 2} onClick={() => startTest('choice', 'de-en')}>
                Deutsch → Englisch
              </button>
            </div>
            {unitWords.length < 2 && <p className="helper">Für Multiple Choice brauchst du mindestens zwei Vokabeln in der Auswahl.</p>}
            <div className="divider"/>
            <p className="helper">Übersetzung eintippen</p>
            <div className="unit-row">
              <button className="primary" disabled={!unitWords.length} onClick={() => startTest('typing', 'en-de')}>
                Englisch → Deutsch
              </button>
              <button className="primary" disabled={!unitWords.length} onClick={() => startTest('typing', 'de-en')}>
                Deutsch → Englisch
              </button>
            </div>
          </>
        ) : testCard ? (
          <div className="study-area">
            <p className="helper">
              Frage {testIndex + 1} von {testQueue.length}
              {' · '}Richtig: {testCorrect}
            </p>
            <div className="word" style={{ minHeight: '110px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '10px', textAlign: 'center', padding: '24px' }}>
              <span>{testDirection === 'en-de' ? 'Übersetze ins Deutsche' : 'Übersetze ins Englische'}</span>
              <strong style={{ fontSize: '1.7rem' }}>{question}</strong>
            </div>

            {testMode === 'choice' ? (
              <div className="unit-row" style={{ marginTop: '14px' }}>
                {choiceOptions.map(option => (
                  <button
                    key={option}
                    className="unit"
                    disabled={testAnswered}
                    onClick={() => checkAnswer(option)}
                    style={{
                      border: testAnswered && option === correctAnswer
                        ? '2px solid #26945b'
                        : testAnswered && option === testAnswer
                          ? '2px solid #d65b5b'
                          : undefined
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ marginTop: '14px' }}>
                <input
                  value={testAnswer}
                  onChange={event => setTestAnswer(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !testAnswered) checkAnswer(testAnswer)
                  }}
                  placeholder="Übersetzung eingeben..."
                  disabled={testAnswered}
                />
                {!testAnswered && (
                  <button className="primary" style={{ width: '100%', marginTop: '10px' }} disabled={!testAnswer.trim()} onClick={() => checkAnswer(testAnswer)}>
                    Antwort prüfen
                  </button>
                )}
              </div>
            )}

            {testFeedback && (
              <p className={testAnswer.trim().toLocaleLowerCase() === correctAnswer.trim().toLocaleLowerCase() ? 'success' : 'helper'}>
                {testFeedback}
              </p>
            )}

            {testAnswered && (
              <button className="primary" style={{ width: '100%', marginTop: '14px' }} onClick={nextTestQuestion}>
                {testIndex === testQueue.length - 1 ? 'Test beenden' : 'Nächste Frage'}
                <ChevronRight size={18}/>
              </button>
            )}

            <button className="unit" style={{ marginTop: '12px' }} onClick={stopTest}>
              Test abbrechen
            </button>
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
            <input value={english} onChange={e => setEnglish(e.target.value)} placeholder="z. B. holiday"/>
          </label>
          <label>
            Deutsche Übersetzung
            <input value={german} onChange={e => setGerman(e.target.value)} placeholder="z. B. Urlaub"/>
          </label>
          <button className="primary" onClick={addWord} disabled={!english.trim() || !german.trim()}>
            <Plus size={18}/> Vokabel speichern
          </button>
          {notice && <p className="success"><CheckCircle2 size={16}/>{notice}</p>}
        </div>

        
<div className="panel photo-panel">
  <div className="photo-icon"><Camera size={25}/></div>
  <p className="eyebrow">SCHULBUCH-IMPORT</p>
  <h2>Vokabelseite fotografieren</h2>

  <label>
    Foto auswählen
    <input
      type="file"
      accept="image/*"
      onChange={async e => {
        const file = e.target.files?.[0]
        if (!file) return

        setPhoto(file)
        setRecognizedText('')
        setOcrLoading(true)
        setNotice('')

        try {
          const tesseract = (
            window as Window & {
              Tesseract?: {
                recognize: (
                  image: File,
                  languages: string
                ) => Promise<{
  data: {
    text: string
    words: Array<{
      text: string
      confidence: number
      bbox: {
        x0: number
        y0: number
        x1: number
        y1: number
      }
    }>
  }
}>
              }
            }
          ).Tesseract

          if (!tesseract) {
            throw new Error('Texterkennung konnte nicht geladen werden.')
          }

          const image = new Image()

image.src = URL.createObjectURL(file)

await new Promise<void>((resolve, reject) => {
  image.onload = () => resolve()
  image.onerror = () =>
    reject(new Error('Das Foto konnte nicht geladen werden.'))
})

          const horizontalLines = detectHorizontalLines(image)
          setDetectedLineCount(horizontalLines.length)

          URL.revokeObjectURL(image.src)

console.log('Erkannte Tabellenlinien:', horizontalLines)
          
const result = await tesseract.recognize(file, 'eng+deu')

setRecognizedText(result.data.text)

// Wörter anhand ihrer vertikalen Position gruppieren
const words = result.data.words
.filter(word => word.text.trim() && word.confidence >= 15)
  

const rows = groupWordsByLine(words)

const detectedRows = rows.map(row =>
  row.map(word => ({
    text: word.text,
    x: word.bbox.x0,
    y: word.bbox.y0
  }))
)

console.log('Erkannte Zeilen:', detectedRows)

const englishColumnEnd = image.naturalWidth * 0.35
const germanColumnStart = image.naturalWidth * 0.47

const parsedWords: Array<{
  id: string
  english: string
  german: string
  uncertain: boolean
}> = []


let pendingGerman = ''

for (const row of rows) {
  const english = row
    .filter(word => {
      const x = (word.bbox.x0 + word.bbox.x1) / 2
      return x < englishColumnEnd
    })
    .sort((a, b) => a.bbox.x0 - b.bbox.x0)
    .map(word => word.text)
    .join(' ')
    .replace(/\[[^\]]*\]/g, '')
.replace(/\[[^\]]*$/, '')
.replace(/\|.*$/, '')
    .replace(/^p\.\s*\d+/i, '')
    .trim()

  const german = row
    .filter(word => {
      const x = (word.bbox.x0 + word.bbox.x1) / 2
      return x >= germanColumnStart
    })
    .sort((a, b) => a.bbox.x0 - b.bbox.x0)
    .map(word => word.text)
    .join(' ')
    .trim()

  if (!english && german) {
    pendingGerman = `${pendingGerman} ${german}`.trim()
    continue
  }

  if (
    english &&
    !/^(topic|intro|unit)\b/i.test(english)
  ) {
    if (pendingGerman && parsedWords.length > 0) {
      parsedWords[parsedWords.length - 1].german +=
        ` ${pendingGerman}`
      pendingGerman = ''
    }

    if (german) {
      parsedWords.push({
        id: makeId(),
        english,
        german,
        uncertain: false
      })
    }
  }
}

if (pendingGerman && parsedWords.length > 0) {
  parsedWords[parsedWords.length - 1].german +=
    ` ${pendingGerman}`
}


setImportedWords(parsedWords)
setShowImportModal(true)




        } catch (error) {
          console.error(error)
          setNotice('Texterkennung fehlgeschlagen. Bitte erneut versuchen.')
        } finally {
          setOcrLoading(false)
        }
      }}
    />
  </label>

  {photo && <p className="helper">Ausgewählt: {photo.name}</p>}

  {ocrLoading && <p>Texterkennung läuft ... bitte warten.</p>}


  <p className="helper">
    Tipp: Fotografiere die Vokabelliste möglichst gerade und bei gutem Licht.
  </p>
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
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Vokabel suchen..."/>
        </div>
        {visibleWords.length ? (
          <div className="word-list">
            {[...visibleWords]
  .sort((a, b) => a.english.localeCompare(b.english, 'en', { sensitivity: 'base' }))
  .map(word => (
              <div
  className="word"
  key={word.id}
  onClick={() => {
    setWordToEdit(word)
    setEditEnglish(word.english)
    setEditGerman(word.german)
  }}
>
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
      {wordToEdit && (
  <div className="import-overlay">
    <div className="import-modal">
      <h2>Vokabel bearbeiten</h2>

      <label>
        Englisch
        <input
          value={editEnglish}
          onChange={e => setEditEnglish(e.target.value)}
        />
      </label>

      <label>
        Deutsch
        <input
          value={editGerman}
          onChange={e => setEditGerman(e.target.value)}
        />
      </label>

      <div className="modal-actions">
        <button onClick={() => setWordToEdit(null)}>
          Abbrechen
        </button>

        <button
          className="primary"
          onClick={saveEditedWord}
          disabled={!editEnglish.trim() || !editGerman.trim()}
        >
          Speichern
        </button>

        <button
          className="danger"
          onClick={deleteEditedWord}
        >
          Löschen
        </button>
      </div>
    </div>
  </div>
)}
      {unitToDelete && (
  <div className="import-overlay">
    <div className="import-modal">
      <h2>{unitToDelete.name} ausblenden?</h2>

      <p>
        Diese Unit wird aus der Lern-Auswahl entfernt.
        Alle gespeicherten Vokabeln bleiben erhalten.
      </p>

      <label>
        <input
          type="checkbox"
          checked={deleteConfirmed}
          onChange={e => setDeleteConfirmed(e.target.checked)}
        />
        Ich möchte diese Unit wirklich ausblenden.
      </label>

      <div className="unit-row">
        <button
          className="unit"
          onClick={() => {
            setUnitToDelete(null)
            setDeleteConfirmed(false)
          }}
        >
          Abbrechen
        </button>

        <button
          className="primary"
          disabled={!deleteConfirmed}
          onClick={async () => {
            const updatedUnit = {
              ...unitToDelete,
              archived: true
            }

            await saveItem('units', updatedUnit)

            setUnits(current =>
              current.map(item =>
                item.id === unitToDelete.id ? updatedUnit : item
              )
            )

            if (selectedUnit === unitToDelete.id) {
              setSelectedUnit('all')
              setStudyQueue([])
              stopTest()
            }

            setUnitToDelete(null)
            setDeleteConfirmed(false)
          }}
        >
          Unit ausblenden
        </button>
      </div>
    </div>
  </div>
)}
      {showImportModal && (
  <div className="import-overlay">
    <div className="import-modal">
      <div className="section-heading">
        <h2>Erkannte Vokabeln</h2>
        <p>Erkannte Tabellenlinien: {detectedLineCount}</p>
        <button
          className="unit"
          onClick={() => setShowImportModal(false)}
        >
          Schließen
        </button>
      </div>

      <p className="helper">
        Überprüfe die erkannten Wörter und korrigiere sie bei Bedarf.
      </p>

      <label>
        Ziel-Unit auswählen
        <select
          value={importUnitId}
          onChange={e => setImportUnitId(e.target.value)}
        >
          {units
  .filter(unit => !unit.archived)
  .sort((a, b) =>
    a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: 'base'
    })
  )
  .map(unit => (
            <option key={unit.id} value={unit.id}>
              {unit.name}
            </option>
          ))}
        </select>
      </label>
      <div>
  <input
    value={manualGerman}
    placeholder="Deutsche Vokabel"
    onChange={e => setManualGerman(e.target.value)}
  />

  <input
    value={manualEnglish}
    placeholder="Fremdsprachige Vokabel"
    onChange={e => setManualEnglish(e.target.value)}
  />

  <button
    className="primary"
    disabled={!manualGerman.trim() || !manualEnglish.trim()}
    onClick={() => {
      setImportedWords(current => [
        ...current,
        {
          id: makeId(),
          english: manualEnglish.trim(),
          german: manualGerman.trim(),
          uncertain: false
        }
      ])
      setManualEnglish('')
      setManualGerman('')
    }}
  >
    Vokabel hinzufügen
  </button>
</div>

      {importedWords.map(word => (
        <div
          key={word.id}
          className="import-word-row"
          style={{
            background: word.uncertain ? '#fff3cd' : '#e5f7ec',
            padding: '10px',
            marginTop: '10px',
            borderRadius: '10px'
          }}
        >
          <input
            value={word.english}
            placeholder="Englisch"
            onChange={e =>
              setImportedWords(current =>
                current.map(item =>
                  item.id === word.id
                    ? { ...item, english: e.target.value }
                    : item
                )
              )
            }
          />

          <input
            value={word.german}
            placeholder="Deutsch"
            onChange={e =>
              setImportedWords(current =>
                current.map(item =>
                  item.id === word.id
                    ? { ...item, german: e.target.value }
                    : item
                )
              )
            }
          />

          <button
            className="unit"
            onClick={() =>
              setImportedWords(current =>
                current.filter(item => item.id !== word.id)
              )
            }
          >
            Löschen
          </button>
        </div>
      ))}

      <button
        className="primary"
        style={{ width: '100%', marginTop: '16px' }}
        disabled={!importedWords.some(
          word => word.english.trim() && word.german.trim()
        ) || !importUnitId}
        onClick={async () => {
          const targetUnit = units.find(
            unit => unit.id === importUnitId
          )

          if (!targetUnit) return

          const validWords = importedWords.filter(
            word => word.english.trim() && word.german.trim()
          )

          const newWords = validWords.map(word => ({
            id: makeId(),
            english: word.english.trim(),
            german: word.german.trim(),
            bookId: targetUnit.bookId,
            unitId: targetUnit.id,
            createdAt: Date.now()
          }))

          for (const word of newWords) {
            await saveItem('vocabulary', word)
          }

          setWords(current => [...current, ...newWords])
          setSelectedUnit(targetUnit.id)
          setShowImportModal(false)
          setImportedWords([])
          setNotice(`${newWords.length} Vokabeln importiert.`)
        }}
      >
        Alle Vokabeln übernehmen
      </button>
    </div>
  </div>
)}

      <footer>VocabMaster · Deine persönliche Lernhilfe</footer>
    </main>
  )
}
