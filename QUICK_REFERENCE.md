# Quick Reference Guide - What You'll See

## ✅ Category Summaries (Your Main Request)

### When you click on ANY of the 5 category cards:

**Example: Clicking "Global Affairs" card**

You'll see a page with:

1. **Intelligence Summary Card** (AI-Generated)
   - 📄 **Executive Summary**: 2-3 paragraphs explaining what's happening in Global Affairs
   - 🔢 **Key Developments**: 4-6 numbered bullet points of the most important stories
   - 💼 **Market Implications**: What this means for business/policy
   - 🎯 **Sentiment Analysis**: Overall tone of coverage
   - 📊 **Emerging Themes**: Patterns detected across articles
   - 🔮 **Outlook**: What to watch next

2. **Category Stats**
   - Positive/Neutral/Negative sentiment percentages
   - Total articles analyzed

3. **Top Themes**
   - Tag cloud of most common themes

4. **All Articles**
   - Full list of articles in this category
   - Each with summary, key points, entities

### All 5 Categories Work the Same:
- Global Affairs
- Business & Markets
- Science & Innovation
- Society & Culture
- Environment & Climate

---

## ✅ Enhanced Alerts (Your Second Request)

### Critical Alerts Now Show:

#### For Breaking News Alerts:
```
🔴 Breaking: [Topic Name]
[Severity Badge] [Alert Type] [Sentiment Badge: "Positive Coverage" / "Negative Coverage" / "Neutral Coverage"]

Description: X sources reporting on this topic in the last hour

┌─────────────────────────────────────────┐
│ WHAT THIS MEANS:                        │
│ 3 sources are reporting this story     │
│ across 5 articles. Coverage tone is    │
│ negative, indicating concerns or        │
│ adverse developments.                   │
└─────────────────────────────────────────┘

📰 5 articles  📡 3 sources  😊 Sentiment: -0.45  🔗 BBC, CNN, Reuters
```

#### For Sentiment Shift Alerts:
```
📊 Sentiment Shift: Apple
[Severity Badge] [Alert Type] [↓ Declining Sentiment]

Description: Apple sentiment shifted negative by 35% in last 24h

┌─────────────────────────────────────────┐
│ WHAT THIS MEANS:                        │
│ Apple's sentiment declined from 0.62    │
│ to 0.25. This indicates deteriorating   │
│ perception or negative developments     │
│ requiring attention.                    │
└─────────────────────────────────────────┘

📊 Shift: 35%  📈 Baseline: 0.62  📉 Recent: 0.25  💬 8 recent mentions
```

### What You Get:
1. **Sentiment Badge** - Instantly see if coverage is positive/negative/neutral
2. **"What This Means" Box** - Plain English explanation
3. **Detailed Metrics** - Numbers you need to understand the alert
4. **Color Coding** - Green = positive, Red = negative, Gray = neutral

---

## Where to Find Everything

### Dashboard (`/`)
- **Intelligence Brief** at the top (shows top 3 trends, critical alerts, key stories)
- **Newsletter Categories** cards (click any to see details)
- **Stats, Trends, Recent Articles** sections

### Category Pages (`/categories/[category-name]`)
- Click any category card → See AI summary + all articles
- Examples:
  - `/categories/Global%20Affairs`
  - `/categories/Business%20%26%20Markets`

### Alerts Page (`/alerts`)
- See all alerts with enhanced sentiment display
- Breaking news and sentiment shifts
- Mark as read/unread

### Articles Page (`/articles`)
- Filter by category, sentiment, source
- See all analyzed articles

### Trends Page (`/trends`)
- Top trending topics
- Charts and visualizations

---

## How It Works Behind the Scenes

1. **Every 2 hours**: Fetch news from multiple sources
2. **Every 3 hours**: Analyze articles with AI (sentiment, themes, entities)
3. **Every 6 hours**:
   - Detect trending topics
   - Generate category summaries (your AI summaries!)
4. **Every 15 minutes**: Check for breaking news and sentiment shifts

---

## What Makes This Special

### Category Summaries:
- ✅ AI understands the market context
- ✅ Provides actionable insights
- ✅ Shows what's important and why
- ✅ Forward-looking outlook

### Enhanced Alerts:
- ✅ Shows sentiment values clearly
- ✅ Explains what the alert means
- ✅ Color-coded for quick scanning
- ✅ Includes all relevant metrics
- ✅ Tells you what to understand/do

---

## Quick Commands

### Generate Category Summaries:
```bash
cd pipeline
npm run start -- --summaries
```

### Run Full Pipeline:
```bash
npm run start -- --once
```

### View Specific Category:
1. Go to dashboard
2. Click any of the 5 category cards
3. See AI summary + all articles

---

## Example: What Happens When You Click "Business & Markets"

1. **Page loads** showing Business & Markets header
2. **Intelligence Summary card** appears with:
   - Executive summary of market conditions
   - Key developments (e.g., "Fed announces rate decision", "Tech stocks rally")
   - Market implications (e.g., "This suggests continued monetary tightening")
   - Sentiment analysis (e.g., "Mixed sentiment with concerns over inflation")
   - Emerging themes (e.g., "AI investments", "inflation concerns", "tech layoffs")
   - Outlook (e.g., "Watch for earnings reports from major tech companies")
3. **Stats cards** showing sentiment breakdown
4. **All articles** in Business & Markets category below

---

## Tips for Best Experience

1. **First Time Setup**:
   - Run the SQL schema to create `category_summaries` table
   - Run `npm run start -- --once` to populate data
   - Wait for summaries to generate (uses OpenAI)

2. **Using Summaries**:
   - Click category cards to drill down
   - Read "What This Means" on alerts to understand quickly
   - Check sentiment badges for tone

3. **Understanding Alerts**:
   - Red badges = negative/declining
   - Green badges = positive/improving
   - Look at the metrics for magnitude

---

**You're all set! Click any category to see your AI-generated summaries!** 🎉
