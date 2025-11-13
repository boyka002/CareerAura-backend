/**
 * Script to check and clean payment records
 * 
 * Run with: node check-payments.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

async function checkPayments() {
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

    // Get all payments
    console.log('\n📋 Fetching all payment records...');
    const payments = await paymentsCollection.find({}).sort({ createdAt: -1 }).toArray();
    
    console.log(`\n📊 Total payments: ${payments.length}`);
    
    if (payments.length === 0) {
      console.log('\n✅ No payment records found');
      return;
    }

    console.log('\n📋 Payment Records:\n');
    
    payments.forEach((payment, index) => {
      console.log(`${index + 1}. Payment ID: ${payment._id}`);
      console.log(`   Order ID: ${payment.cashfreeOrderId || 'N/A'}`);
      console.log(`   Amount: ₹${payment.amount ? payment.amount / 100 : 0}`);
      console.log(`   Type: ${payment.type || 'N/A'}`);
      console.log(`   Plan: ${payment.plan || 'N/A'}`);
      console.log(`   Duration: ${payment.planDuration || 'N/A'}`);
      console.log(`   Status: ${payment.status || 'N/A'}`);
      console.log(`   Created: ${payment.createdAt || 'N/A'}`);
      console.log(`   Payment Time: ${payment.paymentTime || 'N/A'}`);
      console.log('');
    });

    // Find incomplete payments (no amount, no plan, etc.)
    const incompletePayments = payments.filter(p => 
      !p.amount || 
      !p.type || 
      (!p.plan && p.type === 'subscription') ||
      !p.createdAt
    );

    if (incompletePayments.length > 0) {
      console.log(`\n⚠️  Found ${incompletePayments.length} incomplete payment records:`);
      incompletePayments.forEach(p => {
        console.log(`   - ${p._id} (${p.status || 'NO STATUS'})`);
      });

      console.log('\n❓ Do you want to delete these incomplete records?');
      console.log('   Run: node clean-incomplete-payments.js');
    } else {
      console.log('\n✅ All payment records are complete');
    }

    // Show PAID payments
    const paidPayments = payments.filter(p => p.status === 'PAID');
    console.log(`\n✅ PAID payments: ${paidPayments.length}`);
    paidPayments.forEach(p => {
      console.log(`   - ${p.cashfreeOrderId}: ₹${p.amount / 100} (${p.plan} - ${p.planDuration})`);
    });

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Run the script
checkPayments();

