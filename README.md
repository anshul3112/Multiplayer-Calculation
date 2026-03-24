# Maths Daily

Full-stack daily maths speed practice app with React + Tailwind frontend and Express + MongoDB backend.

## Features

- Auth with signup/login using name + email + password
- Learn section:
  - Multiplication table for selected number
  - Squares 1 to 50
  - Cubes 1 to 50
  - Square roots and cube roots display
- Daily practice:
  - Operations: addition, subtraction, multiplication, division, fraction, square, cube, squareRoot, cubeRoot
  - Number range sliders (min/max)
  - Question count slider
  - One-by-one random questions
  - Green/red/amber feedback for correct/wrong/skipped
  - Stopwatch per question
- Two practice modes:
  - User mode: tracked in analytics
  - Incognito mode: does not impact user analytics and can be used without login
- Stats:
  - Attempted, correct, wrong, skipped, total
  - Accuracy percentage and correct/total
  - Detailed history
  - Per-question analysis with time spent
- MongoDB aggregation pipelines for summary and history analysis

## Project Structure

- client: React + Vite + Tailwind UI
- server: Express + MongoDB API

## Environment Variables

Create server/.env and add:

PORT=8000
MONGO_URI=
ACCESS_TOKEN_SECRET=
ACCESS_TOKEN_EXPIRY=5d

## Run Backend

1. Open terminal in server
2. Install dependencies (already installed in this setup): npm install
3. Start dev server: npm run dev

Backend base URL: http://localhost:8000/api

## Run Frontend

1. Open terminal in client
2. Install dependencies (already installed in this setup): npm install
3. Start frontend: npm run dev

Frontend URL: http://localhost:5173

## Important Notes

- Current Vite version is pinned to v5 to support Node v22.11.
- Division and root practice are integer-only by generation strategy.
- Incognito sessions are stored separately and excluded from user stats.
