const app = require('./src/app');
const { testConnection, initSchema } = require('./src/config/database');
const env = require('./src/config/env');

async function startServer() {
    try {
        if (
            !env.jwt.secret ||
            env.jwt.secret.length < 32 ||
            /ganti|change.?me|placeholder/i.test(env.jwt.secret)
        ) {
            throw new Error(
                'JWT_SECRET must be a non-placeholder secret with at least 32 characters.'
            );
        }

        await testConnection();
        await initSchema();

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