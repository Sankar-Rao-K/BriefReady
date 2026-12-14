// Calls the Supabase Edge Functions (analyze, refine-prd).
// Returns { ok, data } so callers can fall back to rule-based results on failure.
import { supabase } from './supabase.js';

const NOT_CONFIGURED = {
  error:
    'The AI service is not connected (Supabase settings are missing). Rule-based findings and manual editing remain active.',
  code: 'NOT_CONFIGURED',
};

export async function callFunction(name, body) {
  if (!supabase) return { ok: false, data: NOT_CONFIGURED };
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) {
      let payload = {};
      try {
        payload = (await error.context?.json()) ?? {};
      } catch {
        // response had no JSON body
      }
      return { ok: false, data: payload };
    }
    return { ok: true, data: data ?? {} };
  } catch {
    return { ok: false, data: {} };
  }
}
