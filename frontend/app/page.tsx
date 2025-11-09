'use client';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Newspaper, TrendingUp, AlertTriangle, Smile, Frown, Meh } from 'lucide-react';
import { formatDate, getSentimentColor } from '@/lib/utils';
import { ArticleWithAnalysis, Trend, Alert } from '@/types';
import Link from 'next/link';

export default function Dashboard() {
  // Fetch today's stats
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const startOfDay = new Date(today + 'T00:00:00Z');

      const [articlesRes, sentimentRes, alertsRes] = await Promise.all([
        supabase
          .from('articles')
          .select('id', { count: 'exact' })
          .gte('published_at', startOfDay.toISOString()),
        supabase
          .from('article_analysis')
          .select('sentiment'),
        supabase
          .from('alerts')
          .select('id', { count: 'exact' })
          .eq('is_read', false),
      ]);

      const sentiments = { positive: 0, neutral: 0, negative: 0 };
      sentimentRes.data?.forEach((item) => {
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

  // Fetch top trends
  const { data: trends } = useQuery<Trend[]>({
    queryKey: ['top-trends'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('trends')
        .select('*')
        .eq('date', today)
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
              {trends?.map((trend, index) => (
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
              {alerts?.map((alert) => (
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
            {articles?.map((article) => {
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
                    <Badge variant="secondary" className="text-xs">
                      {article.source}
                    </Badge>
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
