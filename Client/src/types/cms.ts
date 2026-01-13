export type User = { id: string; email: string; username: string; credits?: number };

export type Profile = {
  id: string;
  userId: string;
  name: string;
  imageUrl: string | null;
  active: boolean;
  charge: number;
  createdAt: string;
};
