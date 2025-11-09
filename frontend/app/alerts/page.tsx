'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/types';
import { formatDate, getSeverityColor } from '@/lib/utils';
import { AlertTriangle, CheckCircle, TrendingUp, Bell } from 'lucide-react';

export default function AlertsPage() {
  const queryClient = useQueryClient();

  const { data: alerts, isLoading } = useQuery<Alert[]>({
    queryKey: ['alerts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase.rpc('mark_alert_as_read', {
        alert_id: alertId,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  const unreadAlerts = alerts?.filter(a => !a.is_read) || [];
  const readAlerts = alerts?.filter(a => a.is_read) || [];

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'breaking_news':
        return <Bell className="h-5 w-5" />;
      case 'sentiment_shift':
        return <TrendingUp className="h-5 w-5" />;
      default:
        return <AlertTriangle className="h-5 w-5" />;
    }
  };

  const renderAlert = (alert: Alert) => {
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
      interpretation = `${sourceCount} sources are reporting this story across ${articleCount} articles. `;

      if (avgSentiment > 0.3) {
        interpretation += 'Coverage tone is positive, suggesting favorable developments.';
        sentimentBadge = { label: 'Positive Coverage', color: 'bg-green-100 text-green-800 border-green-200' };
      } else if (avgSentiment < -0.3) {
        interpretation += 'Coverage tone is negative, indicating concerns or adverse developments.';
        sentimentBadge = { label: 'Negative Coverage', color: 'bg-red-100 text-red-800 border-red-200' };
      } else {
        interpretation += 'Coverage tone is neutral, reporting factual developments.';
        sentimentBadge = { label: 'Neutral Coverage', color: 'bg-gray-100 text-gray-800 border-gray-200' };
      }
    } else if (alert.alert_type === 'sentiment_shift') {
      const entityName = metadata?.entity_name || 'Entity';
      const recentSentiment = metadata?.recent_sentiment || 0;
      const baselineSentiment = metadata?.baseline_sentiment || 0;

      if (direction === 'positive') {
        interpretation = `${entityName}'s sentiment improved from ${baselineSentiment.toFixed(2)} to ${recentSentiment.toFixed(2)}. `;
        interpretation += 'This suggests improving perception or positive developments.';
        sentimentBadge = { label: '↑ Improving Sentiment', color: 'bg-green-100 text-green-800 border-green-200' };
      } else {
        interpretation = `${entityName}'s sentiment declined from ${baselineSentiment.toFixed(2)} to ${recentSentiment.toFixed(2)}. `;
        interpretation += 'This indicates deteriorating perception or negative developments requiring attention.';
        sentimentBadge = { label: '↓ Declining Sentiment', color: 'bg-red-100 text-red-800 border-red-200' };
      }
    }

    return (
      <div
        key={alert.id}
        className={`border-l-4 ${
          alert.severity === 'critical'
            ? 'border-red-500'
            : alert.severity === 'high'
            ? 'border-orange-500'
            : alert.severity === 'medium'
            ? 'border-yellow-500'
            : 'border-blue-500'
        } bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow`}
      >
        <div className="space-y-4">
          <div className="flex items-start space-x-3">
            <div className={`p-2 rounded-lg ${getSeverityColor(alert.severity)} flex-shrink-0`}>
              {getAlertIcon(alert.alert_type)}
            </div>
            <div className="flex-1 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{alert.title}</h3>
                    <Badge className={getSeverityColor(alert.severity)}>
                      {alert.severity}
                    </Badge>
                    <Badge variant="secondary">{alert.alert_type.replace('_', ' ')}</Badge>
                    {sentimentBadge && (
                      <span className={`text-xs px-2 py-1 rounded-full border ${sentimentBadge.color} font-semibold`}>
                        {sentimentBadge.label}
                      </span>
                    )}
                  </div>
                  <p className="text-gray-600">{alert.description}</p>
                </div>
              </div>

              {/* Interpretation Box */}
              {interpretation && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-blue-900 mb-1">WHAT THIS MEANS:</p>
                  <p className="text-sm text-blue-900">{interpretation}</p>
                </div>
              )}

              {/* Sentiment & Metadata Tags */}
              {alert.alert_type === 'breaking_news' && metadata && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full border border-gray-200 font-medium">
                    📰 {metadata.article_count} articles
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full border border-gray-200 font-medium">
                    📡 {metadata.source_count} sources
                  </span>
                  <span className={`px-3 py-1.5 rounded-full border font-medium ${
                    avgSentiment > 0.3 ? 'bg-green-50 text-green-700 border-green-200' :
                    avgSentiment < -0.3 ? 'bg-red-50 text-red-700 border-red-200' :
                    'bg-gray-100 text-gray-700 border-gray-200'
                  }`}>
                    😊 Sentiment: {avgSentiment > 0 ? '+' : ''}{avgSentiment.toFixed(2)}
                  </span>
                  {metadata.sources && (
                    <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full border border-gray-200 font-medium">
                      🔗 {metadata.sources.join(', ')}
                    </span>
                  )}
                </div>
              )}

              {alert.alert_type === 'sentiment_shift' && metadata && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-purple-50 text-purple-700 px-3 py-1.5 rounded-full border border-purple-200 font-medium">
                    📊 Shift: {((shift || 0) * 100).toFixed(0)}%
                  </span>
                  <span className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-200 font-medium">
                    📈 Baseline: {(metadata.baseline_sentiment || 0).toFixed(2)}
                  </span>
                  <span className={`px-3 py-1.5 rounded-full border font-medium ${
                    direction === 'positive' ? 'bg-green-50 text-green-700 border-green-200' :
                    'bg-red-50 text-red-700 border-red-200'
                  }`}>
                    📉 Recent: {(metadata.recent_sentiment || 0).toFixed(2)}
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full border border-gray-200 font-medium">
                    💬 {metadata.recent_mentions || 0} recent mentions
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full border border-gray-200 font-medium">
                    📚 {metadata.total_mentions || 0} total mentions
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <p className="text-xs text-gray-500">{formatDate(alert.created_at)}</p>
                {!alert.is_read && (
                  <button
                    onClick={() => markAsReadMutation.mutate(alert.id)}
                    className="text-xs text-blue-600 hover:underline flex items-center space-x-1 font-medium"
                    disabled={markAsReadMutation.isPending}
                  >
                    <CheckCircle className="h-3 w-3" />
                    <span>Mark as read</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Alerts</h1>
        <p className="text-gray-600 mt-1">Stay updated on breaking news and sentiment shifts</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Alerts</p>
                <p className="text-2xl font-bold text-gray-900">{alerts?.length || 0}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Unread</p>
                <p className="text-2xl font-bold text-orange-600">{unreadAlerts.length}</p>
              </div>
              <Bell className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Read</p>
                <p className="text-2xl font-bold text-green-600">{readAlerts.length}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unread Alerts */}
      {unreadAlerts.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Unread Alerts</h2>
          <div className="space-y-4">
            {unreadAlerts.map(renderAlert)}
          </div>
        </div>
      )}

      {/* Read Alerts */}
      {readAlerts.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Read Alerts</h2>
          <div className="space-y-4 opacity-75">
            {readAlerts.map(renderAlert)}
          </div>
        </div>
      )}

      {isLoading && (
        <div className="text-center py-12">
          <p className="text-gray-500">Loading alerts...</p>
        </div>
      )}

      {!isLoading && (!alerts || alerts.length === 0) && (
        <Card>
          <CardContent className="p-12">
            <div className="text-center">
              <Bell className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No alerts yet</p>
              <p className="text-gray-400 text-sm mt-2">
                Alerts will appear here when breaking news or sentiment shifts are detected
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
