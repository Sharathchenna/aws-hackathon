'use client';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getSentimentColor, getCategoryColor } from '@/lib/utils';
import { ArticleWithAnalysis, Entity } from '@/types';
import { ArrowLeft, ExternalLink, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export default function CategoryPage() {
  const params = useParams();
  const category = decodeURIComponent(params.category as string);

  const { data: articles = [], isLoading } = useQuery<ArticleWithAnalysis[]>({
    queryKey: ['category-articles', category],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select(`
          *,
          article_analysis (
            sentiment,
            sentiment_score,
            summary,
            themes,
            key_points
          ),
          entities (
            entity_name,
            entity_type,
            relevance_score
          )
        `)
        .eq('category', category)
        .not('analyzed_at', 'is', null)
        .order('published_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
  });

  const { data: categoryStats } = useQuery({
    queryKey: ['category-stats', category],
    queryFn: async () => {
      const { data: analysisData } = await supabase
        .from('article_analysis')
        .select('sentiment, article_id')
        .in('article_id', articles.map(a => a.id));

      const sentiments = { positive: 0, neutral: 0, negative: 0 };
      analysisData?.forEach((item: { sentiment: string }) => {
        if (item.sentiment in sentiments) {
          sentiments[item.sentiment as keyof typeof sentiments]++;
        }
      });

      return {
        total: articles.length,
        sentiments,
      };
    },
    enabled: articles.length > 0,
  });

  const { data: topThemes = [] } = useQuery<Array<{ theme: string; count: number }>>({
    queryKey: ['category-themes', category],
    queryFn: async () => {
      const themeCount = new Map<string, number>();

      articles.forEach(article => {
        const analysis = article.article_analysis?.[0];
        if (analysis?.themes) {
          analysis.themes.forEach((theme: string) => {
            themeCount.set(theme, (themeCount.get(theme) || 0) + 1);
          });
        }
      });

      return Array.from(themeCount.entries())
        .map(([theme, count]) => ({ theme, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    },
    enabled: articles.length > 0,
  });

  const { data: categorySummary } = useQuery({
    queryKey: ['category-summary', category],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('category_summaries')
        .select('*')
        .eq('category', category)
        .eq('date', today)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    },
  });

  const totalSentiments = (categoryStats?.sentiments.positive || 0) +
                         (categoryStats?.sentiments.neutral || 0) +
                         (categoryStats?.sentiments.negative || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 rounded-2xl p-8 shadow-xl">
        <Link
          href="/"
          className="inline-flex items-center text-slate-200 hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">{category}</h1>
            <p className="text-slate-200 text-lg">
              {categoryStats?.total || 0} articles analyzed
            </p>
          </div>
          <div className={`px-8 py-4 rounded-xl ${getCategoryColor(category)} text-white font-bold text-2xl shadow-lg`}>
            {categoryStats?.total || 0}
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">Positive Sentiment</p>
                <p className="text-3xl font-bold text-green-600 mt-2">
                  {totalSentiments > 0
                    ? Math.round((categoryStats?.sentiments.positive || 0) / totalSentiments * 100)
                    : 0}%
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-gray-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">Neutral Sentiment</p>
                <p className="text-3xl font-bold text-gray-600 mt-2">
                  {totalSentiments > 0
                    ? Math.round((categoryStats?.sentiments.neutral || 0) / totalSentiments * 100)
                    : 0}%
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">Negative Sentiment</p>
                <p className="text-3xl font-bold text-red-600 mt-2">
                  {totalSentiments > 0
                    ? Math.round((categoryStats?.sentiments.negative || 0) / totalSentiments * 100)
                    : 0}%
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.096c.5 0 .905-.405.905-.904 0-.715.211-1.413.608-2.008L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI-Generated Category Summary */}
      {categorySummary && (
        <Card className="border-l-4 border-l-indigo-600 shadow-lg">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-center space-x-3 mb-4">
              <div className="h-12 w-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Intelligence Summary</h2>
                <p className="text-sm text-gray-600">AI-generated market analysis</p>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="bg-indigo-50 rounded-lg p-5 border border-indigo-100">
              <h3 className="text-sm font-bold text-indigo-900 mb-3 uppercase tracking-wide">Executive Summary</h3>
              <p className="text-gray-800 leading-relaxed">{categorySummary.executive_summary}</p>
            </div>

            {/* Key Developments */}
            {categorySummary.key_developments && categorySummary.key_developments.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wide">Key Developments</h3>
                <ul className="space-y-2">
                  {categorySummary.key_developments.map((development: string, idx: number) => (
                    <li key={idx} className="flex items-start text-gray-700">
                      <span className="inline-block w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center mr-3 mt-0.5 flex-shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{development}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Market Implications */}
              {categorySummary.market_implications && (
                <div className="bg-amber-50 rounded-lg p-4 border border-amber-100">
                  <h3 className="text-xs font-bold text-amber-900 mb-2 uppercase tracking-wide">Market Implications</h3>
                  <p className="text-sm text-gray-800">{categorySummary.market_implications}</p>
                </div>
              )}

              {/* Sentiment Analysis */}
              {categorySummary.sentiment_analysis && (
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                  <h3 className="text-xs font-bold text-blue-900 mb-2 uppercase tracking-wide">Sentiment Analysis</h3>
                  <p className="text-sm text-gray-800">{categorySummary.sentiment_analysis}</p>
                </div>
              )}
            </div>

            {/* Emerging Themes */}
            {categorySummary.emerging_themes && categorySummary.emerging_themes.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-gray-900 mb-2 uppercase tracking-wide">Emerging Themes</h3>
                <div className="flex flex-wrap gap-2">
                  {categorySummary.emerging_themes.map((theme: string, idx: number) => (
                    <Badge key={idx} variant="default" className="text-sm px-3 py-1">
                      {theme}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Outlook */}
            {categorySummary.outlook && (
              <div className="bg-green-50 rounded-lg p-4 border-l-4 border-green-500">
                <h3 className="text-xs font-bold text-green-900 mb-2 uppercase tracking-wide">Outlook & Watch Points</h3>
                <p className="text-sm text-gray-800">{categorySummary.outlook}</p>
              </div>
            )}

            <div className="pt-3 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                Based on analysis of {categorySummary.article_count} articles
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Themes */}
      {topThemes.length > 0 && (
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="h-10 w-10 rounded-xl bg-purple-600 flex items-center justify-center shadow-lg">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Top Themes</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {topThemes.map(({ theme, count }) => (
                <Badge key={theme} variant="secondary" className="text-sm px-3 py-1">
                  {theme} ({count})
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Articles */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Articles</h2>
        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-gray-500">Loading articles...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {articles.map((article: ArticleWithAnalysis) => {
              const analysis = article.article_analysis?.[0];
              const topEntities = (article.entities?.slice(0, 3) || []) as Entity[];

              return (
                <Card key={article.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2">
                          <Badge variant="secondary" className="text-xs">
                            {article.source}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {formatDate(article.published_at)}
                          </span>
                        </div>
                        {analysis && (
                          <Badge className={getSentimentColor(analysis.sentiment)}>
                            {analysis.sentiment}
                          </Badge>
                        )}
                      </div>

                      {/* Title & Summary */}
                      <div>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group"
                        >
                          <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                            {article.title}
                          </h3>
                        </a>
                        {analysis?.summary && (
                          <p className="text-sm text-gray-600">
                            {analysis.summary}
                          </p>
                        )}
                      </div>

                      {/* Key Points */}
                      {analysis?.key_points && analysis.key_points.length > 0 && (
                        <div className="bg-blue-50 rounded-lg p-4">
                          <p className="text-xs font-semibold text-blue-900 mb-2">KEY INSIGHTS</p>
                          <ul className="space-y-2">
                            {analysis.key_points.map((point: string, idx: number) => (
                              <li key={`${article.id}-point-${idx}`} className="text-sm text-blue-900 flex items-start">
                                <span className="mr-2 font-bold">•</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Footer: Themes & Entities */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t">
                        <div className="flex flex-wrap gap-2">
                          {analysis?.themes?.slice(0, 3).map((theme: string, idx: number) => (
                            <Badge key={`${article.id}-theme-${idx}`} variant="default" className="text-xs">
                              {theme}
                            </Badge>
                          ))}
                          {topEntities.map((entity: Entity, idx: number) => (
                            <Badge key={`${article.id}-entity-${idx}`} variant="secondary" className="text-xs">
                              {entity.entity_name}
                            </Badge>
                          ))}
                        </div>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline flex items-center space-x-1 font-semibold"
                        >
                          <span>Read Full Article</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {!isLoading && articles.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No articles found in this category</p>
          </div>
        )}
      </div>
    </div>
  );
}
