export interface PublicUser {
  id: string;
  spotifyId: string;
  displayName: string | null;
  email: string | null;
  country: string | null;
  product: string | null;
  createdAt: Date;
  updatedAt: Date;
}
