import axios from 'axios';
import { attachAuth } from '@/lib';

export const fleetApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost',
  headers: { 'Content-Type': 'application/json' },
  validateStatus: (status) => status < 400,
});

attachAuth(fleetApi);
