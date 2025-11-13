const { GoogleGenerativeAI } = require('@google/generative-ai');

const API_KEY = 'AIzaSyBsh0J7nYbBJbaBJFBub35wcv4fjbhgC4A';

async function testGeminiAPI() {
  console.log('🔍 Testing Gemini API with SDK...\n');

  try {
    const genAI = new GoogleGenerativeAI(API_KEY);

    // Test with gemini-2.5-flash (the model we're now using)
    console.log('🧪 Testing gemini-2.5-flash model...\n');

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    console.log('📝 Sending test prompt: "Generate 3 interview questions for a Frontend Developer"');

    const prompt = `Generate 3 interview questions for a Frontend Developer role.
    Return as JSON array with this format:
    [
      {
        "question": "What is your experience with React?",
        "type": "technical",
        "difficulty": "intermediate"
      }
    ]`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    console.log('\n✅ SUCCESS! Gemini API is working!\n');
    console.log('📋 Response from Gemini:');
    console.log('─'.repeat(50));
    console.log(text);
    console.log('─'.repeat(50));

    // Try to parse as JSON
    try {
      const cleanText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleanText);
      console.log('\n✅ JSON parsing successful!');
      console.log('📊 Generated questions:');
      parsed.forEach((q, i) => {
        console.log(`  ${i + 1}. ${q.question} (${q.type}, ${q.difficulty})`);
      });
    } catch (parseError) {
      console.log('\n⚠️ JSON parsing failed, but API response received');
      console.log('Parse error:', parseError.message);
    }

  } catch (error) {
    console.error('\n❌ GEMINI API TEST FAILED!');
    console.error('Error:', error.message);
    console.error('Full error:', error);

    if (error.message.includes('404')) {
      console.error('\n💡 This means the model name is still incorrect!');
    } else if (error.message.includes('403')) {
      console.error('\n💡 This means API key permissions issue!');
    } else if (error.message.includes('429')) {
      console.error('\n💡 This means rate limit exceeded!');
    }
  }
}

testGeminiAPI();

