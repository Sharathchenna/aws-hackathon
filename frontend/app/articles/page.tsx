'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getSentimentColor, getCategoryColor } from '@/lib/utils';
import { ArticleWithAnalysis, Entity } from '@/types';
import { Filter, ExternalLink } from 'lucide-react';

export default function ArticlesPage() {
  const [selectedSentiment, setSelectedSentiment] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const { data: allArticles = [], isLoading } = useQuery<ArticleWithAnalysis[]>({
    queryKey: ['articles'],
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
        .not('analyzed_at', 'is', null)
        .order('published_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      return data || [];
    },
  });

  const sources = useMemo(() => {
    const uniqueSources = new Set<string>();
    allArticles.forEach((article: ArticleWithAnalysis) => {
      uniqueSources.add(article.source.split(':')[0]);
    });
    return Array.from(uniqueSources);
  }, [allArticles]);

  const categories = useMemo(() => {
    const uniqueCategories = new Set<string>();
    allArticles.forEach((article: ArticleWithAnalysis) => {
      if (article.category) {
        uniqueCategories.add(article.category);
      }
    });
    return Array.from(uniqueCategories).sort();
  }, [allArticles]);

  const filteredArticles = useMemo(() => {
    return allArticles.filter((article: ArticleWithAnalysis) => {
      const analysis = article.article_analysis?.[0];

      if (selectedSentiment !== 'all' && analysis?.sentiment !== selectedSentiment) {
        return false;
      }

      if (
        selectedSource !== 'all' &&
        !article.source.toLowerCase().includes(selectedSource.toLowerCase())
      ) {
        return false;
      }

      if (selectedCategory !== 'all' && article.category !== selectedCategory) {
        return false;
      }

      return true;
    });
  }, [allArticles, selectedCategory, selectedSentiment, selectedSource]);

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

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Newsletter Category
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Categories</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-sm text-gray-600">
              {filteredArticles.length} articles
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
          {filteredArticles.map((article: ArticleWithAnalysis) => {
            const analysis = article.article_analysis?.[0];
            const topEntities = (article.entities?.slice(0, 3) || []) as Entity[];

            return (
              <Card key={article.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary">{article.source}</Badge>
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
                          {analysis.key_points.slice(0, 3).map((point: string, idx: number) => (
                            <li key={`${article.id}-point-${idx}`} className="text-xs text-gray-600 flex items-start">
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
                        {analysis.themes.slice(0, 5).map((theme: string, idx: number) => (
                          <Badge key={`${article.id}-theme-${idx}`} variant="default" className="text-xs">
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
                          {topEntities.map((entity: Entity, idx: number) => (
                            <Badge key={`${article.id}-entity-${idx}`} variant="secondary" className="text-xs">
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

      {!isLoading && filteredArticles.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">No articles found matching your filters</p>
        </div>
      )}
    </div>
  );
}
