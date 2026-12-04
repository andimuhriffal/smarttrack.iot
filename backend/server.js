const app = require('./src/app');
const { testConnection, initSchema } = require('./src/config/database');
const env = require('./src/config/env');
const os = require('os');

// Alamat IP LAN (WiFi) laptop, supaya terlihat alamat yang dipakai HP.
function getLanIp() {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family !== 'IPv4' || net.internal) continue;
            // Lewati Tailscale (100.x) dan VirtualBox host-only
            // (192.168.56.x); yang dicari IP WiFi/LAN untuk HP.
            if (net.address.startsWith('100.') || net.address.startsWith('192.168.56.')) continue;
            return net.address;
        }
    }
    return null;
}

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

        app.listen(env.port, env.host, () => {
            const lanIp = getLanIp();
            console.log('');
            console.log('=================================');
            console.log('   SMARTTRACK BACKEND RUNNING');
            console.log('=================================');
            console.log(`Server : http://${env.host}:${env.port}`);
            if (lanIp) {
                console.log(`LAN    : http://${lanIp}:${env.port}`);
            }
            console.log(`Health : http://${env.host}:${env.port}/health`);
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