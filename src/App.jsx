import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'

const BOARD_SIZE = 25
const INITIAL_SPEED = 150

const Direction = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
}

function getFoodCount(score) {
  if (score >= 15) return 3
  if (score >= 5) return 2
  return 1
}

function getRandomPositions(count, snake, existingFoods = []) {
  const positions = [...existingFoods]
  const occupied = new Set()
  snake.forEach((s) => occupied.add(`${s.x},${s.y}`))
  existingFoods.forEach((f) => occupied.add(`${f.x},${f.y}`))

  while (positions.length < count) {
    const pos = {
      x: Math.floor(Math.random() * BOARD_SIZE),
      y: Math.floor(Math.random() * BOARD_SIZE),
    }
    const key = `${pos.x},${pos.y}`
    if (!occupied.has(key)) {
      occupied.add(key)
      positions.push(pos)
    }
  }
  return positions
}

function createRandomSnake() {
  const dirs = [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT]
  const dir = dirs[Math.floor(Math.random() * dirs.length)]
  const head = {
    x: Math.floor(Math.random() * (BOARD_SIZE - 4)) + 2,
    y: Math.floor(Math.random() * (BOARD_SIZE - 4)) + 2,
  }
  const body = [head]
  for (let i = 1; i < 3; i++) {
    body.push({
      x: head.x - dir.x * i,
      y: head.y - dir.y * i,
    })
  }
  return { snake: body, direction: dir }
}

const BIN_ID = import.meta.env.VITE_JSONBIN_BIN_ID
const ACCESS_KEY = import.meta.env.VITE_JSONBIN_ACCESS_KEY
const BIN_URL = BIN_ID ? `https://api.jsonbin.io/v3/b/${BIN_ID}` : null

function ensureArray(val) {
  return Array.isArray(val) ? val : []
}

function getLocalLeaderboard() {
  try {
    return ensureArray(JSON.parse(localStorage.getItem('snakeLeaderboard') || '[]'))
  } catch {
    return []
  }
}

function setLocalLeaderboard(lb) {
  localStorage.setItem('snakeLeaderboard', JSON.stringify(lb))
}

async function fetchLeaderboard() {
  if (!BIN_URL) return getLocalLeaderboard()
  try {
    const res = await fetch(BIN_URL, {
      headers: { 'X-Access-Key': ACCESS_KEY },
    })
    if (!res.ok) throw new Error('API error')
    const data = await res.json()
    return ensureArray(data.record)
  } catch {
    return getLocalLeaderboard()
  }
}

async function saveToLeaderboard(name, score) {
  // Always read latest from API first to avoid overwriting other scores
  let lb = await fetchLeaderboard()
  lb.push({ name, score, date: new Date().toISOString() })
  lb.sort((a, b) => b.score - a.score)
  if (lb.length > 50) lb.length = 50
  setLocalLeaderboard(lb)

  if (BIN_URL) {
    try {
      await fetch(BIN_URL, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Access-Key': ACCESS_KEY,
        },
        body: JSON.stringify(lb),
      })
    } catch {
      // Silently fail — local data is still saved
    }
  }
}

function App() {
  const initial = createRandomSnake()

  const [snake, setSnake] = useState(initial.snake)
  const [foods, setFoods] = useState(() => getRandomPositions(1, initial.snake))
  const [direction, setDirection] = useState(initial.direction)
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [bestScore, setBestScore] = useState(() => {
    return Number(localStorage.getItem('snakeBestScore')) || 0
  })
  const [isRunning, setIsRunning] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [leaderboard, setLeaderboard] = useState([])
  const [playerName, setPlayerName] = useState('')
  const [scoreSubmitted, setScoreSubmitted] = useState(false)
  const [lbReady, setLbReady] = useState(false)
  const restartBtnRef = useRef(null)
  const lbReadyRef = useRef(false)

  const directionRef = useRef(direction)
  const snakeRef = useRef(snake)
  const foodsRef = useRef(foods)
  const gameOverRef = useRef(gameOver)
  const touchStartRef = useRef(null)
  const inputRef = useRef(null)

  directionRef.current = direction
  snakeRef.current = snake
  foodsRef.current = foods
  gameOverRef.current = gameOver
  lbReadyRef.current = lbReady

  const resetGame = useCallback(() => {
    const { snake: newSnake, direction: newDir } = createRandomSnake()
    setSnake(newSnake)
    setFoods(getRandomPositions(1, newSnake))
    setDirection(newDir)
    setGameOver(false)
    setScore(0)
    setIsRunning(false)
    setShowLeaderboard(false)
    setScoreSubmitted(false)
    setPlayerName('')
    setLbReady(false)
  }, [])

  const handleSubmitScore = useCallback(async () => {
    if (!playerName.trim()) return
    await saveToLeaderboard(playerName.trim(), score)
    setScoreSubmitted(true)
    const lb = await fetchLeaderboard()
    setLeaderboard(ensureArray(lb))
  }, [playerName, score])

  const handleKeyDown = useCallback(
    (e) => {
      if (gameOverRef.current) {
        if (showLeaderboard) {
          if (lbReadyRef.current && (e.key === 'Enter' || e.key === ' ')) {
            resetGame()
          }
          return
        }
        if (e.key === 'Enter' || e.key === ' ') {
          setShowLeaderboard(true)
        }
        return
      }

      if (!isRunning && (e.key === 'Enter' || e.key === ' ')) {
        setIsRunning(true)
        return
      }

      const keyMap = {
        ArrowUp: Direction.DOWN,
        ArrowDown: Direction.UP,
        ArrowLeft: Direction.RIGHT,
        ArrowRight: Direction.LEFT,
        w: Direction.DOWN,
        s: Direction.UP,
        a: Direction.RIGHT,
        d: Direction.LEFT,
        W: Direction.DOWN,
        S: Direction.UP,
        A: Direction.RIGHT,
        D: Direction.LEFT,
      }

      const newDir = keyMap[e.key]
      if (!newDir) return

      const current = directionRef.current
      if (newDir.x + current.x === 0 && newDir.y + current.y === 0) return

      setDirection(newDir)
      e.preventDefault()
    },
    [isRunning, showLeaderboard]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const handleTouchStart = useCallback((e) => {
    const touch = e.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }, [])

  const handleTouchEnd = useCallback((e) => {
    if (!touchStartRef.current) return
    if (gameOverRef.current) return
    const touch = e.changedTouches[0]
    const dx = touch.clientX - touchStartRef.current.x
    const dy = touch.clientY - touchStartRef.current.y
    touchStartRef.current = null

    const minSwipe = 30
    if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return

    let newDir
    if (Math.abs(dx) > Math.abs(dy)) {
      newDir = dx > 0 ? Direction.LEFT : Direction.RIGHT
    } else {
      newDir = dy > 0 ? Direction.UP : Direction.DOWN
    }

    const current = directionRef.current
    if (newDir.x + current.x === 0 && newDir.y + current.y === 0) return
    setDirection(newDir)
  }, [])

  const handleBoardTap = useCallback(() => {
    if (showLeaderboard) return
    if (gameOver) {
      setShowLeaderboard(true)
      return
    }
    if (!isRunning) {
      setIsRunning(true)
    }
  }, [isRunning, gameOver, showLeaderboard])

  const handleDpad = useCallback((newDir) => {
    if (gameOver || !isRunning) return
    const current = directionRef.current
    if (newDir.x + current.x === 0 && newDir.y + current.y === 0) return
    setDirection(newDir)
  }, [isRunning, gameOver])

  useEffect(() => {
    if (!isRunning || gameOver) return

    const speed = Math.max(50, INITIAL_SPEED - Math.floor(score / 10) * 15)

    const interval = setInterval(() => {
      const currentSnake = snakeRef.current
      const currentDir = directionRef.current
      const currentFoods = foodsRef.current

      const head = currentSnake[0]
      const newHead = {
        x: head.x + currentDir.x,
        y: head.y + currentDir.y,
      }

      if (
        newHead.x < 0 ||
        newHead.x >= BOARD_SIZE ||
        newHead.y < 0 ||
        newHead.y >= BOARD_SIZE
      ) {
        setGameOver(true)
        setIsRunning(false)
        setScore((prev) => {
          setBestScore((best) => {
            const newBest = Math.max(best, prev)
            localStorage.setItem('snakeBestScore', String(newBest))
            return newBest
          })
          return prev
        })
        return
      }

      if (currentSnake.some((s) => s.x === newHead.x && s.y === newHead.y)) {
        setGameOver(true)
        setIsRunning(false)
        setScore((prev) => {
          setBestScore((best) => {
            const newBest = Math.max(best, prev)
            localStorage.setItem('snakeBestScore', String(newBest))
            return newBest
          })
          return prev
        })
        return
      }

      const ateIndex = currentFoods.findIndex((f) => f.x === newHead.x && f.y === newHead.y)
      const ate = ateIndex !== -1
      const newSnake = [newHead, ...currentSnake]
      if (!ate) {
        newSnake.pop()
      } else {
        const newScore = score + 1
        const newFoodCount = getFoodCount(newScore)
        // Remove eaten food, then ensure correct count
        const remainingFoods = currentFoods.filter((_, i) => i !== ateIndex)
        const newFoods = getRandomPositions(newFoodCount, newSnake, remainingFoods)
        setScore((s) => s + 1)
        setFoods(newFoods)
      }

      setSnake(newSnake)
    }, speed)

    return () => clearInterval(interval)
  }, [isRunning, gameOver, score])

  // Food relocation timer: when score >= 15, relocate foods every 5 seconds
  useEffect(() => {
    if (!isRunning || gameOver || score < 15) return

    const timer = setInterval(() => {
      const currentSnake = snakeRef.current
      const count = getFoodCount(score)
      setFoods(getRandomPositions(count, currentSnake))
    }, 5000)

    return () => clearInterval(timer)
  }, [isRunning, gameOver, score])

  useEffect(() => {
    if (showLeaderboard) {
      setLbReady(false)
      const timer = setTimeout(() => {
        setLbReady(true)
        restartBtnRef.current?.focus()
      }, 300)
      fetchLeaderboard()
        .then((data) => setLeaderboard(ensureArray(data)))
        .catch(() => setLeaderboard([]))
      return () => clearTimeout(timer)
    }
  }, [showLeaderboard])

  const board = []
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const isHead = snake[0].x === x && snake[0].y === y
      const isSnake = snake.some((s) => s.x === x && s.y === y)
      const isFood = foods.some((f) => f.x === x && f.y === y)

      let className = 'cell'
      if (isHead) className += ' head'
      else if (isSnake) className += ' snake'
      if (isFood) className += ' food'

      board.push(
        <div key={`${x}-${y}`} className={className} />
      )
    }
  }

  return (
    <div className="game-container">
      <div className="title-group">
        <h1 className="title">Snake Game 2026</h1>
        <p className="subtitle">A vibecoding game by rabbit2b</p>
      </div>
      <div className="score-bar">
        <span className="score">Score: {score}</span>
        <span className="best-score">Best: {bestScore}</span>
      </div>
      <div
        className="board-wrapper"
        style={showLeaderboard ? { pointerEvents: 'none' } : undefined}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleBoardTap}
      >
        <div className="board" style={{
          gridTemplateColumns: `repeat(${BOARD_SIZE}, 1fr)`,
        }}>
          {board}
        </div>
        {!isRunning && !gameOver && (
          <div className="overlay start-overlay">
            <div className="start-content">
              <img className="start-logo" src="https://i.ibb.co/xqhZXzKr/Chat-GPT-Image-Aug-10-2026-02-55-30-PM.png" alt="snake" />
              <p className="start-name">Snake will move the<br /><span className="highlight-word">opposite</span> direction</p>
              <p className="start-sub">Tap or press Space to start</p>
            </div>
          </div>
        )}
        {gameOver && !showLeaderboard && (
          <div className="overlay game-over-overlay">
            <h2>Game Over</h2>
            <p className="final-score">{score}</p>
            <p className="go-hint">Press Space or tap to continue</p>
          </div>
        )}
      </div>

      <div className="dpad-wrapper">
        <p className="dpad-hint">Swipe screen or use arrow key</p>
        <div className="dpad">
          <div className="dpad-row">
            <button className="dpad-btn" onTouchStart={(e) => { e.preventDefault(); handleDpad(Direction.DOWN) }} onClick={() => handleDpad(Direction.DOWN)} aria-label="Up">&#9650;</button>
          </div>
          <div className="dpad-row">
            <button className="dpad-btn" onTouchStart={(e) => { e.preventDefault(); handleDpad(Direction.RIGHT) }} onClick={() => handleDpad(Direction.RIGHT)} aria-label="Left">&#9664;</button>
            <div className="dpad-center"></div>
            <button className="dpad-btn" onTouchStart={(e) => { e.preventDefault(); handleDpad(Direction.LEFT) }} onClick={() => handleDpad(Direction.LEFT)} aria-label="Right">&#9654;</button>
          </div>
          <div className="dpad-row">
            <button className="dpad-btn" onTouchStart={(e) => { e.preventDefault(); handleDpad(Direction.UP) }} onClick={() => handleDpad(Direction.UP)} aria-label="Down">&#9660;</button>
          </div>
        </div>
      </div>

      {showLeaderboard && (
        <div className="modal-backdrop" onClick={(e) => e.stopPropagation()}>
          <div className="modal">
            <h2>Leaderboard</h2>
            <button className="restart-btn" ref={restartBtnRef} onClick={lbReady ? resetGame : undefined} disabled={!lbReady} onKeyDown={(e) => e.preventDefault()}>
              Play Again
            </button>
            <div className="lb-divider">
              <span className="lb-divider-text">or save your score</span>
            </div>
            {!scoreSubmitted && (
              <div className="submit-row">
                <input
                  ref={inputRef}
                  className="name-input"
                  type="text"
                  placeholder="Your name"
                  maxLength={20}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSubmitScore() }}
                  enterKeyHint="done"
                  autoComplete="off"
                />
                <button
                  className="submit-btn"
                  onClick={handleSubmitScore}
                  disabled={!playerName.trim()}
                >
                  Save
                </button>
              </div>
            )}
            <ol className="leaderboard-list">
              {Array.isArray(leaderboard) && leaderboard.length === 0 && <li className="empty-msg">No records yet</li>}
              {Array.isArray(leaderboard) && leaderboard.slice(0, 10).map((entry, i) => (
                <li key={i} className={entry.name === playerName.trim() && entry.score === score ? 'highlight' : ''}>
                  <span className="rank">{i + 1}</span>
                  <span className="lb-name">{entry.name}</span>
                  <span className="lb-score">{entry.score}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
