
import mongoose from 'mongoose';
import { User } from './src/models/index.js';

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI missing');
  }

  if (process.env.NODE_ENV !== 'production') {
    throw new Error('Production environment required');
  }

  await mongoose.connect(process.env.MONGODB_URI);

  console.log('Production database connected.');
  console.log('\nSearching only admin accounts...\n');

  const admins = await User.find({ role: 'admin' })
    .select('name email role status isSuperAdmin')
    .lean();

  if (!admins.length) {
    console.log('No admin accounts found in this database.');
    return;
  }

  for (const admin of admins) {
    console.log({
      name: admin.name,
      email: admin.email,
      role: admin.role,
      status: admin.status,
      isSuperAdmin: admin.isSuperAdmin
    });
  }
}

main()
  .catch(error => {
    console.error('ERROR:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
