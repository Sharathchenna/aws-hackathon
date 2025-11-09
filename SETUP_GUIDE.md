# News Intelligence Agent - Setup Guide

Complete step-by-step guide to get your news intelligence platform up and running.

## Prerequisites

- Node.js 20 LTS or higher
- npm or yarn package manager
- A Supabase account (free tier works!)
- API keys for:
  - NewsAPI.org (free tier)
  - The Guardian API (free)
  - OpenAI API (paid, ~$6/month for MVP)

## Step 1: Supabase Setup

### 1.1 Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign up/login
2. Click "New Project"
3. Fill in:
   - Project name: `news-intelligence`
   - Database password: (save this securely)
   - Region: Choose closest to you
4. Wait for project to be created (~2 minutes)

### 1.2 Setup Database Schema

1. In your Supabase project, click "SQL Editor" in the sidebar
2. Click "New Query"
3. Copy the entire contents of `pipeline/schema.sql`
4. Paste into the SQL editor and click "Run"
5. Verify tables were created in "Table Editor"

### 1.3 Get API Credentials

1. Go to "Project Settings" → "API"
2. Copy:
   - `Project URL` → This is your `SUPABASE_URL`
   - `anon public` key → This is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → This is your `SUPABASE_SERVICE_KEY` (keep secret!)

## Step 2: Get External API Keys

### 2.1 NewsAPI

1. Go to [newsapi.org](https://newsapi.org)
2. Click "Get API Key"
3. Sign up for free tier (100 requests/day)
4. Copy your API key

### 2.2 The Guardian

1. Go to [The Guardian Open Platform](https://open-platform.theguardian.com/access/)
2. Register for a developer key
3. Copy your API key

### 2.3 OpenAI

1. Go to [platform.openai.com](https://platform.openai.com)
2. Create an account or log in
3. Go to API Keys section
4. Create new secret key
5. Copy the key (you won't see it again!)
6. Add billing information and set usage limits

## Step 3: Backend Pipeline Setup

### 3.1 Install Dependencies

```bash
cd pipeline
npm install
```

### 3.2 Configure Environment

```bash
# Copy the example env file
cp .env.example .env

# Edit .env with your favorite editor
nano .env
```

Fill in your credentials:

```env
# Supabase Configuration
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key

# News API Keys
NEWSAPI_KEY=your-newsapi-key
GUARDIAN_API_KEY=your-guardian-api-key

# RSS Feeds (optional, these work by default)
RSS_FEEDS=https://rss.bbc.co.uk/rss/newsonline_world_edition/front_page/rss.xml,https://feeds.reuters.com/reuters/topNews

# OpenAI Configuration
OPENAI_API_KEY=sk-your-openai-key
OPENAI_MODEL=gpt-4o-mini

# Environment
NODE_ENV=production
LOG_LEVEL=info

# Processing Configuration
MAX_ARTICLES_PER_RUN=17
BATCH_SIZE=10
```

### 3.3 Test the Pipeline

Run a single test to verify everything works:

```bash
# Fetch news (should get ~17 articles)
node src/index.js --fetch

# Analyze articles
node src/index.js --analyze

# Detect trends
node src/index.js --trends

# Check for alerts
node src/index.js --alerts
```

### 3.4 Production Deployment

For production, use PM2 to keep the pipeline running:

```bash
# Install PM2 globally
npm install -g pm2

# Start the pipeline
pm2 start src/index.js --name news-pipeline

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

PM2 Commands:

```bash
pm2 status              # Check status
pm2 logs news-pipeline  # View logs
pm2 restart news-pipeline
pm2 stop news-pipeline
pm2 delete news-pipeline
```

## Step 4: Frontend Setup

### 4.1 Install Dependencies

```bash
cd frontend
npm install
```

### 4.2 Configure Environment

```bash
# Copy the example env file
cp .env.local.example .env.local

# Edit .env.local
nano .env.local
```

Add your Supabase public credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

### 4.3 Run Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to see your dashboard!

### 4.4 Production Deployment (Vercel)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and sign up/login
3. Click "New Project"
4. Import your GitHub repository
5. Configure:
   - Framework: Next.js (auto-detected)
   - Root Directory: `frontend`
   - Environment Variables: Add your `NEXT_PUBLIC_*` vars
6. Click "Deploy"
7. Your app will be live in ~2 minutes!

## Step 5: Verification & Testing

### 5.1 Verify Pipeline is Working

```bash
# Check Supabase tables
# Go to Supabase → Table Editor → articles
# You should see articles being added every 2 hours
```

### 5.2 Verify Analysis is Working

```bash
# Check article_analysis table
# Should see sentiment, themes, entities
```

### 5.3 Test Frontend

1. Dashboard should show stats
2. Articles page should list analyzed articles
3. Trends page should show trending topics
4. Alerts page should show any breaking news
5. Entities page should show mentioned people/orgs

## Troubleshooting

### Pipeline Issues

**No articles being fetched:**
- Check API keys are correct
- Verify free tier limits haven't been exceeded
- Check logs: `pm2 logs news-pipeline`

**OpenAI analysis failing:**
- Verify OpenAI API key is correct
- Check billing is setup and has credits
- Reduce BATCH_SIZE if rate limiting

**Database errors:**
- Verify Supabase service key has write permissions
- Check schema was created correctly
- Look for SQL errors in Supabase logs

### Frontend Issues

**Can't connect to Supabase:**
- Verify environment variables are set
- Use ANON key (not service role) in frontend
- Check Supabase project is active

**No data showing:**
- Wait for pipeline to run (check cron schedules)
- Manually trigger: `node src/index.js --once`
- Check Supabase tables have data

## Cron Schedule

The pipeline runs these jobs automatically:

- **News Fetch**: Every 2 hours
- **Analysis**: Every 3 hours (offset)
- **Trend Detection**: Every 6 hours
- **Alert Checks**: Every 15 minutes
- **Daily Summary**: Midnight (00:00)
- **Cleanup**: 1 AM daily

## Cost Monitoring

### OpenAI Costs

Monitor at: [platform.openai.com/usage](https://platform.openai.com/usage)

Expected costs with 200 articles/day:
- GPT-4o-mini: ~$6/month
- GPT-4-turbo: ~$60/month

Set usage limits in OpenAI dashboard!

### Supabase Costs

Free tier includes:
- 500 MB database
- 1 GB file storage
- 2 GB bandwidth

Your usage with 200 articles/day for 30 days:
- ~6,000 articles × 5KB = ~30MB (well within limits)

## Next Steps

1. **Customize Sources**: Edit RSS_FEEDS in .env
2. **Adjust Schedule**: Modify cron schedules in `src/index.js`
3. **Add Features**: See technical plan for enhancement ideas
4. **Monitor**: Check logs regularly, set up alerts

## Support

- GitHub Issues: Report bugs and request features
- Supabase Docs: [supabase.com/docs](https://supabase.com/docs)
- OpenAI Docs: [platform.openai.com/docs](https://platform.openai.com/docs)

## Security Notes

- **Never commit** `.env` files
- Keep `SUPABASE_SERVICE_KEY` secret (server-side only)
- Keep `OPENAI_API_KEY` secret
- Use `ANON_KEY` in frontend (it's safe, protected by RLS)
- Set OpenAI usage limits to prevent unexpected costs

Enjoy your news intelligence platform! 🎉
