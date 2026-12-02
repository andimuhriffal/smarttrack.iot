const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userModel = require('../models/user.model');
const env = require('../config/env');

async function register(req, res, next) {
    try {
        const {
            name,
            email,
            password
        } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required.'
            });
        }

        const existingUser =
            await userModel.findUserByEmail(email);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered.'
            });
        }

        const hashedPassword =
            await bcrypt.hash(password, 10);

        const userId =
            await userModel.createUser({
                name,
                email,
                password: hashedPassword,
                role: 'user'
            });

        return res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            data: {
                id: userId,
                name,
                email,
                role: 'user'
            }
        });

    } catch (error) {
        next(error);
    }
}

async function login(req, res, next) {
    try {
        const {
            email,
            password
        } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required.'
            });
        }

        const user =
            await userModel.findUserByEmail(email);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const passwordMatch =
            await bcrypt.compare(
                password,
                user.password
            );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role
            },
            env.jwt.secret,
            {
                expiresIn: env.jwt.expiresIn
            }
        );

        return res.json({
            success: true,
            message: 'Login successful.',
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            }
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    register,
    login
};