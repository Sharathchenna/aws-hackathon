# News & Trend Intelligence Agent - Technical Plan

## 1. Project Overview

A comprehensive news intelligence platform that fetches, analyzes, and visualizes news articles from multiple sources, providing sentiment analysis, trend detection, and automated alerts for breaking news and sentiment shifts.

### Key Metrics
- **Volume**: ~200 articles/day (analyze only 200 articles)
- **Retention**: 30 days
- **Users**: General public (no authentication required)
- **Processing**: Hybrid - Oracle server for heavy lifting + Supabase for data & API

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                          Frontend Layer                          │
│                   Next.js Dashboard (Vercel)                     │
│              - Real-time charts & visualizations                 │
│              - Article feed with sentiment indicators            │
│              - Trend analysis views                              │
└─────────────────────────────────────────────────────────────────┘
                              ↕ API
┌─────────────────────────────────────────────────────────────────┐
│                        Supabase Backend                          │
│  - PostgreSQL Database (articles, analysis, entities)           │
│  - Edge Functions (API endpoints)                               │
│  - Realtime subscriptions (for live updates)                    │
│  - Storage (for generated reports/PDFs)                         │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                   Oracle Bare Metal Server                       │
│                   News Processing Pipeline                       │
│  - Cron jobs for news fetching                                  │
│  - OpenAI integration for analysis                              │
│  - Alert detection engine                                       │
│  - Batch processing orchestrator                                │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                        External Services                         │
│  - NewsAPI                                                      │
│  - The Guardian API                                             │
│  - RSS Feeds (BBC, Reuters, CNN, etc.)                         │
│  - OpenAI API (GPT-4 for analysis)                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

### Frontend
- **Framework**: Next.js 15 (App Router)
- **UI Library**: Tailwind CSS + shadcn/ui
- **Charts**: Recharts or Chart.js
- **Data Fetching**: React Query (TanStack Query)
- **Deployment**: Vercel

### Backend (Supabase)
- **Database**: PostgreSQL
- **API**: Supabase Edge Functions (Deno)
- **Real-time**: Supabase Realtime
- **Storage**: Supabase Storage (for PDFs/exports)

### Processing Pipeline (Oracle Server)
- **Runtime**: Node.js or Python
- **Job Scheduler**: Node-cron or Python APScheduler
- **Queue**: Bull (Redis-based) for job processing
- **HTTP Client**: Axios/Fetch for API calls
- **OpenAI SDK**: Official OpenAI Node/Python SDK

### External APIs
- NewsAPI.org
- The Guardian API
- RSS Parser (rss-parser npm package)
- OpenAI API (GPT-4 or GPT-4-turbo)

---

## 4. Database Schema (Supabase PostgreSQL)

### Table: `articles`
```sql
CREATE TABLE articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  url TEXT UNIQUE NOT NULL,
  source VARCHAR(100) NOT NULL,
  author VARCHAR(255),
  published_at TIMESTAMP NOT NULL,
  fetched_at TIMESTAMP DEFAULT NOW(),
  image_url TEXT,
  category VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_articles_published ON articles(published_at DESC);
CREATE INDEX idx_articles_source ON articles(source);
CREATE INDEX idx_articles_category ON articles(category);
```

### Table: `article_analysis`
```sql
CREATE TABLE article_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES articles(id) ON DELETE CASCADE,
  sentiment VARCHAR(20) NOT NULL, -- positive, negative, neutral
  sentiment_score DECIMAL(3,2), -- -1.00 to 1.00
  themes JSONB, -- array of themes/topics
  key_points TEXT[], -- array of key points
  summary TEXT,
  analyzed_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(article_id)
);

CREATE INDEX idx_analysis_sentiment ON article_analysis(sentiment);
CREATE INDEX idx_analysis_article ON article_analysis(article_id);
```

### Table: `entities`
```sql
CREATE TABLE entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES articles(id) ON DELETE CASCADE,
  entity_type VARCHAR(50) NOT NULL, -- PERSON, ORGANIZATION, LOCATION, etc.
  entity_name VARCHAR(255) NOT NULL,
  relevance_score DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_entities_article ON entities(article_id);
CREATE INDEX idx_entities_name ON entities(entity_name);
CREATE INDEX idx_entities_type ON entities(entity_type);
```

### Table: `trends`
```sql
CREATE TABLE trends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic VARCHAR(255) NOT NULL,
  article_count INTEGER DEFAULT 1,
  sentiment_avg DECIMAL(3,2),
  first_seen TIMESTAMP DEFAULT NOW(),
  last_updated TIMESTAMP DEFAULT NOW(),
  trending_score DECIMAL(5,2), -- calculated score
  date DATE NOT NULL,
  UNIQUE(topic, date)
);

CREATE INDEX idx_trends_score ON trends(trending_score DESC);
CREATE INDEX idx_trends_date ON trends(date DESC);
```

### Table: `alerts`
```sql
CREATE TABLE alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type VARCHAR(50) NOT NULL, -- breaking_news, sentiment_shift
  title TEXT NOT NULL,
  description TEXT,
  severity VARCHAR(20), -- low, medium, high, critical
  related_articles UUID[],
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  is_read BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_alerts_created ON alerts(created_at DESC);
CREATE INDEX idx_alerts_type ON alerts(alert_type);
```

### Table: `daily_summaries`
```sql
CREATE TABLE daily_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE UNIQUE NOT NULL,
  total_articles INTEGER,
  sentiment_breakdown JSONB, -- {positive: 45, neutral: 30, negative: 25}
  top_entities JSONB,
  top_themes JSONB,
  summary_text TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## 5. News Processing Pipeline (Oracle Server)

### 5.1 News Fetching Module

**Frequency**: Every 2 hours (12 runs/day for 200 articles = ~17 articles per batch)

**Why Oracle Server?**
- Can run long-running processes without timeout limits
- Better for batch processing OpenAI calls (can parallelize)
- Direct control over scheduling and error handling
- Can handle Redis queue for job management

```javascript
// Pseudo-code structure
class NewsFetcher {
  constructor() {
    this.supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
    this.maxArticlesPerRun = 17;
  }

  async fetchFromNewsAPI(query, pageSize = 5) {
    // Fetch from NewsAPI
    // Return articles array
  }

  async fetchFromGuardian(query, pageSize = 5) {
    // Fetch from Guardian API
    // Return articles array
  }

  async fetchFromRSS(feedUrls) {
    // Parse RSS feeds
    // Return articles array
  }

  async aggregateNews() {
    const allArticles = [];

    // Fetch from all sources in parallel
    const [newsApiArticles, guardianArticles, rssArticles] = await Promise.all([
      this.fetchFromNewsAPI('technology OR finance OR politics', 6),
      this.fetchFromGuardian('world|business|technology', 6),
      this.fetchFromRSS(['https://rss.bbc.co.uk/rss/newsonline_world_edition/front_page/rss.xml'], 5)
    ]);

    allArticles.push(...newsApiArticles, ...guardianArticles, ...rssArticles);

    // Deduplicate by URL
    const unique = this.deduplicateByURL(allArticles);

    // Limit to max articles per run
    const limited = unique.slice(0, this.maxArticlesPerRun);

    // Store in Supabase
    await this.storeArticles(limited);

    return limited;
  }

  async storeArticles(articles) {
    const { data, error } = await this.supabase
      .from('articles')
      .upsert(articles, { onConflict: 'url' });

    if (error) throw error;
    return data;
  }
}
```

**Topics to Track**:
- Technology
- Finance
- Politics
- Business
- World News
- Health

### 5.2 Analysis Module (OpenAI Integration)

**Batch Processing Strategy**: Process articles in batches of 10 concurrently to optimize OpenAI API usage

```javascript
class ArticleAnalyzer {
  constructor() {
    this.openai = new OpenAI({ apiKey: OPENAI_API_KEY });
    this.supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
    this.batchSize = 10;
  }

  async analyzeArticle(article) {
    const prompt = `
      Analyze the following news article and provide a JSON response with:
      1. sentiment: "positive" | "negative" | "neutral"
      2. sentiment_score: number from -1 to 1
      3. themes: array of max 5 theme strings
      4. entities: array of objects with {name, type, relevance_score}
         - type can be: PERSON, ORGANIZATION, LOCATION, EVENT
      5. key_points: array of 3-5 key point strings
      6. summary: one-paragraph summary (max 150 words)

      Article Title: ${article.title}
      Description: ${article.description || 'N/A'}
      Content: ${article.content || article.description}
    `;

    const response = await this.openai.chat.completions.create({
      model: "gpt-4-turbo",
      messages: [{role: "user", content: prompt}],
      response_format: { type: "json_object" },
      temperature: 0.3  // Lower temperature for more consistent analysis
    });

    return JSON.parse(response.choices[0].message.content);
  }

  async processUnanalyzedArticles() {
    // Get articles without analysis
    const { data: articles } = await this.supabase
      .from('articles')
      .select('*')
      .is('analyzed_at', null)
      .limit(200);  // Process up to 200 articles

    if (!articles || articles.length === 0) {
      console.log('No articles to analyze');
      return;
    }

    console.log(`Analyzing ${articles.length} articles...`);

    // Process in batches to avoid overwhelming OpenAI API
    for (let i = 0; i < articles.length; i += this.batchSize) {
      const batch = articles.slice(i, i + this.batchSize);

      const analyses = await Promise.allSettled(
        batch.map(article => this.analyzeAndStore(article))
      );

      const successful = analyses.filter(r => r.status === 'fulfilled').length;
      const failed = analyses.filter(r => r.status === 'rejected').length;

      console.log(`Batch ${Math.floor(i / this.batchSize) + 1}: ${successful} success, ${failed} failed`);

      // Rate limiting: wait 1 second between batches
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  async analyzeAndStore(article) {
    try {
      const analysis = await this.analyzeArticle(article);

      // Store analysis
      await this.supabase.from('article_analysis').upsert({
        article_id: article.id,
        sentiment: analysis.sentiment,
        sentiment_score: analysis.sentiment_score,
        themes: analysis.themes,
        key_points: analysis.key_points,
        summary: analysis.summary
      });

      // Store entities
      if (analysis.entities && analysis.entities.length > 0) {
        const entities = analysis.entities.map(e => ({
          article_id: article.id,
          entity_type: e.type,
          entity_name: e.name,
          relevance_score: e.relevance_score || 0.5
        }));

        await this.supabase.from('entities').insert(entities);
      }

      // Mark article as analyzed
      await this.supabase
        .from('articles')
        .update({ analyzed_at: new Date().toISOString() })
        .eq('id', article.id);

      return { success: true, article_id: article.id };
    } catch (error) {
      console.error(`Failed to analyze article ${article.id}:`, error);
      throw error;
    }
  }
}
```

### 5.3 Trend Detection Engine

```javascript
class TrendDetector {
  async detectTrends(timeWindow = '24h') {
    // Query articles from last 24h
    // Group by entities and themes
    // Calculate trending score based on:
    //   - Frequency of mention
    //   - Recency
    //   - Sentiment velocity
    // Update trends table
  }

  async calculateTrendingScore(topic, articles) {
    const frequency = articles.length;
    const recency = /* time-weighted score */;
    const sentiment_momentum = /* sentiment change rate */;

    return (frequency * 0.5) + (recency * 0.3) + (sentiment_momentum * 0.2);
  }
}
```

### 5.4 Alert Detection System

```javascript
class AlertSystem {
  async detectBreakingNews(article, analysis) {
    // Criteria for breaking news:
    // 1. Multiple sources reporting same story within 1 hour
    // 2. High-impact entities mentioned
    // 3. Extreme sentiment scores (>0.8 or <-0.8)

    if (meetsBreakingCriteria) {
      await this.createAlert({
        type: 'breaking_news',
        severity: 'high',
        article_id: article.id
      });
    }
  }

  async detectSentimentShift(entity) {
    // Compare 24h avg sentiment vs 7-day avg
    // Alert if shift > 0.3 points

    const recentSentiment = /* last 24h avg */;
    const baselineSentiment = /* 7-day avg */;
    const shift = Math.abs(recentSentiment - baselineSentiment);

    if (shift > 0.3) {
      await this.createAlert({
        type: 'sentiment_shift',
        severity: shift > 0.5 ? 'critical' : 'medium',
        entity: entity
      });
    }
  }
}
```

### 5.5 Cron Job Schedule (Oracle Server with node-cron)

```javascript
// Main orchestrator using node-cron
const cron = require('node-cron');

// Initialize all modules
const fetcher = new NewsFetcher();
const analyzer = new ArticleAnalyzer();
const trendDetector = new TrendDetector();
const alertSystem = new AlertSystem();

// Schedule jobs
class PipelineOrchestrator {
  start() {
    // Fetch news every 2 hours
    cron.schedule('0 */2 * * *', async () => {
      console.log('Starting news fetch...');
      try {
        const articles = await fetcher.aggregateNews();
        console.log(`Fetched ${articles.length} articles`);
      } catch (error) {
        console.error('News fetch failed:', error);
      }
    });

    // Analyze articles every 3 hours (offset from fetch)
    cron.schedule('30 */3 * * *', async () => {
      console.log('Starting article analysis...');
      try {
        await analyzer.processUnanalyzedArticles();
        console.log('Article analysis complete');
      } catch (error) {
        console.error('Analysis failed:', error);
      }
    });

    // Detect trends every 6 hours
    cron.schedule('0 */6 * * *', async () => {
      console.log('Starting trend detection...');
      try {
        await trendDetector.detectTrends();
        console.log('Trend detection complete');
      } catch (error) {
        console.error('Trend detection failed:', error);
      }
    });

    // Check for alerts every 15 minutes
    cron.schedule('*/15 * * * *', async () => {
      console.log('Checking for alerts...');
      try {
        await alertSystem.checkForAlerts();
      } catch (error) {
        console.error('Alert check failed:', error);
      }
    });

    // Generate daily summary at midnight
    cron.schedule('0 0 * * *', async () => {
      console.log('Generating daily summary...');
      try {
        await this.generateDailySummary();
        console.log('Daily summary generated');
      } catch (error) {
        console.error('Daily summary failed:', error);
      }
    });

    // Cleanup old articles at 1 AM daily
    cron.schedule('0 1 * * *', async () => {
      console.log('Cleaning up old articles...');
      try {
        await this.cleanupOldArticles();
        console.log('Cleanup complete');
      } catch (error) {
        console.error('Cleanup failed:', error);
      }
    });

    console.log('All cron jobs scheduled and running');
  }

  async generateDailySummary() {
    // Implementation for daily summary
  }

  async cleanupOldArticles() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { error } = await supabase
      .from('articles')
      .delete()
      .lt('created_at', thirtyDaysAgo.toISOString());

    if (error) throw error;
  }
}

// Start the orchestrator
const orchestrator = new PipelineOrchestrator();
orchestrator.start();
```

---

## 6. Frontend Dashboard (Next.js)

### 6.1 Pages/Routes

```
/                      → Home/Overview Dashboard
/articles              → All Articles Feed
/articles/[id]         → Individual Article Detail
/trends                → Trending Topics & Themes
/entities              → Entity Analysis (People, Orgs, Locations)
/alerts                → Alert Center
/analytics             → Advanced Analytics & Insights
```

### 6.2 Dashboard Components

#### Overview Dashboard (`/`)
- **Hero Stats Cards**:
  - Total articles today
  - Sentiment breakdown (pie chart)
  - Active alerts count
  - Top trending topic

- **Sentiment Timeline**: Line chart showing sentiment over last 7 days
- **Breaking News Ticker**: Horizontal scrolling alerts
- **Top Entities**: Bar chart of most mentioned entities
- **Recent Articles Grid**: Card layout with sentiment indicators

#### Articles Feed (`/articles`)
- **Filters**:
  - Source (NewsAPI, Guardian, RSS)
  - Sentiment (Positive/Neutral/Negative)
  - Date range
  - Category
  - Search by keyword

- **Article Card**:
  - Title, source, timestamp
  - Sentiment badge (color-coded)
  - Key entities tags
  - Summary snippet
  - Quick actions (read more, share)

#### Trends Page (`/trends`)
- **Trending Topics Chart**: Bubble chart (size = article count, color = sentiment)
- **Trend Velocity**: Shows topics gaining/losing momentum
- **Theme Cloud**: Interactive word cloud
- **Historical Trends**: Compare current vs past weeks

#### Entity Analysis (`/entities`)
- **Entity Network Graph**: Visualize connections between entities
- **Entity Sentiment Over Time**: Line charts for selected entities
- **Entity Mentions Ranking**: Leaderboard
- **Entity Deep Dive**: Click entity → see all related articles

#### Alerts Center (`/alerts`)
- **Alert Feed**: Chronological list with severity indicators
- **Alert Filters**: By type, severity, date
- **Alert Detail**: Expandable panels with related articles
- **Mark as Read**: Functionality to manage alerts

#### Analytics Page (`/analytics`)
- **Sentiment Distribution**: Histogram
- **Source Performance**: Compare article count & quality by source
- **Category Breakdown**: Pie/donut chart
- **Engagement Metrics**: Most viewed articles
- **Export Options**: Download reports as PDF/CSV

### 6.3 Visualization Libraries

```json
{
  "recharts": "^2.10.0",           // Primary charting
  "d3": "^7.8.5",                  // Custom visualizations
  "react-wordcloud": "^1.2.7",     // Word clouds
  "react-force-graph-2d": "^1.25.0" // Network graphs
}
```

### 6.4 Real-time Updates

```javascript
// Using Supabase Realtime
const channel = supabase
  .channel('alerts')
  .on('postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'alerts' },
    (payload) => {
      // Show toast notification
      // Update alert count
      // Add to alerts feed
    }
  )
  .subscribe();
```

---

## 7. API Endpoints (Supabase Edge Functions)

### REST Endpoints

```
GET  /api/articles              - List articles (paginated, filtered)
GET  /api/articles/:id          - Get article details with analysis
GET  /api/trends                - Get trending topics
GET  /api/trends/:topic         - Get trend details
GET  /api/entities              - List all entities
GET  /api/entities/:name        - Get entity analysis
GET  /api/alerts                - Get alerts (unread/all)
POST /api/alerts/:id/read       - Mark alert as read
GET  /api/analytics/summary     - Get daily summary
GET  /api/analytics/sentiment   - Sentiment data for charts
GET  /api/search                - Search articles, entities, themes
```

### Example Response Formats

```json
// GET /api/articles
{
  "data": [
    {
      "id": "uuid",
      "title": "Article Title",
      "source": "NewsAPI",
      "published_at": "2025-11-09T10:30:00Z",
      "sentiment": "positive",
      "sentiment_score": 0.75,
      "themes": ["technology", "ai", "innovation"],
      "entities": [
        {"name": "OpenAI", "type": "ORGANIZATION"},
        {"name": "Sam Altman", "type": "PERSON"}
      ],
      "summary": "Brief summary..."
    }
  ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 1000
  }
}
```

---

## 8. Deployment Strategy

### Frontend (Vercel)
```bash
# next.config.js
module.exports = {
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  }
}
```

### Processing Pipeline (Oracle Server)
```bash
# Setup on Oracle server
1. Install Node.js 20 LTS
2. Clone repository
3. Install dependencies: npm install
4. Setup environment variables (.env file)
5. Setup PM2 for process management: pm2 start pipeline.js
6. Configure nginx reverse proxy (if exposing metrics endpoint)
7. Setup monitoring (PM2 monitoring or custom health checks)
```

### Environment Variables

```env
# Oracle Server (.env)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
NEWSAPI_KEY=your-newsapi-key
GUARDIAN_API_KEY=your-guardian-key
OPENAI_API_KEY=your-openai-key
RSS_FEEDS=https://feed1.com,https://feed2.com
NODE_ENV=production
```

---

## 9. Cost Estimation (Monthly)

### API Costs
- **NewsAPI**: Free tier works! (100 req/day, we only need 12/day)
- **The Guardian**: Free (12 calls/second, 5000/day - more than enough)
- **RSS Feeds**: Free
- **OpenAI**: ~200 articles/day × 30 days = 6,000 articles/month
  - GPT-4-turbo: ~$0.01 per article = **$60/month**
  - GPT-4o-mini (cheaper, still good): ~$0.001 per article = **$6/month**
  - Recommended: **GPT-4o-mini for MVP**, upgrade to GPT-4-turbo if needed

### Infrastructure
- **Supabase**: Free tier (up to 500MB database, 2GB bandwidth) - **$0**
  - With 200 articles/day for 30 days = ~6,000 articles
  - Average article size ~5KB = ~30MB total
  - Well within free tier limits
- **Vercel**: Free tier (hobby) - **$0**
- **Oracle Server**: Already available - **$0**

### Total Estimated: **$6-$60/month** (depending on OpenAI model)
### Recommended for MVP: **$6/month** (using GPT-4o-mini)

---

## 10. Implementation Phases

### Phase 1: Foundation (Week 1)
- [ ] Setup Supabase project & database schema
- [ ] Setup Next.js project with Tailwind + shadcn/ui
- [ ] Configure Oracle server environment
- [ ] Implement basic news fetching from NewsAPI
- [ ] Create simple article storage pipeline

### Phase 2: Analysis Pipeline (Week 2)
- [ ] Integrate OpenAI for article analysis
- [ ] Implement entity extraction
- [ ] Build sentiment analysis pipeline
- [ ] Setup cron jobs for automated fetching
- [ ] Add Guardian API and RSS feed support

### Phase 3: Frontend Dashboard (Week 3)
- [ ] Build overview dashboard with stats
- [ ] Create articles feed with filters
- [ ] Implement article detail pages
- [ ] Add basic charts (sentiment timeline, entity bars)
- [ ] Setup Supabase realtime for live updates

### Phase 4: Intelligence Features (Week 4)
- [ ] Implement trend detection algorithm
- [ ] Build alert detection system (breaking news, sentiment shifts)
- [ ] Create trends visualization page
- [ ] Build entity analysis page with network graphs
- [ ] Add alert center with notifications

### Phase 5: Polish & Optimization (Week 5)
- [ ] Advanced analytics page
- [ ] PDF report generation
- [ ] Performance optimization (caching, pagination)
- [ ] Mobile responsiveness
- [ ] Error handling & logging
- [ ] Data cleanup jobs (30-day retention)

### Phase 6: Testing & Launch (Week 6)
- [ ] End-to-end testing
- [ ] Load testing (200 articles/day simulation)
- [ ] Deploy to production (Vercel + Oracle server)
- [ ] Monitor for 1 week
- [ ] Collect feedback & iterate

---

## 11. Key Features Summary

✅ **Multi-Source Aggregation**: NewsAPI, Guardian, RSS feeds
✅ **AI-Powered Analysis**: OpenAI GPT sentiment, themes, entities
✅ **Real-time Alerts**: Breaking news & sentiment shift detection
✅ **Trend Intelligence**: Automated trend detection with scoring
✅ **Beautiful Visualizations**: Charts, graphs, word clouds, network maps
✅ **30-Day History**: Full search and analytics on historical data
✅ **Hybrid Architecture**: Oracle server (processing) + Supabase (data) + Next.js (UI)
✅ **Cost-Effective**: ~$6/month for 200 articles/day (can scale to more)
✅ **No Auth Required**: Public dashboard for general users
✅ **Real-time Updates**: Supabase Realtime for live dashboard updates

---

## 12. Future Enhancements (Post-MVP)

- **Email Digests**: Daily/weekly summary emails
- **Custom Alerts**: User-defined alert rules
- **Advanced Filters**: ML-based topic categorization
- **Multi-language Support**: Non-English news sources
- **Social Media Integration**: Twitter/X trending topics
- **API Access**: Public API for third-party integrations
- **Mobile App**: React Native companion app
- **Webhook Support**: Send alerts to Slack, Discord, etc.

---

## 13. Success Metrics

- **Pipeline Health**: >95% uptime for news fetching on Oracle server
- **Processing Speed**: <5 min average time from fetch to analysis
- **Analysis Accuracy**: >80% sentiment accuracy (manual validation)
- **Alert Precision**: <15% false positive rate for breaking news alerts
- **User Engagement**: Track page views, time on site, most viewed articles
- **Data Coverage**: Successfully fetch and analyze 180+ articles/day (90% of target 200)
- **Cost Efficiency**: Stay within $10/month budget

---

## Next Steps

1. Review and approve this plan
2. Setup Supabase project
3. Initialize Next.js repository
4. Configure Oracle server access
5. Obtain API keys (NewsAPI, Guardian, OpenAI)
6. Begin Phase 1 implementation

---

**Project Duration**: 6 weeks (can be accelerated to 4 weeks with focused effort)
**Team Size**: 1-2 developers
**Complexity**: Medium-High

---

## 14. Oracle Server Setup Guide

### Prerequisites
```bash
# SSH into Oracle server
ssh user@your-oracle-server

# Update system packages
sudo apt update && sudo apt upgrade -y
```

### Install Node.js 20 LTS
```bash
# Install Node.js using NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v20.x.x
npm --version
```

### Install PM2 (Process Manager)
```bash
# Install PM2 globally
sudo npm install -g pm2

# Configure PM2 to start on system boot
pm2 startup
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u your-username --hp /home/your-username
```

### Project Setup
```bash
# Create project directory
mkdir -p ~/news-intelligence-pipeline
cd ~/news-intelligence-pipeline

# Initialize Node.js project
npm init -y

# Install dependencies
npm install @supabase/supabase-js openai node-cron axios rss-parser dotenv

# Optional: Install Redis for queue management (if needed)
sudo apt install redis-server -y
npm install bull
```

### Environment Configuration
```bash
# Create .env file
cat > .env << 'EOF'
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key

# News APIs
NEWSAPI_KEY=your-newsapi-key
GUARDIAN_API_KEY=your-guardian-api-key

# RSS Feeds (comma-separated)
RSS_FEEDS=https://rss.bbc.co.uk/rss/newsonline_world_edition/front_page/rss.xml,https://feeds.reuters.com/reuters/topNews

# OpenAI
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4o-mini

# Environment
NODE_ENV=production
LOG_LEVEL=info
EOF

# Secure the .env file
chmod 600 .env
```

### Create Main Pipeline File
```bash
# This will be created during implementation
# For now, just create the structure
mkdir -p src/{fetchers,analyzers,detectors,utils}
touch src/index.js
```

### Deploy with PM2
```bash
# Start the pipeline with PM2
pm2 start src/index.js --name news-pipeline

# Save PM2 process list
pm2 save

# Monitor logs
pm2 logs news-pipeline

# Other useful PM2 commands
pm2 status           # Check status
pm2 restart news-pipeline
pm2 stop news-pipeline
pm2 delete news-pipeline
```

### Setup Monitoring (Optional)
```bash
# Install PM2 monitoring
pm2 install pm2-logrotate  # Rotate logs automatically

# Configure log rotation
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### Firewall Configuration (if needed)
```bash
# If you want to expose a health check endpoint
sudo ufw allow 3000/tcp  # Adjust port as needed
sudo ufw enable
sudo ufw status
```

### Health Check Endpoint (Optional)
```javascript
// Add to your pipeline for monitoring
const express = require('express');
const app = express();

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

app.listen(3000, () => {
  console.log('Health check endpoint running on port 3000');
});
```

---

## 15. Database Schema - Additional Field

Add an `analyzed_at` field to the articles table for tracking:

```sql
-- Add to articles table
ALTER TABLE articles ADD COLUMN analyzed_at TIMESTAMP;

CREATE INDEX idx_articles_analyzed ON articles(analyzed_at) WHERE analyzed_at IS NULL;
```

This helps efficiently query unanalyzed articles.

---

## 16. Why This Architecture Works

### Division of Responsibilities

**Oracle Server (Heavy Processing)**:
- ✅ No timeout limits for OpenAI API calls
- ✅ Can run batch operations efficiently
- ✅ Full control over scheduling with node-cron
- ✅ Can parallelize OpenAI requests (10 concurrent)
- ✅ Handles error recovery and retries
- ✅ No cold start issues

**Supabase (Data & Real-time)**:
- ✅ Managed PostgreSQL database
- ✅ Real-time subscriptions for dashboard
- ✅ Built-in API with row-level security
- ✅ Storage for future PDF reports
- ✅ Free tier is sufficient for 200 articles/day
- ✅ Automatic backups

**Next.js on Vercel (Frontend)**:
- ✅ Fast, modern UI framework
- ✅ Server-side rendering for SEO
- ✅ Automatic deployments from Git
- ✅ Edge functions for API routes
- ✅ Free hosting on Vercel

### Data Flow
```
News Sources → Oracle Server (fetch) → Supabase (store)
                      ↓
Supabase (unanalyzed) → Oracle Server (analyze) → Supabase (store analysis)
                      ↓
              Supabase (data) → Next.js Dashboard (display)
                      ↓
         Supabase Realtime → Browser (live updates)
```

This architecture is:
- **Cost-effective**: Only $6/month
- **Scalable**: Can easily increase to 1000+ articles/day
- **Reliable**: Each component can fail independently
- **Maintainable**: Clear separation of concerns
