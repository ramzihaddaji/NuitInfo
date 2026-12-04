export interface AppEnvironment {
  production: boolean;
  apiBaseUrl: string;
  wsUrl: string;
  useMocks: boolean;
  demoTools: boolean;
}

export const environment: AppEnvironment = {
  production: false,
  apiBaseUrl: 'http://localhost:8080',
  wsUrl: 'ws://localhost:8080/ws',
  useMocks: false,
  demoTools: true,
};
