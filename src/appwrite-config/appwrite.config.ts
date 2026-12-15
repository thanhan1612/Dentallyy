import { Client, Account, Databases } from 'appwrite';

export const client = new Client();

// Skip invalid values so `next build` can prerender without secrets.
// Vercel injects the real NEXT_PUBLIC_* values at build time.
const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
if (endpoint) client.setEndpoint(endpoint);
if (project) client.setProject(project);

export const account = new Account(client);
export const database = new Databases(client);
