import { FreemiusCredentials, FreemiusPlugin, AffiliateSettings } from '../types';

/**
 * NOTE: The Freemius JS SDK linked by the user (FreemiusCheckout) is for client-side sales.
 * For Admin/Developer tasks like enabling affiliate programs, we must use the REST API.
 * 
 * SECURITY WARNING: This implementation performs API signing in the browser.
 * In a production environment, Secret Keys should typically be stored on a secure backend.
 * This tool is intended for local developer use.
 * 
 * CORS WARNING: Freemius API may block direct browser requests from localhost. 
 * If this fails, the user may need a CORS proxy or to run this logic in a Node environment.
 */

const BASE_URL = 'https://api.freemius.com';

// Helper to encode string to ArrayBuffer
const enc = new TextEncoder();

async function signRequest(
  method: string,
  uri: string,
  date: string,
  contentType: string,
  secretKey: string
): Promise<string> {
  // Freemius Canonical String: VERB\nContent-MD5\nContent-Type\nDate\nRequest-URI
  // For GET requests, Content-MD5 and Content-Type are usually empty in the signature if not sent.
  
  const contentMd5 = ''; // We are not computing MD5 for body in this simple client
  
  const stringToSign = `${method}\n${contentMd5}\n${contentType}\n${date}\n${uri}`;
  
  const keyData = enc.encode(secretKey);
  const key = await window.crypto.subtle.importKey(
    'raw', 
    keyData, 
    { name: 'HMAC', hash: 'SHA-256' }, 
    false, 
    ['sign']
  );
  
  const signature = await window.crypto.subtle.sign(
    'HMAC', 
    key, 
    enc.encode(stringToSign)
  );
  
  // Convert ArrayBuffer to Base64
  const b64 = btoa(String.fromCharCode(...new Uint8Array(signature)));
  
  // Freemius expects the signature to be URL-modified Base64 sometimes, but standard B64 is usually accepted in headers.
  // We'll strip equals signs just in case, per some FS SDK implementations.
  return b64.replace(/=+$/, ''); 
}

const getHeaders = async (
  method: string, 
  resourcePath: string, 
  creds: FreemiusCredentials
) => {
  const date = new Date().toUTCString();
  
  // IMPORTANT: GET requests usually don't have Content-Type. 
  // If we include it in signature but not header (or vice versa), signature fails.
  const contentType = method === 'GET' ? '' : 'application/json';
  
  const signature = await signRequest(
    method,
    resourcePath, // Ensure this starts with /v1/...
    date,
    contentType,
    creds.secretKey
  );
  
  const authHeader = `FS ${creds.developerId}:${creds.publicKey}:${signature}`;
  
  const headers: Record<string, string> = {
    'Authorization': authHeader,
    'Date': date,
    // CRITICAL FIX: Browsers often ignore or override the 'Date' header. 
    // Freemius accepts 'X-Freemius-Date' as a fallback, which allows the signature to match.
    'X-Freemius-Date': date 
  };

  if (contentType) {
    headers['Content-Type'] = contentType;
  }
  
  return headers;
};

// MOCK DATA GENERATOR
const getMockPlugins = (): FreemiusPlugin[] => Array.from({ length: 32 }).map((_, i) => ({
  id: 1000 + i,
  title: `WP Awesome Plugin ${i + 1}`,
  slug: `wp-awesome-plugin-${i + 1}`,
  is_affiliate_program_enabled: Math.random() > 0.8,
  affiliate_commission_perc: 10,
  affiliate_cookie_days: 30,
  img_url: `https://via.placeholder.com/64?text=P${i+1}`
}));

export const fetchPlugins = async (creds: FreemiusCredentials, useMock = false): Promise<FreemiusPlugin[]> => {
  if (useMock) {
    await new Promise(r => setTimeout(r, 800)); // Simulate latency
    return getMockPlugins();
  }

  // Developer Endpoint for plugins
  // resourcePath MUST start with /v1 for the signature to match the request path
  const resourcePath = `/v1/developers/${creds.developerId}/plugins.json`;
  
  // Note: Add count=50 to fetch more than default
  const queryParams = '?count=50&is_active=true'; 
  
  // Generate headers with signature based on the resource path
  const headers = await getHeaders('GET', resourcePath, creds);

  try {
    const response = await fetch(`${BASE_URL}${resourcePath}${queryParams}`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      const errText = await response.text();
      let errMsg = `API Error: ${response.status}`;
      
      try {
        const errJson = JSON.parse(errText);
        if (errJson.error && errJson.error.message) {
          errMsg += ` - ${errJson.error.message}`;
        }
        if (errJson.error && errJson.error.code) {
           errMsg += ` (Code: ${errJson.error.code})`;
        }
      } catch (e) {
        errMsg += ` - ${errText}`;
      }
      
      if (response.status === 400) {
        errMsg += " (Check Developer ID or Request Path)";
      }
      if (response.status === 401) {
        errMsg += " (Check Public/Secret Keys or Date/Time settings)";
      }
      // Hint for CORS
      if (response.status === 0) {
        errMsg += ". (Possible CORS Issue. If localhost, check CORS settings.)";
      }
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data.plugins || data; 
  } catch (error: any) {
    console.error("Fetch Plugins Failed", error);
    // Transform fetch error (often opaque "Failed to fetch") into something helpful
    if (error.message === 'Failed to fetch') {
      throw new Error("Network Error: Could not connect to Freemius API. This is likely due to CORS restrictions on localhost. Please use a 'Allow CORS' browser extension or run this tool on a server.");
    }
    throw error;
  }
};

export const updatePluginAffiliateSettings = async (
  creds: FreemiusCredentials,
  pluginId: number,
  settings: AffiliateSettings,
  useMock = false
): Promise<boolean> => {
  if (useMock) {
    await new Promise(r => setTimeout(r, 400)); // Simulate network
    return true;
  }

  const resourcePath = `/v1/developers/${creds.developerId}/plugins/${pluginId}.json`;
  const headers = await getHeaders('PUT', resourcePath, creds);

  // Map our generic settings to Freemius API fields
  const body = JSON.stringify({
    is_affiliate_program_enabled: settings.enabled,
    affiliate_commission_perc: settings.commissionPercentage,
    affiliate_cookie_days: settings.cookieDays,
    // affiliate_terms: settings.terms // Note: Verify if this field exists in API, sometimes it is 'affiliate_terms_url' or inside a program object
  });

  try {
    const response = await fetch(`${BASE_URL}${resourcePath}`, {
      method: 'PUT',
      headers,
      body
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Update Failed: ${response.status} - ${errText}`);
    }
    return true;
  } catch (error) {
    console.error(`Failed to update plugin ${pluginId}`, error);
    throw error;
  }
};