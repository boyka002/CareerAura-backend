/**
 * Migration Script: Drop Stripe Index from Payments Collection
 *
 * This script removes the old stripePaymentId index from the payments collection
 * since we've migrated to Cashfree payment gateway.
 *
 * Run this script once with: node drop-stripe-index.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

async function dropStripeIndex() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('❌ MONGODB_URI not found in .env file');
    process.exit(1);
  }

  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');

    const db = mongoose.connection.db;
    const paymentsCollection = db.collection('payments');

    // List all indexes
    console.log('\n📋 Current indexes on payments collection:');
    const indexes = await paymentsCollection.indexes();
    indexes.forEach(index => {
      console.log(`  - ${index.name}:`, JSON.stringify(index.key));
    });

    // Check if stripePaymentId index exists
    const stripeIndexExists = indexes.some(index => 
      index.name === 'stripePaymentId_1' || 
      index.key.stripePaymentId !== undefined
    );

    if (stripeIndexExists) {
      console.log('\n🗑️  Dropping stripePaymentId index...');
      await paymentsCollection.dropIndex('stripePaymentId_1');
      console.log('✅ Successfully dropped stripePaymentId index');
    } else {
      console.log('\n✅ No stripePaymentId index found (already removed)');
    }

    // List indexes after dropping
    console.log('\n📋 Indexes after cleanup:');
    const indexesAfter = await paymentsCollection.indexes();
    indexesAfter.forEach(index => {
      console.log(`  - ${index.name}:`, JSON.stringify(index.key));
    });

    console.log('\n✅ Migration completed successfully!');

  } catch (error) {
    console.error('\n❌ Error during migration:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Run the migration
dropStripeIndex();

