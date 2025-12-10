export interface IUser {
  id: number;
  name: string;
  email: string;
  password: string;
  is_active: boolean;
  role: string;
  last_login: Date | null;
  bio?: string;
  created_at: Date;
  updated_at: Date;
}
