'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Newspaper, TrendingUp, AlertTriangle, Smile, Frown } from 'lucide-react';
import { formatDate, getSentimentColor, getCategoryColor } from '@/lib/utils';
import { ArticleWithAnalysis, Trend, Alert } from '@/types';
import Link from 'next/link';

const NEWSLETTER_CATEGORIES = (process.env.NEXT_PUBLIC_NEWSLETTER_CATEGORIES || 'Global Affairs,Business & Markets,Science & Innovation,Society & Culture,Environment & Climate')
  .split(',')
  .map((category: string) => category.trim())
  .filter(Boolean);

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

type CategoryRow = {
  id: string;
  category: string | null;
};

export default function Dashboard() {
  const { todayISO, startOfDayISO } = useMemo(() => {
    const now = new Date();
    const isoDate = now.toISOString().split('T')[0];
    const start = new Date(isoDate + 'T00:00:00Z').toISOString();
    return {
      todayISO: isoDate,
      startOfDayISO: start,
    };
  }, []);

  // Fetch today's stats
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats', todayISO],
    queryFn: async () => {
      const [articlesRes, sentimentRes, alertsRes] = await Promise.all([
        supabase
          .from('articles')
          .select('id', { count: 'exact' })
          .gte('published_at', startOfDayISO),
        supabase
          .from('article_analysis')
          .select('sentiment')
          .gte('analyzed_at', startOfDayISO),
        supabase
          .from('alerts')
          .select('id', { count: 'exact' })
          .eq('is_read', false),
      ]);

      const sentiments = { positive: 0, neutral: 0, negative: 0 };
      sentimentRes.data?.forEach((item: { sentiment: string }) => {
        if (item.sentiment in sentiments) {
          sentiments[item.sentiment as keyof typeof sentiments]++;
        }
      });

      return {
        totalArticles: articlesRes.count || 0,
        sentiments,
        unreadAlerts: alertsRes.count || 0,
      };
    },
  });

  // Fetch recent articles
  const { data: articles } = useQuery<ArticleWithAnalysis[]>({
    queryKey: ['recent-articles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select(`
          *,
          article_analysis (
            sentiment,
            sentiment_score,
            summary
          )
        `)
        .not('analyzed_at', 'is', null)
        .order('published_at', { ascending: false })
        .limit(6);

      if (error) throw error;
      return data || [];
    },
  });

  const { data: categoryData } = useQuery<CategoryRow[]>({
    queryKey: ['category-breakdown', todayISO],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select('id, category')
        .gte('published_at', startOfDayISO);

      if (error) throw error;
      return (data as CategoryRow[]) || [];
    },
  });

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    NEWSLETTER_CATEGORIES.forEach((category: string) => {
      counts[category] = 0;
    });

    counts.__uncategorized = 0;

    categoryData?.forEach((article: CategoryRow) => {
      const category = article.category;
      if (!category) {
        counts.__uncategorized += 1;
        return;
      }

      if (counts[category] !== undefined) {
        counts[category] += 1;
      } else {
        counts[category] = 1;
      }
    });

    return counts;
  }, [categoryData]);

  const totalCategorized = useMemo(() => {
    if (!categoryData) return 0;
    return categoryData.filter((article: CategoryRow) => Boolean(article.category)).length;
  }, [categoryData]);

  const extraCategories = useMemo(
    () =>
      Object.keys(categoryCounts)
        .filter(
          (key) => key !== '__uncategorized' && !NEWSLETTER_CATEGORIES.includes(key)
        )
        .sort(),
    [categoryCounts]
  );

  const uncategorizedCount = categoryCounts.__uncategorized || 0;

  // Fetch top trends
  const { data: trends } = useQuery<Trend[]>({
    queryKey: ['top-trends'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trends')
        .select('*')
        .eq('date', todayISO)
        .order('trending_score', { ascending: false })
        .limit(5);

      if (error) throw error;
      return (data || []).map((trend: Trend | (Trend & Record<string, unknown>)) => ({
        ...trend,
        trending_score: toNumber((trend as any).trending_score),
        sentiment_avg: toNumber((trend as any).sentiment_avg)
      }));
    },
  });

  // Fetch recent alerts with related articles
  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ['recent-alerts'],
    queryFn: async () => {
      // First, fetch all alerts
      const { data: alertsData, error } = await supabase
        .from('alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) {
        console.error('Error fetching alerts:', error);
        throw error;
      }

      if (!alertsData || alertsData.length === 0) {
        return [];
      }

      // Then fetch related articles for each alert
      const alertsWithArticles = await Promise.all(
        alertsData.map(async (alert) => {
          if (alert.related_articles && alert.related_articles.length > 0) {
            try {
              const { data: articles } = await supabase
                .from('articles')
                .select('id, title, url, source, published_at')
                .in('id', alert.related_articles)
                .limit(3);

              return {
                ...alert,
                related_articles_data: articles || []
              };
            } catch (err) {
              console.error('Error fetching related articles:', err);
              return {
                ...alert,
                related_articles_data: []
              };
            }
          }
          return {
            ...alert,
            related_articles_data: []
          };
        })
      );

      return alertsWithArticles;
    },
  });

  const totalSentiments = (stats?.sentiments.positive || 0) +
                         (stats?.sentiments.neutral || 0) +
                         (stats?.sentiments.negative || 0);

  return (
    <div className="space-y-8">
      {/* Hero Section with Beautiful Gradient */}
      <div className="relative overflow-hidden rounded-3xl">
        {/* Animated Background Gradient */}
        <div className="absolute inset-0 bg-gradient-full opacity-90"></div>
        <div className="absolute inset-0 bg-gradient-radial"></div>
        
        {/* Content */}
        <div className="relative z-10 px-8 py-16 md:px-12 md:py-20">
          <div className="max-w-4xl">
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-6 animate-fade-in">
              <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
              <span className="text-sm font-semibold text-white">Live Intelligence</span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-6 tracking-tight leading-tight animate-slide-up">
              News Intelligence
              <br />
              <span className="bg-gradient-to-r from-blue-200 via-cyan-200 to-white bg-clip-text text-transparent">Dashboard</span>
            </h1>
            
            <p className="text-xl text-blue-100 font-medium max-w-2xl leading-relaxed animate-fade-in">
              Real-time insights and analysis from global news sources, powered by AI
            </p>
          </div>
        </div>
        
        {/* Decorative Elements */}
        <div className="absolute top-10 right-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl animate-pulse-slow"></div>
        <div className="absolute bottom-10 right-40 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }}></div>
      </div>

      {/* Stats Grid - Beautiful Modern Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-fade-in">
        <div className="lg:col-span-1">
          <StatCard
            title="Articles Today"
            value={stats?.totalArticles || 0}
            icon={Newspaper}
            color="blue"
          />
        </div>
        <div className="lg:col-span-1">
          <StatCard
            title="Positive Sentiment"
            value={`${totalSentiments > 0 ? Math.round((stats?.sentiments.positive || 0) / totalSentiments * 100) : 0}%`}
            icon={Smile}
            color="green"
          />
        </div>
        <div className="lg:col-span-1">
          <StatCard
            title="Negative Sentiment"
            value={`${totalSentiments > 0 ? Math.round((stats?.sentiments.negative || 0) / totalSentiments * 100) : 0}%`}
            icon={Frown}
            color="red"
          />
        </div>
        <div className="lg:col-span-1">
          <StatCard
            title="Active Alerts"
            value={stats?.unreadAlerts || 0}
            icon={AlertTriangle}
            color="yellow"
          />
        </div>
      </div>

      {/* Category Distribution with Enhanced Design */}
      <Card className="overflow-hidden border border-primary/20 shadow-glow animate-slide-up">
        <CardHeader className="relative overflow-hidden">
          {/* Gradient Background */}
          <div className="absolute inset-0 bg-gradient-primary opacity-10"></div>
          <div className="relative z-10">
            <CardTitle className="flex items-center space-x-3">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary via-accent to-purple-500 flex items-center justify-center shadow-lg shadow-primary/50 animate-float">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </div>
              <div>
                <span className="text-2xl">Newsletter Categories</span>
                <p className="text-sm text-muted-foreground font-normal mt-1">Content distribution across topics</p>
              </div>
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {NEWSLETTER_CATEGORIES.map((category: string) => {
              const count = categoryCounts[category] || 0;
              const percentage = totalCategorized > 0 ? Math.round((count / totalCategorized) * 100) : 0;

              return (
                <Link
                  key={category}
                  href={`/categories/${encodeURIComponent(category)}`}
                  className="group relative overflow-hidden border-2 border-border rounded-2xl p-6 flex flex-col space-y-4 hover:shadow-2xl hover:shadow-primary/20 hover:border-primary/50 hover:-translate-y-2 smooth-transition bg-card/80 cursor-pointer enhanced-glass"
                >
                  {/* Shimmer effect on hover */}
                  <div className="absolute inset-0 shimmer opacity-0 group-hover:opacity-100"></div>
                  
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-bold text-foreground text-base leading-tight">{category}</span>
                      <Badge className={`${getCategoryColor(category)} font-bold text-sm px-3 py-1.5 shadow-md`}>{percentage}%</Badge>
                    </div>
                    <div className="flex items-baseline space-x-2 mb-4">
                      <p className="text-3xl font-display font-bold text-foreground group-hover:text-primary smooth-transition">{count}</p>
                      <p className="text-sm text-muted-foreground">articles</p>
                    </div>
                    <div className="w-full bg-muted/50 rounded-full h-3 overflow-hidden shadow-inner">
                      <div
                        className={`h-full ${getCategoryColor(category)} transition-all duration-700 ease-out rounded-full shadow-glow`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          {extraCategories.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-foreground mb-2">Additional categories detected</p>
              <div className="flex flex-wrap gap-2">
                {extraCategories.map((category: string) => (
                  <span key={category}>
                    <Badge className={getCategoryColor(category)}>
                      {category} ({categoryCounts[category] || 0})
                    </Badge>
                  </span>
                ))}
              </div>
            </div>
          )}
          {uncategorizedCount > 0 && (
            <p className="text-sm text-muted-foreground mt-4">
              {uncategorizedCount} article(s) without a newsletter category
            </p>
          )}
        </CardContent>
      </Card>

      {/* Trends and Alerts - Side by Side Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Trends with Beautiful Emerald Theme */}
        <Card className="border border-emerald-500/30 shadow-glow-accent animate-slide-up">
          <CardHeader className="relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-green-500/10"></div>
            <div className="relative z-10">
              <CardTitle className="flex items-center space-x-3">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 via-green-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/50 animate-float">
                  <TrendingUp className="h-7 w-7 text-white" />
                </div>
                <div>
                  <span className="text-2xl">Top Trends</span>
                  <p className="text-sm text-muted-foreground font-normal mt-1">Trending topics today</p>
                </div>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {trends?.map((trend: Trend, index: number) => (
                <div key={trend.id} className="flex items-center justify-between p-4 rounded-lg hover:bg-muted/50 transition-colors border border-border">
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 text-white font-bold text-sm shadow-md shadow-emerald-500/30">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">{trend.topic}</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        <span className="font-medium">{trend.article_count}</span> articles · Score: <span className="font-medium">{trend.trending_score.toFixed(1)}</span>
                      </p>
                    </div>
                  </div>
                  <Badge variant={trend.sentiment_avg > 0 ? 'success' : trend.sentiment_avg < 0 ? 'danger' : 'default'}>
                    {trend.sentiment_avg > 0 ? 'Positive' : trend.sentiment_avg < 0 ? 'Negative' : 'Neutral'}
                  </Badge>
                </div>
              ))}
              {(!trends || trends.length === 0) && (
                <p className="text-muted-foreground text-center py-8">No trends available yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Alerts with Beautiful Amber Theme */}
        <Card className="border border-amber-500/30 shadow-glow-accent animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <CardHeader className="relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-orange-500/10"></div>
            <div className="relative z-10">
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 flex items-center justify-center shadow-lg shadow-amber-500/50 animate-float" style={{ animationDelay: '0.5s' }}>
                    <AlertTriangle className="h-7 w-7 text-white" />
                  </div>
                  <div>
                    <span className="text-2xl">Recent Alerts</span>
                    <p className="text-sm text-muted-foreground font-normal mt-1">Latest important updates</p>
                  </div>
                </div>
                <Link href="/alerts" className="text-sm font-bold text-primary hover:text-accent smooth-transition px-3 py-1.5 rounded-lg hover:bg-primary/10">
                  View all →
                </Link>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {alerts?.map((alert: Alert) => {
                const metadata = alert.metadata as any;
                const avgSentiment = metadata?.avg_sentiment || metadata?.recent_sentiment || 0;
                const direction = metadata?.direction;
                const shift = metadata?.shift;

                // Interpret the alert
                let interpretation = '';
                let sentimentBadge = null;

                if (alert.alert_type === 'breaking_news') {
                  const sourceCount = metadata?.source_count || 0;
                  const articleCount = metadata?.article_count || 0;
                  interpretation = `${sourceCount} sources reporting across ${articleCount} articles. `;

                  if (avgSentiment > 0.3) {
                    interpretation += 'Positive coverage tone suggests favorable developments.';
                    sentimentBadge = { label: 'Positive Coverage', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
                  } else if (avgSentiment < -0.3) {
                    interpretation += 'Negative coverage indicates concerns or adverse developments.';
                    sentimentBadge = { label: 'Negative Coverage', color: 'bg-red-500/10 text-red-400 border-red-500/30' };
                  } else {
                    interpretation += 'Neutral coverage, reporting factual developments.';
                    sentimentBadge = { label: 'Neutral Coverage', color: 'bg-muted text-muted-foreground border-border' };
                  }
                } else if (alert.alert_type === 'sentiment_shift') {
                  const entityName = metadata?.entity_name || 'Entity';
                  const recentSentiment = metadata?.recent_sentiment || 0;
                  const baselineSentiment = metadata?.baseline_sentiment || 0;

                  // Use the actionable insight from backend if available
                  if (metadata?.actionable_insight) {
                    interpretation = metadata.actionable_insight;
                  } else {
                    // Fallback to basic interpretation
                    interpretation = `Sentiment shifted from ${baselineSentiment.toFixed(2)} to ${recentSentiment.toFixed(2)}.`;
                  }

                  if (direction === 'positive') {
                    sentimentBadge = { label: '↑ Improving', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
                  } else {
                    sentimentBadge = { label: '↓ Declining', color: 'bg-red-500/10 text-red-400 border-red-500/30' };
                  }
                }

                return (
                  <div key={alert.id} className="border-l-4 border-amber-500 bg-amber-500/5 rounded-r-lg p-4 hover:bg-amber-500/10 transition-colors">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <p className="font-semibold text-foreground">{alert.title}</p>
                            <Badge variant={alert.severity === 'critical' ? 'danger' : alert.severity === 'high' ? 'warning' : 'default'}>
                              {alert.severity}
                            </Badge>
                            {sentimentBadge && (
                              <span className={`text-xs px-2 py-1 rounded-full border ${sentimentBadge.color} font-semibold`}>
                                {sentimentBadge.label}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{alert.description}</p>
                        </div>
                      </div>

                      {/* Interpretation */}
                      {interpretation && (
                        <div className="bg-primary/5 border border-primary/20 rounded-md p-2.5">
                          <p className="text-xs font-semibold text-primary mb-1">WHY THIS MATTERS:</p>
                          <p className="text-xs text-foreground leading-relaxed">{interpretation}</p>
                        </div>
                      )}

                      {/* WHY IT'S HAPPENING - Show reasons */}
                      {metadata?.reasons && metadata.reasons.length > 0 && (
                        <div className="bg-amber-500/5 border border-amber-500/20 rounded-md p-2.5">
                          <p className="text-xs font-semibold text-amber-400 mb-2">🔍 WHY THIS IS HAPPENING:</p>
                          <ul className="space-y-1">
                            {metadata.reasons.map((reason: string, idx: number) => (
                              <li key={idx} className="text-xs text-foreground leading-relaxed flex items-start">
                                <span className="mr-1.5">•</span>
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Related Themes */}
                      {metadata?.themes && metadata.themes.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-foreground mb-1.5">Related Topics:</p>
                          <div className="flex flex-wrap gap-1">
                            {metadata.themes.map((theme: string, idx: number) => (
                              <span key={idx} className="text-xs px-2 py-0.5 bg-purple-500/10 text-purple-400 rounded-full border border-purple-500/30">
                                {theme}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Related Articles - Show the actual news */}
                      {metadata?.top_articles && metadata.top_articles.length > 0 && (
                        <div className="bg-muted/30 border border-border rounded-md p-2.5">
                          <p className="text-xs font-semibold text-foreground mb-2">📰 KEY ARTICLES:</p>
                          <div className="space-y-2">
                            {metadata.top_articles.map((article: any, idx: number) => (
                              <a
                                key={idx}
                                href={article.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block hover:bg-card p-1.5 rounded transition-colors"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1">
                                    <p className="text-xs font-medium text-foreground hover:text-primary leading-tight">
                                      {article.title}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      {article.source} · {article.sentiment}
                                    </p>
                                  </div>
                                  <span className={`text-xs px-1.5 py-0.5 rounded whitespace-nowrap ${
                                    article.sentiment === 'positive' ? 'bg-emerald-500/10 text-emerald-400' :
                                    article.sentiment === 'negative' ? 'bg-red-500/10 text-red-400' :
                                    'bg-muted text-muted-foreground'
                                  }`}>
                                    {article.sentiment_score > 0 ? '+' : ''}{article.sentiment_score.toFixed(2)}
                                  </span>
                                </div>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Recommendation */}
                      {metadata?.recommendation && (
                        <div className={`border-l-4 rounded-r-md p-2.5 ${
                          direction === 'positive'
                            ? 'bg-emerald-500/5 border-emerald-500'
                            : 'bg-red-500/5 border-red-500'
                        }`}>
                          <p className="text-xs font-semibold text-foreground mb-1">💡 RECOMMENDED ACTION:</p>
                          <p className="text-xs text-muted-foreground leading-relaxed">{metadata.recommendation}</p>
                        </div>
                      )}

                      {/* Metrics */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {alert.alert_type === 'breaking_news' && metadata && (
                            <>
                              <span className="bg-card px-2 py-0.5 rounded border border-border font-medium text-foreground">
                                📰 {metadata.article_count}
                              </span>
                              <span className="bg-card px-2 py-0.5 rounded border border-border font-medium text-foreground">
                                📡 {metadata.source_count}
                              </span>
                              <span className={`px-2 py-0.5 rounded border font-medium ${
                                avgSentiment > 0.3 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                                avgSentiment < -0.3 ? 'bg-red-500/10 text-red-400 border-red-500/30' :
                                'bg-muted text-muted-foreground border-border'
                              }`}>
                                {avgSentiment > 0 ? '+' : ''}{avgSentiment.toFixed(2)}
                              </span>
                            </>
                          )}
                          {alert.alert_type === 'sentiment_shift' && metadata && (
                            <>
                              <span className="bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded border border-purple-500/30 font-medium">
                                {((shift || 0) * 100).toFixed(0)}%
                              </span>
                              <span className="bg-primary/10 text-primary px-2 py-0.5 rounded border border-primary/30 font-medium">
                                {(metadata.baseline_sentiment || 0).toFixed(2)} → {(metadata.recent_sentiment || 0).toFixed(2)}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-medium">{formatDate(alert.created_at)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
              {(!alerts || alerts.length === 0) && (
                <p className="text-muted-foreground text-center py-8">No alerts yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Articles with Beautiful Purple Theme */}
      <Card className="border border-purple-500/30 shadow-glow animate-slide-up">
        <CardHeader className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-indigo-500/10 to-pink-500/10"></div>
          <div className="relative z-10">
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/50 animate-float" style={{ animationDelay: '1s' }}>
                  <Newspaper className="h-7 w-7 text-white" />
                </div>
                <div>
                  <span className="text-2xl">Recent Articles</span>
                  <p className="text-sm text-muted-foreground font-normal mt-1">Latest news coverage</p>
                </div>
              </div>
              <Link href="/articles" className="text-sm font-bold text-primary hover:text-accent smooth-transition px-3 py-1.5 rounded-lg hover:bg-primary/10">
                View all →
              </Link>
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {articles?.map((article: ArticleWithAnalysis) => {
              const analysis = article.article_analysis?.[0];
              return (
                <a
                  key={article.id}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative overflow-hidden block border-2 border-border rounded-2xl p-6 hover:shadow-2xl hover:shadow-purple-500/20 hover:border-purple-500/50 hover:-translate-y-2 smooth-transition-slow bg-card/90 enhanced-glass"
                >
                  {/* Hover gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/0 to-pink-500/0 group-hover:from-purple-500/5 group-hover:to-pink-500/5 smooth-transition"></div>
                  
                  <div className="relative z-10">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-xs font-semibold shadow-sm">
                          {article.source}
                        </Badge>
                        {article.category && (
                          <Badge className={`${getCategoryColor(article.category)} text-xs shadow-sm`}>
                            {article.category}
                          </Badge>
                        )}
                      </div>
                      {analysis && (
                        <Badge className={`${getSentimentColor(analysis.sentiment)} font-semibold shadow-sm`}>
                          {analysis.sentiment}
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-bold text-foreground text-lg line-clamp-2 mb-3 group-hover:text-gradient smooth-transition leading-tight">
                      {article.title}
                    </h3>
                    {analysis?.summary && (
                      <p className="text-sm text-muted-foreground line-clamp-3 mb-3 leading-relaxed">
                        {analysis.summary}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-3 border-t border-border/50">
                      <p className="text-xs text-muted-foreground font-medium">{formatDate(article.published_at)}</p>
                      <span className="text-xs text-primary group-hover:text-accent smooth-transition font-bold">
                        Read more →
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
          {(!articles || articles.length === 0) && (
            <p className="text-muted-foreground text-center py-8">No articles available yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
