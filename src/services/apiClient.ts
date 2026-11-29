import axios from 'axios';
import { attachAuth } from '@/lib';
import { resolveApiBaseUrl } from '@/config/apiConfig';

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(import.meta.env),
  headers: { 'Content-Type': 'application/json' },
  validateStatus: (status) => status < 400,
});

attachAuth(apiClient);
