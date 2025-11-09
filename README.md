# News & Trend Intelligence Agent

A comprehensive news intelligence platform that fetches, analyzes, and visualizes news articles from multiple sources, providing sentiment analysis, trend detection, and automated alerts.

## 🏗️ Architecture

- **Processing Pipeline** (Oracle Server): Node.js-based news fetching, OpenAI analysis, and trend detection
- **Backend** (Supabase): PostgreSQL database, real-time subscriptions, and API
- **Frontend** (Next.js): Interactive dashboard with charts and visualizations

## 📁 Project Structure

```
.
├── pipeline/                 # Oracle server processing pipeline
│   ├── src/
│   │   ├── fetchers/        # News source fetchers
│   │   ├── analyzers/       # OpenAI analysis modules
│   │   ├── detectors/       # Trend and alert detection
│   │   └── utils/           # Shared utilities
│   ├── package.json
│   └── .env.example
│
└── frontend/                 # Next.js dashboard
    ├── src/
    │   ├── app/             # Next.js app router pages
    │   ├── components/      # React components
    │   └── lib/             # Utilities and Supabase client
    ├── package.json
    └── .env.local.example
```

## 🚀 Quick Start

### Prerequisites

- Node.js 20 LTS
- Supabase account
- API Keys:
  - NewsAPI
  - The Guardian API
  - OpenAI API

### 1. Setup Supabase Database

Run the SQL schema from `pipeline/schema.sql` in your Supabase SQL editor.

### 2. Setup Processing Pipeline (Oracle Server)

```bash
cd pipeline
npm install
cp .env.example .env
# Edit .env with your API keys
node src/index.js
```

For production with PM2:
```bash
pm2 start src/index.js --name news-pipeline
pm2 save
```

### 3. Setup Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local
# Edit .env.local with Supabase credentials
npm run dev
```

## 📊 Features

- ✅ Multi-source news aggregation (NewsAPI, Guardian, NewsData.io, curated RSS)
- ✅ AI-powered sentiment analysis
- ✅ Entity extraction (people, organizations, locations)
- ✅ Trend detection with scoring
- ✅ Real-time breaking news alerts
- ✅ Sentiment shift detection
- ✅ Interactive dashboards with charts
- ✅ 30-day historical data retention
- ✅ Real-time updates via Supabase

## 💰 Cost Estimation

- **OpenAI API**: ~$6/month (GPT-4o-mini, 200 articles/day)
- **Supabase**: Free tier (sufficient for MVP)
- **Vercel**: Free tier
- **Oracle Server**: Already available

**Total: ~$6/month**

## 📖 Documentation

See [NEWS_INTELLIGENCE_AGENT_PLAN.md](./NEWS_INTELLIGENCE_AGENT_PLAN.md) for detailed technical architecture and implementation plan.

## 🛠️ Development

### Pipeline Development

```bash
cd pipeline
npm run dev          # Run with auto-reload
npm run test         # Run tests
npm run lint         # Lint code
```

### Frontend Development

```bash
cd frontend
npm run dev          # Development server
npm run build        # Production build
npm run lint         # Lint code
```

## 📦 Deployment

### Frontend (Vercel)

```bash
cd frontend
vercel deploy
```

### Pipeline (Oracle Server)

See Oracle Server Setup Guide in the technical plan.

## 🔑 Environment Variables

### Pipeline (.env)

```
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_KEY=your-service-key
NEWSAPI_KEY=your-newsapi-key
GUARDIAN_API_KEY=your-guardian-key
OPENAI_API_KEY=your-openai-key
NEWSDATA_API_KEY=optional-newsdata-key
RSS_FEEDS=comma-separated custom RSS feeds (optional)
MAX_ARTICLES_PER_RUN=40
```

### Frontend (.env.local)

```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## 📝 License

MIT
