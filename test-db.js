import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// Test with DATABASE_URL (pooler with SSL)
const dbUrl = process.env.DATABASE_URL;
console.log('Testing with DATABASE_URL:', dbUrl?.substring(0, 60) + '...');

const prisma = new PrismaClient();

async function test() {
  try {
    console.log('Connecting...');
    await prisma.$connect();
    console.log('✅ Connected successfully!');

    const userCount = await prisma.user.count();
    console.log('User count:', userCount);

    const itemCount = await prisma.marketplaceItem.count();
    console.log('Marketplace item count:', itemCount);

  } catch (error) {
    console.error('❌ Connection failed:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

test();
