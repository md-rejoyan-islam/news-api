export interface IDashboardOverview {
  total_news: number;
  total_categories: number;
  total_users: number;
  published_news: number;
  draft_news: number;
  featured_news: number;
}

export interface IViewStats {
  total_views: number;
  unique_visitors: number;
  articles_with_views: number;
}

export interface IMostViewedNews {
  id: number;
  title: string;
  slug: string;
  category_name: string;
  author_name: string;
  is_featured: boolean;
  published_at: Date | null;
  view_count: number;
}
