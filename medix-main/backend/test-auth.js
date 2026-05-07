const axios = require('axios');

async function testLogin() {
    try {
        console.log('Testing login with admin@medix.com / password123...');
        const response = await axios.post('http://localhost:5000/api/auth/login', {
            email: 'admin@medix.com',
            password: 'password123'
        });
        console.log('✅ Success:', response.data);
    } catch (error) {
        console.log('❌ Error:', error.response ? JSON.stringify(error.response.data, null, 2) : error.message);
    }
}

async function testRegister() {
    try {
        const email = `test_${Date.now()}@medix.com`;
        console.log(`Testing registration with ${email}...`);
        const response = await axios.post('http://localhost:5000/api/auth/register', {
            email: email,
            password: 'password123',
            name: 'Test User',
            dateOfBirth: '1990-01-01',
            gender: 'Male',
            bloodGroup: 'O+',
            emergencyContact: {
                name: 'Emergency',
                phone: '1234567890'
            }
        });
        console.log('✅ Success:', response.data);
    } catch (error) {
        console.log('❌ Error:', error.response ? JSON.stringify(error.response.data, null, 2) : error.message);
    }
}

async function runTasks() {
    await testLogin();
    console.log('\n-------------------\n');
    await testRegister();
}

runTasks();
