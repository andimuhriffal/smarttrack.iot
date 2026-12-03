process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters';

const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const { authenticateToken } = require('../src/middleware/auth.middleware');
const { comparePassword, hashPassword } = require('../src/utils/hash');
const env = require('../src/config/env');
const app = require('../src/app');

test('passwords are stored as bcrypt hashes and verified against plaintext', async () => {
    const password = 'a-test-password';
    const hash = await hashPassword(password);

    assert.notEqual(hash, password);
    assert.match(hash, /^\$2[aby]\$/);
    assert.equal(await comparePassword(password, hash), true);
    assert.equal(await comparePassword('wrong-password', hash), false);
});

test('authentication middleware accepts a valid JWT', () => {
    const user = { id: 7, email: 'test@example.com', role: 'user' };
    const token = jwt.sign(user, env.jwt.secret);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createResponse();
    let nextCalled = false;

    authenticateToken(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user.id, user.id);
    assert.equal(res.statusCode, undefined);
});

test('authentication middleware rejects an invalid JWT', () => {
    const req = { headers: { authorization: 'Bearer invalid-token' } };
    const res = createResponse();
    let nextCalled = false;

    authenticateToken(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
});

test('asset routes are mounted and require a JWT', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });

        const { port } = server.address();
        const response = await fetch(`http://127.0.0.1:${port}/api/assets`);
        const body = await response.json();

        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => {
                if (error) reject(error);
                else resolve();
            });
        });
    }
});

function createResponse() {
    return {
        statusCode: undefined,
        body: undefined,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}
