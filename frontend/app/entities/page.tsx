'use client';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Users, Building2, MapPin, Calendar } from 'lucide-react';

interface EntityData {
  entity_name: string;
  entity_type: string;
  mention_count: number;
  avg_sentiment: number;
}

export default function EntitiesPage() {
  const { data: entities, isLoading } = useQuery<EntityData[]>({
    queryKey: ['entities'],
    queryFn: async () => {
      // Get entities with aggregated data
      const { data, error } = await supabase
        .from('entities')
        .select(`
          entity_name,
          entity_type,
          articles!inner (
            article_analysis (
              sentiment_score
            )
          )
        `);

      if (error) throw error;

      // Aggregate data
      const entityMap = new Map<string, EntityData>();

      data?.forEach((entity: any) => {
        const key = `${entity.entity_name}:${entity.entity_type}`;
        const sentimentScore = Number(entity.articles?.article_analysis?.[0]?.sentiment_score ?? 0);

        if (!Number.isFinite(sentimentScore)) return;

        if (!entityMap.has(key)) {
          entityMap.set(key, {
            entity_name: entity.entity_name,
            entity_type: entity.entity_type,
            mention_count: 0,
            avg_sentiment: 0,
          });
        }

        const current = entityMap.get(key)!;
        current.mention_count++;
        current.avg_sentiment += sentimentScore;
      });

      // Calculate averages and sort
      const result = Array.from(entityMap.values())
        .map(e => ({
          ...e,
          avg_sentiment: e.mention_count > 0 ? e.avg_sentiment / e.mention_count : 0,
        }))
        .sort((a, b) => b.mention_count - a.mention_count)
        .slice(0, 50);

      return result;
    },
  });

  const getEntityIcon = (type: string) => {
    switch (type) {
      case 'PERSON':
        return <Users className="h-5 w-5" />;
      case 'ORGANIZATION':
        return <Building2 className="h-5 w-5" />;
      case 'LOCATION':
        return <MapPin className="h-5 w-5" />;
      case 'EVENT':
        return <Calendar className="h-5 w-5" />;
      default:
        return <Users className="h-5 w-5" />;
    }
  };

  const getEntityTypeColor = (type: string) => {
    switch (type) {
      case 'PERSON':
        return 'text-blue-600 bg-blue-50';
      case 'ORGANIZATION':
        return 'text-purple-600 bg-purple-50';
      case 'LOCATION':
        return 'text-green-600 bg-green-50';
      case 'EVENT':
        return 'text-orange-600 bg-orange-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getSentimentBadge = (sentiment: number) => {
    if (sentiment > 0.2) return <Badge variant="success">Positive</Badge>;
    if (sentiment < -0.2) return <Badge variant="danger">Negative</Badge>;
    return <Badge variant="default">Neutral</Badge>;
  };

  // Group by entity type
  const groupedEntities = entities?.reduce((acc, entity) => {
    if (!acc[entity.entity_type]) {
      acc[entity.entity_type] = [];
    }
    acc[entity.entity_type].push(entity);
    return acc;
  }, {} as Record<string, EntityData[]>);

  const entityTypes = Object.keys(groupedEntities || {});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Entity Analysis</h1>
        <p className="text-gray-600 mt-1">Track mentions and sentiment for people, organizations, and locations</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {entityTypes.map(type => (
          <Card key={type}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">{type.replace('_', ' ')}</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {groupedEntities?.[type]?.length || 0}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${getEntityTypeColor(type)}`}>
                  {getEntityIcon(type)}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Entities by Type */}
      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Loading entities...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {entityTypes.map(type => (
            <Card key={type}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <div className={`p-2 rounded-lg ${getEntityTypeColor(type)}`}>
                    {getEntityIcon(type)}
                  </div>
                  <span>{type.replace('_', ' ')}S</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {groupedEntities?.[type]?.map((entity, index) => (
                    <div
                      key={`${entity.entity_name}-${index}`}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-gray-900 flex-1">
                          {entity.entity_name}
                        </h3>
                        {getSentimentBadge(entity.avg_sentiment)}
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">
                          {entity.mention_count} mention{entity.mention_count !== 1 ? 's' : ''}
                        </span>
                        <span className="text-gray-500">
                          Sentiment: {entity.avg_sentiment.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && (!entities || entities.length === 0) && (
        <Card>
          <CardContent className="p-12">
            <div className="text-center">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No entities found</p>
              <p className="text-gray-400 text-sm mt-2">
                Entities will appear here after articles are analyzed
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
