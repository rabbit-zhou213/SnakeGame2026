import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.join(__dirname, 'leaderboard.json')

const app = express()
app.use(express.json())

function readLeaderboard() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf-8')
    return JSON.parse(data)
  } catch {
    return []
  }
}

function writeLeaderboard(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2))
}

// Get top 10
app.get('/api/leaderboard', (req, res) => {
  const lb = readLeaderboard()
  lb.sort((a, b) => b.score - a.score)
  res.json(lb.slice(0, 10))
})

// Submit score
app.post('/api/leaderboard', (req, res) => {
  const { name, score } = req.body
  if (!name || typeof score !== 'number') {
    return res.status(400).json({ error: 'name and score required' })
  }
  const lb = readLeaderboard()
  lb.push({ name: name.slice(0, 20), score, date: new Date().toISOString() })
  lb.sort((a, b) => b.score - a.score)
  writeLeaderboard(lb.slice(0, 50))
  res.json({ ok: true })
})

// Serve static files in production
app.use(express.static(path.join(__dirname, 'dist')))

const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
