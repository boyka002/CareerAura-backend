/**
 * Quick test script to verify Gemini API key is working
 * 
 * Usage:
 *   node test-gemini-api.js
 * 
 * This will test if your GEMINI_API_KEY environment variable is set correctly
 * and can successfully call the Gemini API.
 */

require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testGeminiAPI() {
  console.log('🔍 Testing Gemini API Configuration...\n');

  // Check if API key is set
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY is not set in .env file');
    console.log('\n📝 To fix this:');
    console.log('1. Get an API key from: https://makersuite.google.com/app/apikey');
    console.log('2. Add to .env file: GEMINI_API_KEY=your_api_key_here');
    console.log('3. Restart the backend server');
    process.exit(1);
  }

  console.log('✅ GEMINI_API_KEY is set');
  console.log(`   Key preview: ${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}\n`);

  // Test API call
  try {
    console.log('🚀 Testing API call to Gemini...');
    
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const testPrompt = `Analyze this sample resume and return JSON with score (0-100), strengths (array), and weaknesses (array):

John Doe
Software Engineer
john@email.com

Experience:
- Senior Developer at Tech Corp (2020-2023)
  - Led team of 5 developers
  - Increased performance by 40%
  - Built microservices architecture

Skills: JavaScript, React, Node.js, AWS

Return only JSON, no markdown.`;

    const result = await model.generateContent(testPrompt);
    const text = result?.response?.text?.() ?? '';
    
    console.log('✅ API call successful!');
    console.log(`   Response length: ${text.length} characters\n`);
    
    // Try to parse as JSON
    try {
      const jsonText = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
      const parsed = JSON.parse(jsonText);
      
      console.log('✅ Response is valid JSON');
      console.log('   Sample analysis:');
      console.log(`   - Score: ${parsed.score || 'N/A'}`);
      console.log(`   - Strengths: ${parsed.strengths?.length || 0} items`);
      console.log(`   - Weaknesses: ${parsed.weaknesses?.length || 0} items`);
      
      if (parsed.score && Array.isArray(parsed.strengths) && Array.isArray(parsed.weaknesses)) {
        console.log('\n🎉 SUCCESS! Gemini API is working correctly!');
        console.log('   Your resume analysis should work properly.\n');
      } else {
        console.log('\n⚠️  WARNING: Response structure is unexpected');
        console.log('   The API works but may need prompt adjustments.\n');
      }
    } catch (parseError) {
      console.log('⚠️  Response is not valid JSON');
      console.log('   Raw response preview:');
      console.log(`   ${text.substring(0, 200)}...\n`);
      console.log('   The API works but response format needs adjustment.\n');
    }

  } catch (error) {
    console.error('❌ API call failed:', error.message);
    
    if (error.message.includes('API_KEY_INVALID')) {
      console.log('\n📝 Your API key is invalid. Please:');
      console.log('1. Get a new key from: https://makersuite.google.com/app/apikey');
      console.log('2. Update .env file with the new key');
    } else if (error.message.includes('quota')) {
      console.log('\n📝 API quota exceeded. Please:');
      console.log('1. Check your quota at: https://console.cloud.google.com/');
      console.log('2. Wait for quota reset or upgrade your plan');
    } else {
      console.log('\n📝 Unexpected error. Please check:');
      console.log('1. Your internet connection');
      console.log('2. Gemini API status: https://status.cloud.google.com/');
      console.log('3. API key permissions in Google Cloud Console');
    }
    
    process.exit(1);
  }
}

// Run the test
testGeminiAPI().catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});

