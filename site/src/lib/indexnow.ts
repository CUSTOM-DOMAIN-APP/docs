/**
 * The IndexNow key for docs.customdomain.ai (https://www.indexnow.org/).
 * IndexNow keys are public by design: search engines fetch the key file from the site to check that the
 * sender controls the host. It is not a secret. The deploy step (scripts/deploy-docs-local.sh in the
 * product repo) reads it back from /indexnow-key.txt, so this is the only place it is written.
 */
export const INDEXNOW_KEY = "e9fac0fe9f91c46017e49188c6f58d61"; // gitleaks:allow (public by design)
