/**
 * NewsFetcher - Aggregates news from multiple sources
 * Sources: NewsAPI, The Guardian, RSS Feeds
 */
import axios from 'axios';
import Parser from 'rss-parser';
import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger.js';

export class NewsFetcher {
  constructor() {
    this.newsApiKey = process.env.NEWSAPI_KEY;
    this.guardianApiKey = process.env.GUARDIAN_API_KEY;
    this.rssFeeds = (process.env.RSS_FEEDS || '').split(',').filter(Boolean);
    this.maxArticlesPerRun = parseInt(process.env.MAX_ARTICLES_PER_RUN || '17');
    this.rssParser = new Parser();
  }

  /**
   * Fetch news from NewsAPI.org
   */
  async fetchFromNewsAPI(query, pageSize = 6) {
    if (!this.newsApiKey) {
      logger.warn('NewsAPI key not configured, skipping NewsAPI fetch');
      return [];
    }

    try {
      const url = 'https://newsapi.org/v2/everything';
      const params = {
        q: query,
        pageSize,
        sortBy: 'publishedAt',
        language: 'en',
        apiKey: this.newsApiKey
      };

      const response = await axios.get(url, { params });
      const articles = response.data.articles || [];

      return articles.map(article => ({
        title: article.title,
        description: article.description,
        content: article.content || article.description,
        url: article.url,
        source: `NewsAPI:${article.source.name}`,
        author: article.author,
        published_at: article.publishedAt,
        image_url: article.urlToImage,
        category: this.inferCategory(article.title, article.description)
      }));
    } catch (error) {
      logger.error('NewsAPI fetch error:', error.message);
      return [];
    }
  }

  /**
   * Fetch news from The Guardian
   */
  async fetchFromGuardian(sections, pageSize = 6) {
    if (!this.guardianApiKey) {
      logger.warn('Guardian API key not configured, skipping Guardian fetch');
      return [];
    }

    try {
      const url = 'https://content.guardianapis.com/search';
      const params = {
        section: sections,
        'page-size': pageSize,
        'show-fields': 'headline,trailText,bodyText,thumbnail',
        'order-by': 'newest',
        'api-key': this.guardianApiKey
      };

      const response = await axios.get(url, { params });
      const results = response.data.response.results || [];

      return results.map(article => ({
        title: article.fields?.headline || article.webTitle,
        description: article.fields?.trailText,
        content: article.fields?.bodyText || article.fields?.trailText,
        url: article.webUrl,
        source: 'The Guardian',
        author: null,
        published_at: article.webPublicationDate,
        image_url: article.fields?.thumbnail,
        category: article.sectionName
      }));
    } catch (error) {
      logger.error('Guardian API fetch error:', error.message);
      return [];
    }
  }

  /**
   * Fetch news from RSS feeds
   */
  async fetchFromRSS(feedUrls = this.rssFeeds, limit = 5) {
    if (!feedUrls || feedUrls.length === 0) {
      logger.warn('No RSS feeds configured, skipping RSS fetch');
      return [];
    }

    const articles = [];

    for (const feedUrl of feedUrls) {
      try {
        const feed = await this.rssParser.parseURL(feedUrl);
        const feedArticles = feed.items.slice(0, limit).map(item => ({
          title: item.title,
          description: item.contentSnippet || item.content,
          content: item.content || item.contentSnippet,
          url: item.link,
          source: `RSS:${feed.title}`,
          author: item.creator || item.author,
          published_at: item.pubDate || item.isoDate,
          image_url: item.enclosure?.url,
          category: this.inferCategory(item.title, item.contentSnippet)
        }));

        articles.push(...feedArticles);
      } catch (error) {
        logger.error(`RSS feed fetch error (${feedUrl}):`, error.message);
      }
    }

    return articles;
  }

  /**
   * Infer category from title and description
   */
  inferCategory(title, description) {
    const text = `${title} ${description}`.toLowerCase();

    if (text.match(/tech|ai|software|startup|apple|google|microsoft/i)) return 'technology';
    if (text.match(/stock|market|economy|finance|trade|business/i)) return 'finance';
    if (text.match(/politic|election|government|congress|senate/i)) return 'politics';
    if (text.match(/health|medical|disease|vaccine|covid/i)) return 'health';
    if (text.match(/sport|football|basketball|soccer|tennis/i)) return 'sports';

    return 'general';
  }

  /**
   * Deduplicate articles by URL
   */
  deduplicateByURL(articles) {
    const seen = new Set();
    return articles.filter(article => {
      if (seen.has(article.url)) {
        return false;
      }
      seen.add(article.url);
      return true;
    });
  }

  /**
   * Store articles in Supabase (upsert to avoid duplicates)
   */
  async storeArticles(articles) {
    if (articles.length === 0) {
      logger.info('No articles to store');
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('articles')
        .upsert(articles, { onConflict: 'url', ignoreDuplicates: true })
        .select();

      if (error) throw error;

      logger.info(`Stored ${data?.length || 0} new articles`);
      return data || [];
    } catch (error) {
      logger.error('Error storing articles:', error.message);
      throw error;
    }
  }

  /**
   * Main aggregation method - fetches from all sources
   */
  async aggregateNews() {
    logger.info('Starting news aggregation...');

    try {
      // Fetch from all sources in parallel
      const [newsApiArticles, guardianArticles, rssArticles] = await Promise.allSettled([
        this.fetchFromNewsAPI('technology OR finance OR politics OR business', 6),
        this.fetchFromGuardian('world|business|technology', 6),
        this.fetchFromRSS(this.rssFeeds, 5)
      ]);

      const allArticles = [];

      if (newsApiArticles.status === 'fulfilled') {
        allArticles.push(...newsApiArticles.value);
      }
      if (guardianArticles.status === 'fulfilled') {
        allArticles.push(...guardianArticles.value);
      }
      if (rssArticles.status === 'fulfilled') {
        allArticles.push(...rssArticles.value);
      }

      logger.info(`Fetched ${allArticles.length} total articles from all sources`);

      // Deduplicate by URL
      const uniqueArticles = this.deduplicateByURL(allArticles);
      logger.info(`After deduplication: ${uniqueArticles.length} unique articles`);

      // Limit to max articles per run
      const limitedArticles = uniqueArticles.slice(0, this.maxArticlesPerRun);
      logger.info(`Limited to ${limitedArticles.length} articles for this run`);

      // Store in Supabase
      const storedArticles = await this.storeArticles(limitedArticles);

      logger.info('News aggregation complete');
      return storedArticles;
    } catch (error) {
      logger.error('News aggregation failed:', error);
      throw error;
    }
  }
}
