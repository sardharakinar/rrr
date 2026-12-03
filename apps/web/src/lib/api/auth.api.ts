import type {
  AuthUserResponse,
  ChangePasswordInput,
  ChangeUsernameInput,
  DeleteAccountInput,
  GuestTokenResponse,
  LoginInput,
  RegisterInput,
  SessionResponse,
  UserDto,
} from '@/shared';
import { apiRequest } from './client';

async function userRequest(path: string, method: 'GET' | 'POST' | 'PATCH', body?: unknown, signal?: AbortSignal): Promise<UserDto> {
  const data = await apiRequest<AuthUserResponse>(path, { method, body, ...(signal ? { signal } : {}) });
  return data.user;
}

export const authApi = {
  me: (signal?: AbortSignal) => userRequest('/auth/me', 'GET', undefined, signal),
  session: async (signal?: AbortSignal) =>
    (await apiRequest<SessionResponse>('/auth/session', signal ? { signal } : {})).user,
  login: (input: LoginInput) => userRequest('/auth/login', 'POST', input),
  register: (input: RegisterInput) => userRequest('/auth/register', 'POST', input),
  logout: () => apiRequest<{ loggedOut: true }>('/auth/logout', { method: 'POST' }),
  guestToken: () => apiRequest<GuestTokenResponse>('/auth/guest', { method: 'POST' }),
};

export const accountApi = {
  changeUsername: (input: ChangeUsernameInput) => userRequest('/users/me', 'PATCH', input),
  changePassword: (input: ChangePasswordInput) => userRequest('/users/me/password', 'PATCH', input),
  deleteAccount: (input: DeleteAccountInput) => apiRequest<{ deleted: true }>('/users/me', { method: 'DELETE', body: input }),
};

export const adminAuthApi = {
  me: (signal?: AbortSignal) => userRequest('/admin/auth/me', 'GET', undefined, signal),
  login: (input: LoginInput) => userRequest('/admin/auth/login', 'POST', input),
  logout: () => apiRequest<{ loggedOut: true }>('/admin/auth/logout', { method: 'POST' }),
};
