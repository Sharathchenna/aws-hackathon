'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { FileText, TrendingUp, AlertTriangle, Activity } from 'lucide-react';
import { ArticleWithAnalysis, Trend, Alert } from '@/types';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';

interface IntelligenceBriefProps {
  articles: ArticleWithAnalysis[];
  trends: Trend[];
  alerts: Alert[];
  stats: {
    totalArticles: number;
    sentiments: {
      positive: number;
      neutral: number;
      negative: number;
    };
    unreadAlerts: number;
  };
}

export function IntelligenceBrief({ articles, trends, alerts, stats }: IntelligenceBriefProps) {
  const topTrends = trends?.slice(0, 3) || [];
  const criticalAlerts = alerts?.filter(a => a.severity === 'critical' || a.severity === 'high').slice(0, 2) || [];
  const totalSentiments = stats.sentiments.positive + stats.sentiments.neutral + stats.sentiments.negative;
  const positivePercentage = totalSentiments > 0 ? Math.round((stats.sentiments.positive / totalSentiments) * 100) : 0;
  const negativePercentage = totalSentiments > 0 ? Math.round((stats.sentiments.negative / totalSentiments) * 100) : 0;

  // Extract key insights from top articles
  const keyInsights = articles?.slice(0, 5).map(article => {
    const analysis = article.article_analysis?.[0];
    return {
      title: article.title,
      summary: analysis?.summary,
      sentiment: analysis?.sentiment,
      category: article.category,
      url: article.url,
      published: article.published_at,
    };
  }).filter(insight => insight.summary) || [];

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <Card className="border-l-4 border-l-blue-600 shadow-lg">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2 border-blue-100">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-3">
            <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
              <FileText className="h-7 w-7 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Intelligence Brief</h2>
              <p className="text-sm text-gray-600 font-normal mt-1">{currentDate}</p>
            </div>
          </CardTitle>
          <Badge variant="secondary" className="text-sm px-4 py-2">
            {stats.totalArticles} Sources Analyzed
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Executive Summary */}
        <div className="bg-slate-50 rounded-lg p-5 border border-slate-200">
          <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
            <Activity className="h-5 w-5 mr-2 text-blue-600" />
            Executive Summary
          </h3>
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              <strong>Coverage:</strong> Analyzed {stats.totalArticles} articles across global news sources today.
            </p>
            <p>
              <strong>Sentiment:</strong> {positivePercentage}% positive, {negativePercentage}% negative.
              {positivePercentage > 60 && <span className="text-green-700 font-semibold"> Overall positive tone in global coverage.</span>}
              {negativePercentage > 60 && <span className="text-red-700 font-semibold"> Significant negative sentiment detected.</span>}
              {positivePercentage <= 60 && negativePercentage <= 60 && <span className="text-gray-700"> Mixed sentiment across coverage.</span>}
            </p>
            <p>
              <strong>Trending Topics:</strong> {topTrends.length > 0 ? topTrends.map(t => t.topic).join(', ') : 'No significant trends detected yet'}
            </p>
            {criticalAlerts.length > 0 && (
              <p className="text-orange-700 font-semibold">
                <strong>⚠️ Critical Alerts:</strong> {criticalAlerts.length} high-priority alert{criticalAlerts.length > 1 ? 's' : ''} require attention
              </p>
            )}
          </div>
        </div>

        {/* Top Trends */}
        {topTrends.length > 0 && (
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
              <TrendingUp className="h-5 w-5 mr-2 text-green-600" />
              Top Trending Topics
            </h3>
            <div className="space-y-2">
              {topTrends.map((trend, idx) => (
                <div key={trend.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                  <div className="flex items-center space-x-3">
                    <div className="h-8 w-8 rounded-full bg-green-600 text-white flex items-center justify-center font-bold text-sm">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{trend.topic}</p>
                      <p className="text-xs text-gray-600">{trend.article_count} mentions</p>
                    </div>
                  </div>
                  <Badge variant={trend.sentiment_avg > 0 ? 'success' : trend.sentiment_avg < 0 ? 'danger' : 'default'}>
                    {trend.sentiment_avg > 0 ? '↑ Positive' : trend.sentiment_avg < 0 ? '↓ Negative' : '→ Neutral'}
                  </Badge>
                </div>
              ))}
            </div>
            <Link href="/trends" className="text-sm text-blue-600 hover:underline mt-2 inline-block">
              View all trends →
            </Link>
          </div>
        )}

        {/* Critical Alerts */}
        {criticalAlerts.length > 0 && (
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2 text-orange-600" />
              Critical Alerts
            </h3>
            <div className="space-y-2">
              {criticalAlerts.map(alert => (
                <div key={alert.id} className="border-l-4 border-orange-500 bg-orange-50/50 rounded-r-lg p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{alert.title}</p>
                      <p className="text-sm text-gray-700 mt-1">{alert.description}</p>
                    </div>
                    <Badge variant={alert.severity === 'critical' ? 'danger' : 'warning'} className="ml-3">
                      {alert.severity}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/alerts" className="text-sm text-blue-600 hover:underline mt-2 inline-block">
              View all alerts →
            </Link>
          </div>
        )}

        {/* Key Stories */}
        <div>
          <h3 className="text-lg font-bold text-gray-900 mb-3">Key Stories Today</h3>
          <div className="space-y-3">
            {keyInsights.map((insight, idx) => (
              <div key={idx} className="border-l-4 border-blue-400 bg-blue-50/30 rounded-r-lg p-4">
                <div className="flex items-start justify-between mb-2">
                  <Badge variant="secondary" className="text-xs">
                    {insight.category}
                  </Badge>
                  <Badge variant={insight.sentiment === 'positive' ? 'success' : insight.sentiment === 'negative' ? 'danger' : 'default'} className="text-xs">
                    {insight.sentiment}
                  </Badge>
                </div>
                <a href={insight.url} target="_blank" rel="noopener noreferrer" className="group">
                  <h4 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors mb-2">
                    {insight.title}
                  </h4>
                </a>
                <p className="text-sm text-gray-700 line-clamp-2">{insight.summary}</p>
                <p className="text-xs text-gray-500 mt-2">{formatDate(insight.published)}</p>
              </div>
            ))}
          </div>
          <Link href="/articles" className="text-sm text-blue-600 hover:underline mt-3 inline-block">
            View all articles →
          </Link>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            This intelligence brief is automatically generated from {stats.totalArticles} news sources and updated continuously.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
