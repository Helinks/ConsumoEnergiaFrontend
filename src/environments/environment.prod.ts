declare const APP_API_KEY: string;
declare const APP_API_URL: string;

export const environment = {
  production: true,
  apiUrl: typeof APP_API_URL === 'string' && APP_API_URL ? APP_API_URL : '/api',
  apiKey: typeof APP_API_KEY === 'string' ? APP_API_KEY : ''
};
