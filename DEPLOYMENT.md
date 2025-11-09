# Deployment Guide

This guide covers deploying the News Intelligence platform to production.

## Architecture Overview

- **Pipeline**: Oracle Bare Metal Server (or any VPS)
- **Database & API**: Supabase (managed PostgreSQL)
- **Frontend**: Vercel (or any Next.js hosting)

## Pipeline Deployment (Oracle Server)

### Server Requirements

- Ubuntu 20.04+ or similar Linux distribution
- Node.js 20 LTS
- 1GB RAM minimum (2GB recommended)
- 10GB storage

### Initial Server Setup

```bash
# SSH into your server
ssh user@your-server-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should be v20.x.x
npm --version

# Install PM2 globally
sudo npm install -g pm2
```

### Deploy Pipeline Code

```bash
# Clone or upload your code
git clone https://github.com/yourusername/news-intelligence.git
cd news-intelligence/pipeline

# Or use SCP to upload
# scp -r pipeline/ user@server:/home/user/news-intelligence/

# Install dependencies
npm install --production

# Create .env file
nano .env
# Paste your environment variables
```

### Configure Environment Variables

Create `/home/user/news-intelligence/pipeline/.env`:

```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
NEWSAPI_KEY=your-newsapi-key
GUARDIAN_API_KEY=your-guardian-key
OPENAI_API_KEY=sk-xxxxx
OPENAI_MODEL=gpt-4o-mini
RSS_FEEDS=https://rss.bbc.co.uk/rss/newsonline_world_edition/front_page/rss.xml
NODE_ENV=production
LOG_LEVEL=info
MAX_ARTICLES_PER_RUN=17
BATCH_SIZE=10
NEWSLETTER_CATEGORIES="Global Affairs,Business & Markets,Science & Innovation,Society & Culture,Environment & Climate"
```

### Start with PM2

```bash
# Start the pipeline
pm2 start src/index.js --name news-pipeline

# Save PM2 process list
pm2 save

# Setup PM2 to start on server boot
pm2 startup
# Run the command it outputs (usually with sudo)

# Monitor logs
pm2 logs news-pipeline

# Check status
pm2 status
```

### PM2 Management Commands

```bash
# Restart
pm2 restart news-pipeline

# Stop
pm2 stop news-pipeline

# View logs
pm2 logs news-pipeline --lines 100

# Monitor
pm2 monit

# Delete
pm2 delete news-pipeline
```

### Log Rotation

Install PM2 log rotation module:

```bash
pm2 install pm2-logrotate

# Configure (optional)
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### Firewall Configuration

```bash
# If you need a health check endpoint
sudo ufw allow 3000/tcp

# Enable firewall (if not already)
sudo ufw enable

# Check status
sudo ufw status
```

### Health Monitoring

Add a simple health check endpoint (optional):

```javascript
// Add to src/index.js
import express from 'express';

const app = express();
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});
app.listen(3000);
```

## Frontend Deployment (Vercel)

### Prerequisites

- GitHub account
- Vercel account (free tier works)
- Code pushed to GitHub repository

### Deploy to Vercel

#### Method 1: Vercel Dashboard

1. Go to [vercel.com](https://vercel.com)
2. Click "New Project"
3. Import your GitHub repository
4. Configure:
   - **Framework Preset**: Next.js (auto-detected)
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build` (default)
   - **Output Directory**: `.next` (default)

5. Add Environment Variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   NEXT_PUBLIC_NEWSLETTER_CATEGORIES="Global Affairs,Business & Markets,Science & Innovation,Society & Culture,Environment & Climate"
   ```

6. Click "Deploy"
7. Wait 2-3 minutes
8. Your app is live! 🎉

#### Method 2: Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Login
vercel login

# Deploy from frontend directory
cd frontend
vercel

# Follow prompts
# - Set up and deploy? Yes
# - Which scope? Your account
# - Link to existing project? No
# - Project name? news-intelligence
# - Directory? ./
# - Override settings? No

# Production deployment
vercel --prod
```

### Custom Domain (Optional)

1. In Vercel Dashboard → Project Settings → Domains
2. Add your domain: `news.yourdomain.com`
3. Add DNS records as instructed by Vercel
4. Wait for DNS propagation (~24 hours max)

## Alternative Frontend Hosting

### Netlify

```bash
cd frontend
npm run build

# Deploy
npx netlify-cli deploy --prod --dir=.next
```

### Self-Hosted (with Nginx)

```bash
cd frontend
npm run build
npm run start  # Runs on port 3000

# Or with PM2
pm2 start npm --name "news-frontend" -- start
```

Nginx configuration:

```nginx
server {
    listen 80;
    server_name news.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Monitoring & Maintenance

### Pipeline Monitoring

```bash
# Check if pipeline is running
pm2 status

# View recent logs
pm2 logs news-pipeline --lines 50

# Monitor CPU/memory
pm2 monit

# Check error logs
pm2 logs news-pipeline --err
```

### Database Monitoring

1. Go to Supabase Dashboard
2. Check "Database" → "Usage"
3. Monitor:
   - Database size
   - Number of connections
   - Query performance

### Cost Monitoring

**OpenAI**:
- Dashboard: [platform.openai.com/usage](https://platform.openai.com/usage)
- Set monthly limits to prevent overages
- Expected: ~$6/month with GPT-4o-mini

**Supabase**:
- Dashboard: Supabase → Settings → Usage
- Free tier: 500MB database, 2GB bandwidth
- Monitor to avoid hitting limits

**Vercel**:
- Dashboard: Vercel → Usage
- Free tier: 100GB bandwidth, unlimited requests
- Should be sufficient for this project

### Backup Strategy

**Database Backups** (Supabase):
- Automatic daily backups (free tier: 7 days retention)
- Manual backup: Database → Backups → Create backup

**Code Backups**:
- Use Git for version control
- Push to GitHub regularly
- Tag releases: `git tag v1.0.0`

### Update Process

**Pipeline Updates**:

```bash
# SSH into server
ssh user@server

# Navigate to project
cd /home/user/news-intelligence/pipeline

# Pull latest changes (if using git)
git pull

# Install new dependencies
npm install

# Restart pipeline
pm2 restart news-pipeline

# Monitor logs
pm2 logs news-pipeline
```

**Frontend Updates**:

If using Vercel:
- Push to GitHub main branch
- Vercel auto-deploys

If self-hosted:
```bash
cd frontend
git pull
npm install
npm run build
pm2 restart news-frontend
```

## Troubleshooting Production Issues

### Pipeline Not Running

```bash
# Check PM2 status
pm2 status

# Check logs for errors
pm2 logs news-pipeline --err

# Restart
pm2 restart news-pipeline
```

### High Memory Usage

```bash
# Check memory
pm2 monit

# Reduce BATCH_SIZE in .env
# Restart pipeline
```

### API Rate Limits

- NewsAPI: 100 requests/day (free tier)
- Guardian: Very generous free tier
- OpenAI: Based on your billing plan

Monitor and adjust cron schedules if needed.

### Database Connection Issues

- Check Supabase project is active
- Verify `SUPABASE_SERVICE_KEY` is correct
- Check Supabase logs for connection errors

## Security Checklist

- [ ] Environment variables are not committed to Git
- [ ] `.env` files have restricted permissions (600)
- [ ] Using `ANON_KEY` in frontend (not `SERVICE_KEY`)
- [ ] Firewall configured (only necessary ports open)
- [ ] Regular security updates: `sudo apt update && sudo apt upgrade`
- [ ] OpenAI usage limits set
- [ ] Supabase Row Level Security (RLS) enabled
- [ ] HTTPS enabled (Vercel provides this automatically)

## Performance Optimization

### Pipeline

- Adjust `BATCH_SIZE` based on server resources
- Tune cron schedules based on traffic needs
- Use Redis for job queuing (optional, for scale)

### Frontend

- Images optimized with Next.js Image component
- Static pages cached at edge (Vercel)
- API responses cached in React Query

### Database

- Indexes created (already in schema.sql)
- Regular vacuuming (Supabase handles this)
- Archive old data after 30 days (automatic cleanup job)

## Scaling Considerations

**Current capacity**: ~200 articles/day

**To scale to 1000+ articles/day**:

1. Increase `MAX_ARTICLES_PER_RUN`
2. Upgrade server resources (2GB+ RAM)
3. Consider Supabase Pro plan
4. Implement Redis queue for parallel processing
5. Add rate limiting to frontend

## Support & Maintenance

- Monitor logs daily for first week
- Check Supabase usage weekly
- Review OpenAI costs monthly
- Update dependencies quarterly

Questions? Check the [SETUP_GUIDE.md](./SETUP_GUIDE.md) or open a GitHub issue.
