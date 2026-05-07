require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const key = process.env.GEMINI_API_KEY;
console.log('Loaded Key:', key ? key.substring(0, 5) + '...' + key.substring(key.length - 5) : 'UNDEFINED');

async function test() {
    try {
        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        console.log('Testing generateContent...');
        const result = await model.generateContent('Hello');
        console.log('Response:', result.response.text());
        console.log('✅ SUCCESS');
    } catch (error) {
        console.error('❌ ERROR:', error.message);
        // Print full error object if possible
        if (error.response) {
            console.error('Details:', JSON.stringify(error.response, null, 2));
        }
    }
}

test();
