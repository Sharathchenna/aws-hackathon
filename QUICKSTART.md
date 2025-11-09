# News Intelligence Agent - Quickstart

Get up and running in 15 minutes!

## What You're Building

A fully automated news intelligence platform that:
- Fetches news from multiple sources every 2 hours
- Analyzes sentiment and extracts entities with AI
- Detects trending topics and breaking news
- Displays insights in a beautiful dashboard

## 5-Step Quickstart

### 1️⃣ Get API Keys (10 minutes)

You'll need 4 API keys (all have free tiers!):

**Supabase** (Database):
1. Go to [supabase.com](https://supabase.com) → Sign up
2. Create new project → Note URL and keys

**NewsAPI** (News source):
1. Go to [newsapi.org](https://newsapi.org) → Get API Key
2. Free tier: 100 requests/day ✅

**The Guardian** (News source):
1. Go to [open-platform.theguardian.com](https://open-platform.theguardian.com/access/)
2. Register → Copy API key

**OpenAI** (AI Analysis):
1. Go to [platform.openai.com](https://platform.openai.com)
2. Create account → Add billing → Get API key
3. Cost: ~$6/month with GPT-4o-mini

### 2️⃣ Setup Database (2 minutes)

1. In Supabase dashboard → SQL Editor
2. Copy all of `pipeline/schema.sql`
3. Paste and Run
4. ✅ Tables created!

### 3️⃣ Setup Pipeline (2 minutes)

```bash
cd pipeline
npm install
cp .env.example .env
nano .env  # Add your API keys
```

Your `.env` should look like:
```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJh...
NEWSAPI_KEY=abc123...
GUARDIAN_API_KEY=xyz789...
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

Test it:
```bash
node src/index.js --once
```

You should see:
- ✓ Articles fetched
- ✓ Articles analyzed
- ✓ Trends detected

### 4️⃣ Setup Frontend (1 minute)

```bash
cd frontend
npm install
cp .env.local.example .env.local
nano .env.local  # Add Supabase URL and ANON key
```

Your `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJh... (use ANON key, not SERVICE key)
```

Start dev server:
```bash
npm run dev
```

Visit: [http://localhost:3000](http://localhost:3000)

### 5️⃣ Deploy (Optional)

**Pipeline** (keep running 24/7):
```bash
cd pipeline
pm2 start src/index.js --name news-pipeline
pm2 save
```

**Frontend** (to Vercel):
1. Push to GitHub
2. Import in [vercel.com](https://vercel.com)
3. Root directory: `frontend`
4. Add environment variables
5. Deploy! 🚀

## What Happens Next?

Once running, your system will:

**Every 2 hours**: Fetch ~17 new articles
**Every 3 hours**: Analyze with OpenAI (sentiment, entities, themes)
**Every 6 hours**: Detect trending topics
**Every 15 minutes**: Check for breaking news alerts
**Daily at midnight**: Generate daily summary
**Daily at 1 AM**: Clean up articles older than 30 days

## Dashboard Pages

- **Dashboard** (`/`) - Overview with stats and charts
- **Articles** (`/articles`) - Browse and filter articles
- **Trends** (`/trends`) - See what's trending with charts
- **Entities** (`/entities`) - People, organizations, locations mentioned
- **Alerts** (`/alerts`) - Breaking news and sentiment shifts

## Cost Breakdown

- Supabase: **$0** (free tier)
- NewsAPI: **$0** (free tier)
- Guardian API: **$0** (free)
- OpenAI: **~$6/month** (with gpt-4o-mini, 200 articles/day)
- Vercel: **$0** (free tier)

**Total: ~$6/month**

## Troubleshooting

**No articles showing up?**
```bash
# Manually trigger a fetch
cd pipeline
node src/index.js --fetch

# Check Supabase → Table Editor → articles
```

**Analysis not working?**
```bash
# Test OpenAI connection
node src/index.js --analyze

# Check OpenAI usage dashboard
```

**Frontend not loading data?**
- Verify environment variables
- Check browser console for errors
- Ensure Supabase tables have data

## Next Steps

1. ✅ Verify articles are being fetched (check Supabase)
2. ✅ Verify analysis is working (check `article_analysis` table)
3. ✅ Explore the dashboard
4. 🎨 Customize the frontend styling
5. 📊 Add more RSS feeds in `.env`
6. 🚀 Deploy to production

## Learn More

- [SETUP_GUIDE.md](./SETUP_GUIDE.md) - Detailed setup instructions
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Production deployment guide
- [NEWS_INTELLIGENCE_AGENT_PLAN.md](./NEWS_INTELLIGENCE_AGENT_PLAN.md) - Full technical architecture

## Need Help?

- Check Supabase logs
- Check PM2 logs: `pm2 logs news-pipeline`
- Verify API keys are correct
- Check API usage limits

Enjoy your News Intelligence Agent! 📰🤖
