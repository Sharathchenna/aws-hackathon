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
      const { error } = await supabase
        .from('alerts')
        .update({ is_read: true })
        .eq('id', alertId);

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

  const renderAlert = (alert: Alert) => (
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
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1">
          <div className={`p-2 rounded-lg ${getSeverityColor(alert.severity)}`}>
            {getAlertIcon(alert.alert_type)}
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-semibold text-gray-900">{alert.title}</h3>
              <div className="flex items-center space-x-2">
                <Badge className={getSeverityColor(alert.severity)}>
                  {alert.severity}
                </Badge>
                <Badge variant="secondary">{alert.alert_type.replace('_', ' ')}</Badge>
              </div>
            </div>
            <p className="text-gray-600 mb-3">{alert.description}</p>

            {/* Metadata */}
            {alert.metadata && (
              <div className="bg-gray-50 rounded-md p-3 mb-3 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(alert.metadata).map(([key, value]) => {
                    if (typeof value === 'object') return null;
                    return (
                      <div key={key}>
                        <span className="font-medium text-gray-700">{key}: </span>
                        <span className="text-gray-600">{String(value)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-500">{formatDate(alert.created_at)}</p>
              {!alert.is_read && (
                <button
                  onClick={() => markAsReadMutation.mutate(alert.id)}
                  className="text-xs text-blue-600 hover:underline flex items-center space-x-1"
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
