export interface Room {
  id: string;
  name: string;
  hostId: string;
  participants: string[];
  queue: string[];
  currentTrack: string | null;
  isPlaying: boolean;
  position: number;
  createdAt: Date;
}