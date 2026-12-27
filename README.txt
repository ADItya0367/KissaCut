KissaCut on Render: New > Web Service. Build command: npm install. Start command: npm start.
Environment variables:
  GEMINI_API_KEY  key from Google AI Studio, with billing on (never put it in config.js)
  ACCESS_CODE     a password you choose; needed to generate AI thumbnails
  DAILY_LIMIT     optional, default 50 images a day (resets if the server restarts)
  IMAGE_MODEL     optional, default gemini-nano-banana-2.1
Run locally: set the same variables, then npm start and open http://localhost:3000
