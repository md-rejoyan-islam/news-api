export interface ICategory {
  id: number;
  name: string;
  description?: string;
  slug: string;
  is_active: boolean;
  is_deleted: boolean;
  parent_id: number | null;
  created_at: Date;
  updated_at: Date;
}
