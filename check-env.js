/**
 * Script to check if all required environment variables are set
 * 
 * Run with: node check-env.js
 */

require('dotenv').config();

const requiredVars = [
    'MONGODB_URI',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
    'GEMINI_API_KEY',
    'CASHFREE_CLIENT_ID',
    'CASHFREE_CLIENT_SECRET',
    'CASHFREE_RETURN_URL',
    'CASHFREE_WEBHOOK_URL'
];

const optionalVars = [
    'AWS_S3_BUCKET',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET'
];

console.log('🔍 Checking environment variables...\n');

let missingVars = [];
let foundVars = 0;

// Check required variables
requiredVars.forEach(varName => {
    if (!process.env[varName]) {
        console.log(`❌ Missing: ${varName}`);
        missingVars.push(varName);
    } else {
        console.log(`✅ Found:   ${varName}`);
        foundVars++;
    }
});

console.log('\n--- Optional Variables ---');

// Check optional variables
optionalVars.forEach(varName => {
    if (!process.env[varName]) {
        console.log(`⚪ Missing: ${varName} (Optional)`);
    } else {
        console.log(`✅ Found:   ${varName}`);
    }
});

console.log('\n' + '─'.repeat(30));

if (missingVars.length > 0) {
    console.log(`\n❌ FAILED: Missing ${missingVars.length} required environment variables.`);
    console.log('Please check your .env file.');
    process.exit(1);
} else {
    console.log(`\n✅ SUCCESS: All ${foundVars} required environment variables are set.`);
    process.exit(0);
}
