/**
 * Pure utilities for validating a Google Apps Script Web App URL (/exec)
 * and generating a ready-to-upload standalone index.html for Netlify / static hosts.
 */

export interface GasUrlValidationResult {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
}

/**
 * Validates that a user-provided URL is a deployed Google Apps Script Web App (/exec) URL.
 * Rejects /dev test URLs, non-HTTPS URLs, javascript:/data: schemes, and non-Google-Script hosts.
 */
export function validateGasWebAppUrl(rawUrl: string): GasUrlValidationResult {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'กรุณาวางลิงก์ Google Apps Script Web App URL (ที่ลงท้ายด้วย /exec)',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'รูปแบบลิงก์ไม่ถูกต้อง กรุณาคัดลอกลิงก์เต็มที่ขึ้นต้นด้วย https://script.google.com/',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'ลิงก์ต้องขึ้นต้นด้วย https:// เท่านั้น',
    };
  }

  if (parsed.hostname.toLowerCase() !== 'script.google.com') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'ต้องเป็นลิงก์ของ Google Apps Script (https://script.google.com/macros/s/.../exec)',
    };
  }

  if (parsed.pathname.endsWith('/dev')) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'ลิงก์ที่ลงท้ายด้วย /dev ใช้สำหรับทดสอบส่วนตัวเท่านั้น กรุณาใช้ลิงก์ที่ลงท้ายด้วย /exec จากหน้า Deploy',
    };
  }

  const validPath =
    /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(parsed.pathname) ||
    /^\/a\/macros\/[^/]+\/s\/[A-Za-z0-9_-]+\/exec$/.test(parsed.pathname);

  if (!validPath) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'ลิงก์ต้องอยู่ในรูปแบบ https://script.google.com/macros/s/.../exec',
    };
  }

  // Strip query/hash so the API endpoint stays canonical and clean
  const normalizedUrl = `${parsed.origin}${parsed.pathname}`;
  return { valid: true, normalizedUrl };
}

const API_URL_PLACEHOLDER_REGEX = /window\.ADC_GAS_API_URL\s*=\s*['"][^'"]*['"]\s*;/;

/**
 * Safely injects the validated Google Apps Script /exec URL into the standalone index.html.
 * Uses JSON.stringify so special characters can never break out of the string literal.
 */
export function buildNetlifyStandaloneHtml(rawIndexHtml: string, rawGasUrl: string): {
  ok: boolean;
  html?: string;
  normalizedUrl?: string;
  error?: string;
} {
  const check = validateGasWebAppUrl(rawGasUrl);
  if (!check.valid) {
    return { ok: false, error: check.error };
  }

  if (!API_URL_PLACEHOLDER_REGEX.test(rawIndexHtml)) {
    return {
      ok: false,
      error: 'ไม่พบตำแหน่งตั้งค่า window.ADC_GAS_API_URL ในไฟล์ index.html',
    };
  }

  const safeAssignment = `window.ADC_GAS_API_URL = ${JSON.stringify(check.normalizedUrl)};`;
  const html = rawIndexHtml.replace(API_URL_PLACEHOLDER_REGEX, safeAssignment);
  return { ok: true, html, normalizedUrl: check.normalizedUrl };
}
