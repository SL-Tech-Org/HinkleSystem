import { writeFileSync } from 'node:fs';

const config = JSON.parse(process.env.PREVIEW_FIREBASE_WEB_CONFIG ?? '{}');
for (const field of ['apiKey', 'authDomain', 'projectId', 'appId']) {
  if (typeof config[field] !== 'string' || !config[field]) {
    throw new Error(`Preview Firebase web configuration is missing ${field}`);
  }
}
if (config.projectId !== 'hinkle-pr-preview') {
  throw new Error('Preview build must use hinkle-pr-preview');
}
writeFileSync(
  new URL('../shared/src/lib/config/firebase.deployment.ts', import.meta.url),
  `export const firebaseDeploymentConfig: Record<string, string> = ${JSON.stringify(config)};\n`
);
