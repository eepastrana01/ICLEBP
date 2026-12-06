import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_API_URL = 'https://iclebp.vercel.app/api';
export const STORAGE_KEYS = {
  TOKEN: '@iclebp_token',
  USER: '@iclebp_user',
  SAVED_USERNAME: '@iclebp_saved_username',
  CUSTOM_API_URL: '@iclebp_custom_api_url',
};

let cachedToken: string | null = null;
let cachedBaseUrl: string = DEFAULT_API_URL;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAuthTokenMemory(token: string | null) {
  cachedToken = token;
}

export function setBaseUrlMemory(url: string) {
  cachedBaseUrl = url.replace(/\/+$/, '');
}

export function getBaseUrlMemory(): string {
  return cachedBaseUrl;
}

export function registerUnauthorizedHandler(cb: () => void) {
  onUnauthorizedCallback = cb;
}

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  config.baseURL = cachedBaseUrl || DEFAULT_API_URL;

  let token = cachedToken;
  if (!token) {
    token = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
    cachedToken = token;
  }

  if (token && config.headers) {
    config.headers.Authorization = token;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const errText = error.response?.data?.error || '';
    if (
      (status === 401 && errText.includes('Token')) ||
      (status === 403 && errText.includes('Se requiere Token'))
    ) {
      cachedToken = null;
      await AsyncStorage.multiRemove([STORAGE_KEYS.TOKEN, STORAGE_KEYS.USER]);
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
