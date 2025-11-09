'use client';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Trend } from '@/types';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
const SENTIMENT_COLORS = ['#10b981', '#9ca3af', '#ef4444'];

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export default function TrendsPage() {
  const { data: trends, isLoading } = useQuery<Trend[]>({
    queryKey: ['trends'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('trends')
        .select('*')
        .eq('date', today)
        .order('trending_score', { ascending: false })
        .limit(20);

      if (error) throw error;
      return (data || []).map((trend: Trend | (Trend & Record<string, unknown>)) => ({
        ...trend,
        trending_score: toNumber((trend as any).trending_score),
        sentiment_avg: toNumber((trend as any).sentiment_avg)
      }));
    },
  });

  const topTrends = trends?.slice(0, 10) || [];
  const chartData = topTrends.map((trend: Trend) => ({
    name: trend.topic.length > 20 ? trend.topic.substring(0, 20) + '...' : trend.topic,
    score: Number(trend.trending_score.toFixed(1)),
    articles: trend.article_count,
  }));

  const sentimentData = topTrends.reduce(
    (acc: Array<{ name: string; value: number }>, trend: Trend) => {
      if (trend.sentiment_avg > 0.2) {
        acc[0].value += 1;
      } else if (trend.sentiment_avg < -0.2) {
        acc[2].value += 1;
      } else {
        acc[1].value += 1;
      }
      return acc;
    },
    [
      { name: 'Positive', value: 0 },
      { name: 'Neutral', value: 0 },
      { name: 'Negative', value: 0 },
    ]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Trending Topics</h1>
  <p className="text-gray-600 mt-1">Discover what&rsquo;s making headlines today</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trending Score Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Top 10 Trends by Score</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={100} />
                <Tooltip />
                <Bar dataKey="score" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Sentiment Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Sentiment Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={sentimentData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {sentimentData.map((entry: { name: string; value: number }, index: number) => (
                    <Cell key={`cell-${index}`} fill={SENTIMENT_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Trends List */}
      <Card>
        <CardHeader>
          <CardTitle>All Trending Topics</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Loading trends...</p>
            </div>
          ) : (
            <div className="space-y-3">
              {trends?.map((trend: Trend, index: number) => {
                const getTrendIcon = () => {
                  if (trend.sentiment_avg > 0.2) return <TrendingUp className="h-5 w-5 text-green-500" />;
                  if (trend.sentiment_avg < -0.2) return <TrendingDown className="h-5 w-5 text-red-500" />;
                  return <Minus className="h-5 w-5 text-gray-500" />;
                };

                const getSentimentBadge = () => {
                  if (trend.sentiment_avg > 0.2) return <Badge variant="success">Positive</Badge>;
                  if (trend.sentiment_avg < -0.2) return <Badge variant="danger">Negative</Badge>;
                  return <Badge variant="default">Neutral</Badge>;
                };

                return (
                  <div
                    key={trend.id}
                    className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 text-blue-600 font-bold">
                        #{index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h3 className="font-semibold text-gray-900">{trend.topic}</h3>
                          {getTrendIcon()}
                        </div>
                        <div className="flex items-center space-x-4 text-sm text-gray-600">
                          <span>{trend.article_count} articles</span>
                          <span>Score: {trend.trending_score.toFixed(1)}</span>
                          <span>Sentiment: {trend.sentiment_avg.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {getSentimentBadge()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!isLoading && (!trends || trends.length === 0) && (
            <div className="text-center py-8">
              <p className="text-gray-500">No trends available yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
