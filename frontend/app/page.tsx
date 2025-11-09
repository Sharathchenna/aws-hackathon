'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { IntelligenceBrief } from '@/components/ui/IntelligenceBrief';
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
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 rounded-2xl p-10 shadow-xl">
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-3">
          News Intelligence Dashboard
        </h1>
        <p className="text-slate-200 text-lg">Real-time insights and analysis from global news sources</p>
      </div>

      {/* Intelligence Brief */}
      {stats && articles && trends && alerts && (
        <IntelligenceBrief
          articles={articles}
          trends={trends}
          alerts={alerts}
          stats={stats}
        />
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Articles Today"
          value={stats?.totalArticles || 0}
          icon={Newspaper}
          color="blue"
        />
        <StatCard
          title="Positive Sentiment"
          value={`${totalSentiments > 0 ? Math.round((stats?.sentiments.positive || 0) / totalSentiments * 100) : 0}%`}
          icon={Smile}
          color="green"
        />
        <StatCard
          title="Negative Sentiment"
          value={`${totalSentiments > 0 ? Math.round((stats?.sentiments.negative || 0) / totalSentiments * 100) : 0}%`}
          icon={Frown}
          color="red"
        />
        <StatCard
          title="Active Alerts"
          value={stats?.unreadAlerts || 0}
          icon={AlertTriangle}
          color="yellow"
        />
      </div>

      {/* Category Distribution */}
      <Card className="overflow-hidden border-l-4 border-l-blue-600">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
          <CardTitle className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
              </svg>
            </div>
            <span>Newsletter Categories</span>
          </CardTitle>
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
                  className="group border-2 border-gray-100 rounded-xl p-5 flex flex-col space-y-3 hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 transition-all duration-300 bg-white cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800 text-sm leading-tight">{category}</span>
                    <Badge className={`${getCategoryColor(category)} font-bold text-xs px-3 py-1`}>{percentage}%</Badge>
                  </div>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-2xl font-bold text-gray-900">{count}</p>
                    <p className="text-sm text-gray-500">articles</p>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-full ${getCategoryColor(category)} transition-all duration-700 ease-out rounded-full`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
          {extraCategories.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-700 mb-2">Additional categories detected</p>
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
            <p className="text-sm text-gray-500 mt-4">
              {uncategorizedCount} article(s) without a newsletter category
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Trends */}
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
            <CardTitle className="flex items-center space-x-3">
              <div className="h-10 w-10 rounded-xl bg-green-600 flex items-center justify-center shadow-lg">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <span>Top Trends</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {trends?.map((trend: Trend, index: number) => (
                <div key={trend.id} className="flex items-center justify-between p-4 rounded-lg hover:bg-gray-50 transition-colors border border-gray-100">
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 text-white font-bold text-sm shadow-md">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{trend.topic}</p>
                      <p className="text-sm text-gray-500 mt-1">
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
                <p className="text-gray-500 text-center py-8">No trends available yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Alerts */}
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="bg-gradient-to-r from-orange-50 to-amber-50">
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-10 w-10 rounded-xl bg-orange-600 flex items-center justify-center shadow-lg">
                  <AlertTriangle className="h-6 w-6 text-white" />
                </div>
                <span>Recent Alerts</span>
              </div>
              <Link href="/alerts" className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors">
                View all →
              </Link>
            </CardTitle>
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
                    sentimentBadge = { label: 'Positive Coverage', color: 'bg-green-100 text-green-800 border-green-200' };
                  } else if (avgSentiment < -0.3) {
                    interpretation += 'Negative coverage indicates concerns or adverse developments.';
                    sentimentBadge = { label: 'Negative Coverage', color: 'bg-red-100 text-red-800 border-red-200' };
                  } else {
                    interpretation += 'Neutral coverage, reporting factual developments.';
                    sentimentBadge = { label: 'Neutral Coverage', color: 'bg-gray-100 text-gray-800 border-gray-200' };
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
                    sentimentBadge = { label: '↑ Improving', color: 'bg-green-100 text-green-800 border-green-200' };
                  } else {
                    sentimentBadge = { label: '↓ Declining', color: 'bg-red-100 text-red-800 border-red-200' };
                  }
                }

                return (
                  <div key={alert.id} className="border-l-4 border-orange-400 bg-orange-50/30 rounded-r-lg p-4 hover:bg-orange-50/50 transition-colors">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <p className="font-semibold text-gray-900">{alert.title}</p>
                            <Badge variant={alert.severity === 'critical' ? 'danger' : alert.severity === 'high' ? 'warning' : 'default'}>
                              {alert.severity}
                            </Badge>
                            {sentimentBadge && (
                              <span className={`text-xs px-2 py-1 rounded-full border ${sentimentBadge.color} font-semibold`}>
                                {sentimentBadge.label}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{alert.description}</p>
                        </div>
                      </div>

                      {/* Interpretation */}
                      {interpretation && (
                        <div className="bg-blue-50 border border-blue-200 rounded-md p-2.5">
                          <p className="text-xs font-semibold text-blue-900 mb-1">WHY THIS MATTERS:</p>
                          <p className="text-xs text-blue-900 leading-relaxed">{interpretation}</p>
                        </div>
                      )}

                      {/* WHY IT'S HAPPENING - Show reasons */}
                      {metadata?.reasons && metadata.reasons.length > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-md p-2.5">
                          <p className="text-xs font-semibold text-amber-900 mb-2">🔍 WHY THIS IS HAPPENING:</p>
                          <ul className="space-y-1">
                            {metadata.reasons.map((reason: string, idx: number) => (
                              <li key={idx} className="text-xs text-amber-900 leading-relaxed flex items-start">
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
                          <p className="text-xs font-semibold text-gray-700 mb-1.5">Related Topics:</p>
                          <div className="flex flex-wrap gap-1">
                            {metadata.themes.map((theme: string, idx: number) => (
                              <span key={idx} className="text-xs px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full border border-purple-200">
                                {theme}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Related Articles - Show the actual news */}
                      {metadata?.top_articles && metadata.top_articles.length > 0 && (
                        <div className="bg-gray-50 border border-gray-200 rounded-md p-2.5">
                          <p className="text-xs font-semibold text-gray-900 mb-2">📰 KEY ARTICLES:</p>
                          <div className="space-y-2">
                            {metadata.top_articles.map((article: any, idx: number) => (
                              <a
                                key={idx}
                                href={article.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block hover:bg-white p-1.5 rounded transition-colors"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1">
                                    <p className="text-xs font-medium text-gray-900 hover:text-blue-600 leading-tight">
                                      {article.title}
                                    </p>
                                    <p className="text-xs text-gray-600 mt-0.5">
                                      {article.source} · {article.sentiment}
                                    </p>
                                  </div>
                                  <span className={`text-xs px-1.5 py-0.5 rounded whitespace-nowrap ${
                                    article.sentiment === 'positive' ? 'bg-green-100 text-green-700' :
                                    article.sentiment === 'negative' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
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
                            ? 'bg-green-50 border-green-500'
                            : 'bg-red-50 border-red-500'
                        }`}>
                          <p className="text-xs font-semibold text-gray-900 mb-1">💡 RECOMMENDED ACTION:</p>
                          <p className="text-xs text-gray-800 leading-relaxed">{metadata.recommendation}</p>
                        </div>
                      )}

                      {/* Metrics */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {alert.alert_type === 'breaking_news' && metadata && (
                            <>
                              <span className="bg-white px-2 py-0.5 rounded border border-gray-200 font-medium">
                                📰 {metadata.article_count}
                              </span>
                              <span className="bg-white px-2 py-0.5 rounded border border-gray-200 font-medium">
                                📡 {metadata.source_count}
                              </span>
                              <span className={`px-2 py-0.5 rounded border font-medium ${
                                avgSentiment > 0.3 ? 'bg-green-50 text-green-700 border-green-200' :
                                avgSentiment < -0.3 ? 'bg-red-50 text-red-700 border-red-200' :
                                'bg-gray-50 text-gray-700 border-gray-200'
                              }`}>
                                {avgSentiment > 0 ? '+' : ''}{avgSentiment.toFixed(2)}
                              </span>
                            </>
                          )}
                          {alert.alert_type === 'sentiment_shift' && metadata && (
                            <>
                              <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-200 font-medium">
                                {((shift || 0) * 100).toFixed(0)}%
                              </span>
                              <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200 font-medium">
                                {(metadata.baseline_sentiment || 0).toFixed(2)} → {(metadata.recent_sentiment || 0).toFixed(2)}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 font-medium">{formatDate(alert.created_at)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
              {(!alerts || alerts.length === 0) && (
                <p className="text-gray-500 text-center py-8">No alerts yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Articles */}
      <Card className="border-l-4 border-l-purple-500">
        <CardHeader className="bg-gradient-to-r from-purple-50 to-indigo-50">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 rounded-xl bg-purple-600 flex items-center justify-center shadow-lg">
                <Newspaper className="h-6 w-6 text-white" />
              </div>
              <span>Recent Articles</span>
            </div>
            <Link href="/articles" className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors">
              View all →
            </Link>
          </CardTitle>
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
                  className="group block border-2 border-gray-100 rounded-xl p-5 hover:shadow-xl hover:border-purple-200 hover:-translate-y-1 transition-all duration-300 bg-white"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-xs font-semibold">
                        {article.source}
                      </Badge>
                      {article.category && (
                        <Badge className={`${getCategoryColor(article.category)} text-xs`}>
                          {article.category}
                        </Badge>
                      )}
                    </div>
                    {analysis && (
                      <Badge className={`${getSentimentColor(analysis.sentiment)} font-semibold`}>
                        {analysis.sentiment}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-bold text-gray-900 line-clamp-2 mb-3 group-hover:text-purple-700 transition-colors">
                    {article.title}
                  </h3>
                  {analysis?.summary && (
                    <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                      {analysis.summary}
                    </p>
                  )}
                  <p className="text-xs text-gray-400">{formatDate(article.published_at)}</p>
                </a>
              );
            })}
          </div>
          {(!articles || articles.length === 0) && (
            <p className="text-gray-500 text-center py-8">No articles available yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
