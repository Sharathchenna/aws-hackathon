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
      return data || [];
    },
  });

  // Fetch recent alerts
  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ['recent-alerts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;
      return data || [];
    },
  });

  const totalSentiments = (stats?.sentiments.positive || 0) +
                         (stats?.sentiments.neutral || 0) +
                         (stats?.sentiments.negative || 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Overview of news intelligence and trends</p>
      </div>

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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <span>Newsletter Categories</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {NEWSLETTER_CATEGORIES.map((category: string) => {
              const count = categoryCounts[category] || 0;
              const percentage = totalCategorized > 0 ? Math.round((count / totalCategorized) * 100) : 0;

              return (
                <div
                  key={category}
                  className="border border-gray-200 rounded-lg p-4 flex flex-col space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900 mr-2">{category}</span>
                    <Badge className={getCategoryColor(category)}>{percentage}%</Badge>
                  </div>
                  <p className="text-sm text-gray-500">{count} articles today</p>
                </div>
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="h-5 w-5" />
              <span>Top Trends</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {trends?.map((trend: Trend, index: number) => (
                <div key={trend.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="text-lg font-bold text-gray-400">#{index + 1}</span>
                    <div>
                      <p className="font-medium text-gray-900">{trend.topic}</p>
                      <p className="text-sm text-gray-500">
                        {trend.article_count} articles · Score: {trend.trending_score.toFixed(1)}
                      </p>
                    </div>
                  </div>
                  <Badge variant={trend.sentiment_avg > 0 ? 'success' : trend.sentiment_avg < 0 ? 'danger' : 'default'}>
                    {trend.sentiment_avg > 0 ? 'Positive' : trend.sentiment_avg < 0 ? 'Negative' : 'Neutral'}
                  </Badge>
                </div>
              ))}
              {(!trends || trends.length === 0) && (
                <p className="text-gray-500 text-center py-4">No trends available yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5" />
              <span>Recent Alerts</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {alerts?.map((alert: Alert) => (
                <div key={alert.id} className="border-l-4 border-orange-500 pl-4 py-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{alert.title}</p>
                      <p className="text-sm text-gray-600 mt-1">{alert.description}</p>
                      <p className="text-xs text-gray-400 mt-2">{formatDate(alert.created_at)}</p>
                    </div>
                    <Badge variant={alert.severity === 'critical' ? 'danger' : alert.severity === 'high' ? 'warning' : 'default'}>
                      {alert.severity}
                    </Badge>
                  </div>
                </div>
              ))}
              {(!alerts || alerts.length === 0) && (
                <p className="text-gray-500 text-center py-4">No alerts yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Articles */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center space-x-2">
              <Newspaper className="h-5 w-5" />
              <span>Recent Articles</span>
            </span>
            <Link href="/articles" className="text-sm text-blue-600 hover:underline">
              View all
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {articles?.map((article: ArticleWithAnalysis) => {
              const analysis = article.article_analysis?.[0];
              return (
                <a
                  key={article.id}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {article.source}
                      </Badge>
                      {article.category && (
                        <Badge className={getCategoryColor(article.category)}>
                          {article.category}
                        </Badge>
                      )}
                    </div>
                    {analysis && (
                      <Badge className={getSentimentColor(analysis.sentiment)}>
                        {analysis.sentiment}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-medium text-gray-900 line-clamp-2 mb-2">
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
