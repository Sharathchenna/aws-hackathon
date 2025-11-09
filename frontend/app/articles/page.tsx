'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getSentimentColor } from '@/lib/utils';
import { ArticleWithAnalysis } from '@/types';
import { Filter, ExternalLink } from 'lucide-react';

export default function ArticlesPage() {
  const [selectedSentiment, setSelectedSentiment] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');

  const { data: articles, isLoading } = useQuery<ArticleWithAnalysis[]>({
    queryKey: ['articles', selectedSentiment, selectedSource],
    queryFn: async () => {
      let query = supabase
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
        .not('analyzed_at', 'is', null)
        .order('published_at', { ascending: false })
        .limit(50);

      // Apply sentiment filter via article_analysis
      if (selectedSentiment !== 'all') {
        // This is a workaround - ideally we'd join on article_analysis.sentiment
        const allArticles = await query;
        if (allArticles.error) throw allArticles.error;

        return (allArticles.data || []).filter(article => {
          const analysis = article.article_analysis?.[0];
          return analysis?.sentiment === selectedSentiment;
        });
      }

      // Apply source filter
      if (selectedSource !== 'all') {
        query = query.ilike('source', `%${selectedSource}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Get unique sources for filter
  const sources = Array.from(new Set(articles?.map(a => a.source.split(':')[0]) || []));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">News Articles</h1>
        <p className="text-gray-600 mt-1">Browse and filter analyzed articles</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <Filter className="h-5 w-5 text-gray-500" />
            <div className="flex flex-wrap gap-4 flex-1">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sentiment
                </label>
                <select
                  value={selectedSentiment}
                  onChange={(e) => setSelectedSentiment(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All</option>
                  <option value="positive">Positive</option>
                  <option value="neutral">Neutral</option>
                  <option value="negative">Negative</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Source
                </label>
                <select
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Sources</option>
                  {sources.map(source => (
                    <option key={source} value={source}>{source}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-sm text-gray-600">
              {articles?.length || 0} articles
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Articles Grid */}
      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Loading articles...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {articles?.map((article) => {
            const analysis = article.article_analysis?.[0];
            const topEntities = article.entities?.slice(0, 3) || [];

            return (
              <Card key={article.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary">{article.source}</Badge>
                        {article.category && (
                          <Badge variant="default">{article.category}</Badge>
                        )}
                      </div>
                      {analysis && (
                        <Badge className={getSentimentColor(analysis.sentiment)}>
                          {analysis.sentiment}
                        </Badge>
                      )}
                    </div>

                    {/* Title */}
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {article.title}
                      </h3>
                      {analysis?.summary && (
                        <p className="text-sm text-gray-600 line-clamp-3">
                          {analysis.summary}
                        </p>
                      )}
                    </div>

                    {/* Key Points */}
                    {analysis?.key_points && analysis.key_points.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-700 mb-2">Key Points:</p>
                        <ul className="space-y-1">
                          {analysis.key_points.slice(0, 3).map((point, idx) => (
                            <li key={idx} className="text-xs text-gray-600 flex items-start">
                              <span className="mr-2">•</span>
                              <span className="line-clamp-1">{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Themes */}
                    {analysis?.themes && analysis.themes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {analysis.themes.slice(0, 5).map((theme, idx) => (
                          <Badge key={idx} variant="default" className="text-xs">
                            {theme}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Entities */}
                    {topEntities.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-700 mb-1">Entities:</p>
                        <div className="flex flex-wrap gap-1">
                          {topEntities.map((entity, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {entity.entity_name}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <p className="text-xs text-gray-500">
                        {formatDate(article.published_at)}
                      </p>
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center space-x-1"
                      >
                        <span>Read article</span>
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

      {!isLoading && (!articles || articles.length === 0) && (
        <div className="text-center py-12">
          <p className="text-gray-500">No articles found matching your filters</p>
        </div>
      )}
    </div>
  );
}
