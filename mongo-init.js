// MongoDB initialization script
db = db.getSiblingDB('careeraura');

// Create collections with indexes
db.createCollection('users');
db.users.createIndex({ "firebaseUid": 1 }, { unique: true });
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "username": 1 }, { unique: true });

db.createCollection('resumes');
db.resumes.createIndex({ "userId": 1 });
db.resumes.createIndex({ "createdAt": -1 });

db.createCollection('interviews');
db.interviews.createIndex({ "userId": 1 });
db.interviews.createIndex({ "sessionId": 1 }, { unique: true });

db.createCollection('portfolios');
db.portfolios.createIndex({ "userId": 1 });
db.portfolios.createIndex({ "username": 1 }, { unique: true });

db.createCollection('jobs');
db.jobs.createIndex({ "userId": 1 });
db.jobs.createIndex({ "status": 1 });

db.createCollection('payments');
db.payments.createIndex({ "userId": 1 });
db.payments.createIndex({ "stripePaymentId": 1 }, { unique: true });

console.log('Database initialized successfully!');
