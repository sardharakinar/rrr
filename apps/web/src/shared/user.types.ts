export type UserRole = 'user' | 'admin';

export interface UserDto {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthUserResponse {
  user: UserDto;
}

export interface SessionResponse {
  user: UserDto | null;
}

export interface GuestTokenResponse {
  guestToken: string;
  expiresAt: string;
}
