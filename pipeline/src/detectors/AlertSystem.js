/**
 * AlertSystem - Detects and creates alerts for:
 * - Breaking news (multiple sources reporting same story)
 * - Sentiment shifts (significant changes in entity sentiment)
 */
import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger.js';

export class AlertSystem {
  /**
   * Check for breaking news patterns
   * Criteria: Multiple articles with similar themes within 1 hour
   */
  async detectBreakingNews() {
    try {
      logger.info('Checking for breaking news...');

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      // Get recent articles with analysis
      const { data: articles, error } = await supabase
        .from('articles')
        .select(`
          id,
          title,
          published_at,
          source,
          article_analysis (
            sentiment_score,
            themes
          ),
          entities (
            entity_name,
            entity_type,
            relevance_score
          )
        `)
        .gte('published_at', oneHourAgo)
        .not('analyzed_at', 'is', null);

      if (error) throw error;

      if (!articles || articles.length < 3) {
        logger.info('Not enough recent articles for breaking news detection');
        return [];
      }

      // Group articles by common themes
      const themeGroups = new Map();

      articles.forEach(article => {
        if (article.article_analysis && article.article_analysis.length > 0) {
          const themes = article.article_analysis[0].themes || [];

          themes.forEach(theme => {
            if (!themeGroups.has(theme)) {
              themeGroups.set(theme, []);
            }
            themeGroups.get(theme).push(article);
          });
        }
      });

      const alerts = [];

      // Check for themes covered by multiple sources
      for (const [theme, themeArticles] of themeGroups) {
        if (themeArticles.length >= 3) {
          // Check if from different sources
          const sources = new Set(themeArticles.map(a => a.source));

          if (sources.size >= 2) {
            // This is potentially breaking news
            const sentimentScores = themeArticles
              .map(a => Number(a.article_analysis?.[0]?.sentiment_score ?? 0))
              .filter(score => Number.isFinite(score));

            const avgSentiment = sentimentScores.length > 0
              ? sentimentScores.reduce((a, b) => a + b, 0) / sentimentScores.length
              : 0;
            const severity = Math.abs(avgSentiment) > 0.6 ? 'high' : 'medium';

            const alert = {
              alert_type: 'breaking_news',
              title: `Breaking: ${theme}`,
              description: `${themeArticles.length} sources reporting on ${theme} in the last hour`,
              severity,
              related_articles: themeArticles.map(a => a.id),
              metadata: {
                theme,
                source_count: sources.size,
                article_count: themeArticles.length,
                avg_sentiment: parseFloat(avgSentiment.toFixed(2)),
                sources: Array.from(sources)
              }
            };

            alerts.push(alert);
          }
        }
      }

      if (alerts.length > 0) {
        const { error: insertError } = await supabase
          .from('alerts')
          .insert(alerts);

        if (insertError) {
          logger.error('Error creating breaking news alerts:', insertError.message);
        } else {
          logger.info(`Created ${alerts.length} breaking news alerts`);
        }
      } else {
        logger.info('No breaking news detected');
      }

      return alerts;
    } catch (error) {
      logger.error('Breaking news detection failed:', error.message);
      throw error;
    }
  }

  /**
   * Detect sentiment shifts for entities
   * Compare 24h average vs 7-day baseline
   */
  async detectSentimentShifts() {
    try {
      logger.info('Checking for sentiment shifts...');

      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Get entities mentioned in last 7 days with their sentiment
      const { data: recentEntities, error } = await supabase
        .from('entities')
        .select(`
          entity_name,
          entity_type,
          article_id,
          articles!inner (
            published_at,
            article_analysis (
              sentiment_score
            )
          )
        `)
        .gte('articles.published_at', sevenDaysAgo.toISOString());

      if (error) throw error;

      if (!recentEntities || recentEntities.length === 0) {
        logger.info('No entities found for sentiment shift detection');
        return [];
      }

      // Group by entity and calculate sentiments
      const entitySentiments = new Map();

      recentEntities.forEach(entity => {
        const key = `${entity.entity_name}:${entity.entity_type}`;
        const publishedAt = new Date(entity.articles.published_at);
        const sentimentScore = Number(entity.articles.article_analysis?.[0]?.sentiment_score);

        if (!Number.isFinite(sentimentScore)) return;

        if (!entitySentiments.has(key)) {
          entitySentiments.set(key, {
            name: entity.entity_name,
            type: entity.entity_type,
            recent: [],
            baseline: []
          });
        }

        const data = entitySentiments.get(key);

        if (publishedAt >= oneDayAgo) {
          data.recent.push(sentimentScore);
        }
        data.baseline.push(sentimentScore);
      });

      const alerts = [];

      // Check for significant shifts
      for (const [key, data] of entitySentiments) {
        if (data.recent.length < 2 || data.baseline.length < 5) continue;

        const recentAvg = data.recent.reduce((a, b) => a + b, 0) / data.recent.length;
        const baselineAvg = data.baseline.reduce((a, b) => a + b, 0) / data.baseline.length;
        const shift = Math.abs(recentAvg - baselineAvg);

        if (shift > 0.3) {
          const severity = shift > 0.5 ? 'critical' : 'medium';
          const direction = recentAvg > baselineAvg ? 'positive' : 'negative';

          const alert = {
            alert_type: 'sentiment_shift',
            title: `Sentiment Shift: ${data.name}`,
            description: `${data.name} sentiment shifted ${direction} by ${(shift * 100).toFixed(0)}% in last 24h`,
            severity,
            related_articles: [],
            metadata: {
              entity_name: data.name,
              entity_type: data.type,
              recent_sentiment: parseFloat(recentAvg.toFixed(2)),
              baseline_sentiment: parseFloat(baselineAvg.toFixed(2)),
              shift: parseFloat(shift.toFixed(2)),
              direction,
              recent_mentions: data.recent.length,
              total_mentions: data.baseline.length
            }
          };

          alerts.push(alert);
        }
      }

      if (alerts.length > 0) {
        const { error: insertError } = await supabase
          .from('alerts')
          .insert(alerts);

        if (insertError) {
          logger.error('Error creating sentiment shift alerts:', insertError.message);
        } else {
          logger.info(`Created ${alerts.length} sentiment shift alerts`);
        }
      } else {
        logger.info('No sentiment shifts detected');
      }

      return alerts;
    } catch (error) {
      logger.error('Sentiment shift detection failed:', error.message);
      throw error;
    }
  }

  /**
   * Check for all types of alerts
   */
  async checkForAlerts() {
    logger.info('Starting alert checks...');

    try {
      const [breakingNews, sentimentShifts] = await Promise.allSettled([
        this.detectBreakingNews(),
        this.detectSentimentShifts()
      ]);

      const results = {
        breaking_news: breakingNews.status === 'fulfilled' ? breakingNews.value.length : 0,
        sentiment_shifts: sentimentShifts.status === 'fulfilled' ? sentimentShifts.value.length : 0
      };

      logger.info(`Alert check complete: ${results.breaking_news} breaking news, ${results.sentiment_shifts} sentiment shifts`);

      return results;
    } catch (error) {
      logger.error('Alert check failed:', error.message);
      throw error;
    }
  }

  /**
   * Get unread alerts
   */
  async getUnreadAlerts(limit = 50) {
    const { data: alerts, error } = await supabase
      .from('alerts')
      .select('*')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return alerts || [];
  }

  /**
   * Mark alert as read
   */
  async markAlertAsRead(alertId) {
    const { error } = await supabase
      .from('alerts')
      .update({ is_read: true })
      .eq('id', alertId);

    if (error) throw error;
    return true;
  }
}
