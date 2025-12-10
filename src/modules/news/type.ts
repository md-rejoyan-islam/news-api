export interface INewsViewMeta {
  ip: string;
  device_type: string | null;
  browser: string | null;
  location: string | null;
  timestamp: string;
}

export interface INewsMeta {
  views: INewsViewMeta[];
  view_count: number;
}

export interface INews {
  id: number;
  title: string;
  content: string;
  slug: string;
  author_id: number;
  category_id: number;
  is_featured: boolean;
  is_deleted: boolean;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
  meta: INewsMeta | null;
}

export interface INewsWithRelations extends Omit<INews, "meta"> {
  author_name?: string;
  author_email?: string;
  category_name?: string;
  category_slug?: string;
}
