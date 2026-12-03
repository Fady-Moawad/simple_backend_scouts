require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectionDB = require('./src/config/connectDB');
const User = require('./src/models/user');

const TEST_PASSWORD = '12345678';
const testUsers = [
    { name: '', email: '', phone: '' },
    { name: '', email: '', phone: '' },
];

const seedUsers = async () => {
    try {
        await connectionDB();
        const password = await bcrypt.hash(
            TEST_PASSWORD,
            parseInt(process.env.SALT_ROUNDS || '10', 10)
        );

        for (const testUser of testUsers) {
            await User.updateOne(
                { email: testUser.email },
                {
                    $setOnInsert: {
                        ...testUser,
                        password,
                        profileCompleted: false,
                    },
                },
                { upsert: true, runValidators: true }
            );
        }

        console.log('Seeded two profile test users.');
        console.log(`Login password for both users: ${TEST_PASSWORD}`);
    } catch (error) {
        console.error('Failed to seed test users:', error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedUsers();