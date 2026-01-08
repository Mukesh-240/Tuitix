const admin = require('firebase-admin');

// Note: If private key is missing in .env, we initialize with empty or warn
const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : undefined;

// Basic initialization using only Project ID. 
// For ID token verification, this is often enough as long as the project ID is correct.
if (projectId) {
    admin.initializeApp({
        projectId: projectId
    });
    console.log(`[Firebase Admin] Initialized for project: ${projectId}`);
} else {
    console.warn('[Firebase Admin] Warning: FIREBASE_PROJECT_ID missing in .env.');
}

module.exports = admin;
