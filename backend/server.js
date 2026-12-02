const app = require('./src/app');
const { testConnection } = require('./src/config/database');
const env = require('./src/config/env');

async function startServer() {
    try {
        await testConnection();

        app.listen(env.port, () => {
            console.log('');
            console.log('=================================');
            console.log('   SMARTTRACK BACKEND RUNNING');
            console.log('=================================');
            console.log(`Server : http://localhost:${env.port}`);
            console.log(`Health : http://localhost:${env.port}/health`);
            console.log('');
        });

    } catch (error) {
        console.error('');
        console.error('Failed to start server.');
        console.error(error.message);
        process.exit(1);
    }
}

startServer();