process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters';

const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const env = require('../src/config/env');
const roomModel = require('../src/models/room.model');
const app = require('../src/app');

test('room request routes allow pemohon requests and restrict room management to admins', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });

        test('admin can approve a room request without a request body', async () => {
            const server = app.listen(0);
            const originalDecideRequest = roomModel.decideRequest;
            let decisionArguments;
            roomModel.decideRequest = async (...args) => {
                decisionArguments = args;
            };

            try {
                await new Promise((resolve, reject) => {
                    server.once('listening', resolve);
                    server.once('error', reject);
                });

                const { port } = server.address();
                const adminToken = jwt.sign({ id: 2, role: 'admin' }, env.jwt.secret);
                const response = await fetch(`http://127.0.0.1:${port}/api/rooms/requests/1/approve`, {
                    method: 'PUT',
                    headers: { Authorization: `Bearer ${adminToken}` }
                });
                const body = await response.json();

                assert.equal(response.status, 200);
                assert.equal(body.success, true);
                assert.deepEqual(decisionArguments, ['1', 2, 'approved', null]);
            } finally {
                roomModel.decideRequest = originalDecideRequest;
                await new Promise((resolve, reject) => {
                    server.close((error) => {
                        if (error) reject(error);
                        else resolve();
                    });
                });
            }
        });

        const { port } = server.address();
        const pemohonToken = jwt.sign({ id: 7, role: 'pemohon' }, env.jwt.secret);
        const requestResponse = await fetch(`http://127.0.0.1:${port}/api/rooms/requests`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${pemohonToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        });
        const requestBody = await requestResponse.json();

        assert.equal(requestResponse.status, 400);
        assert.equal(requestBody.success, false);

        const roomResponse = await fetch(`http://127.0.0.1:${port}/api/rooms`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${pemohonToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ room_name: 'Ruang Uji', capacity: 10 })
        });
        const roomBody = await roomResponse.json();

        assert.equal(roomResponse.status, 403);
        assert.equal(roomBody.success, false);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => {
                if (error) reject(error);
                else resolve();
            });
        });
    }
});
