const { GoogleGenerativeAI } = require('@google/generative-ai');

// Use the API key from the test file
const API_KEY = 'AIzaSyBsh0J7nYbBJbaBJFBub35wcv4fjbhgC4A';

async function listModels() {
    const genAI = new GoogleGenerativeAI(API_KEY);

    try {
        // There isn't a direct listModels method on the SDK instance in some versions,
        // but we can try to use the model to get metadata or just try a different approach.
        // Actually, the error message suggested "Call ListModels", which might refer to the REST API.
        // Let's try to use the REST API directly to list models since the SDK might abstract it.

        console.log('Fetching models via REST API...');
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
        const data = await response.json();

        if (data.models) {
            console.log('✅ Available Models:');
            data.models.forEach(m => {
                console.log(`- ${m.name} (${m.version})`);
                console.log(`  Supported methods: ${m.supportedGenerationMethods.join(', ')}`);
            });
        } else {
            console.log('❌ No models found or error:', data);
        }

    } catch (error) {
        console.error('❌ Error listing models:', error);
    }
}

listModels();
