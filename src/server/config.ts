import crypto from 'node:crypto';
import { CLINIC_TIMEZONE, DEFAULT_CLINIC_NOW } from '../shared/clinic.ts';

const fallbackSessionSecret = crypto.randomBytes(32).toString('hex');

export function getClinicNowIso(): string {
  const explicitNow = process.env['CLINIC_NOW']?.trim();
  if (explicitNow) return explicitNow;
  const clinicToday = process.env['CLINIC_TODAY']?.trim();
  if (clinicToday && /^\d{4}-\d{2}-\d{2}$/.test(clinicToday)) {
    return `${clinicToday}T09:00:00+05:00`;
  }
  return DEFAULT_CLINIC_NOW;
}

export function getClinicTimezone(): string {
  return process.env['CLINIC_TIMEZONE']?.trim() || CLINIC_TIMEZONE;
}

export function getSessionSecret(): string {
  return (
    process.env['SESSION_SECRET']?.trim() ||
    process.env['SECRET_KEY']?.trim() ||
    fallbackSessionSecret
  );
}

export function getAllowedCorsOrigins(): string[] {
  const raw = process.env['CORS_ORIGINS']?.trim() || '';
  const appUrl = process.env['APP_URL']?.trim() || '';
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (appUrl) list.push(appUrl.replace(/\/+$/, ''));
  return Array.from(new Set(list));
}

export function getAiConfig() {
  return {
    openrouterApiKey: process.env['OPENROUTER_API_KEY']?.trim() || '',
    openrouterModel: process.env['OPENROUTER_MODEL']?.trim() || 'openai/gpt-4o-mini',
    groqApiKey: process.env['GROQ_API_KEY']?.trim() || '',
    groqModel: process.env['GROQ_MODEL']?.trim() || 'llama-3.3-70b-versatile',
    geminiApiKey: process.env['GEMINI_API_KEY']?.trim() || '',
  };
}

export function getRetellConfig() {
  return {
    apiKey: process.env['RETELL_API_KEY']?.trim() || '',
    agentId: process.env['RETELL_AGENT_ID']?.trim() || '',
    publicKey: process.env['RETELL_PUBLIC_KEY']?.trim() || '',
    webhookSecret: process.env['RETELL_WEBHOOK_SECRET']?.trim() || '',
  };
}
