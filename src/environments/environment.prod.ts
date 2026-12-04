export interface AppEnvironment {
  production: boolean;
  apiBaseUrl: string;
  wsUrl: string;
  useMocks: boolean;
  demoTools: boolean;
}

export const environment: AppEnvironment = {
  production: true,
  apiBaseUrl: '',
  wsUrl: '/ws',
  useMocks: false,
  demoTools: false,
};
