import { DEPLOYMENT } from './deployment-config.js';
// Resolve the actual installation path unless the operator sets a public URL.
export const SITE_URL = DEPLOYMENT.siteUrl || new URL('./',import.meta.url).href;
export const AI_API_URL = DEPLOYMENT.workerUrl;
