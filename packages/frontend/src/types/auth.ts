export interface AuthUser {
  id: string;
  spotifyId: string;
  displayName: string | null;
  email: string | null;
  country: string | null;
  product: string | null;
  createdAt?: string;
  updatedAt?: string;
}