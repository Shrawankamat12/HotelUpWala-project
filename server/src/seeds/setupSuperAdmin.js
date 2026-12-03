import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { PERMISSIONS, ROLES } from '../constants/index.js';

export class SuperAdminSetupError extends Error {}

export function validateSuperAdminSetup({
  email,
  password,
  name,
  productionMongoUri,
  isProduction,
  confirmed,
}) {
  if (!isProduction) {
    throw new SuperAdminSetupError('Super Admin setup is only allowed in production.');
  }
  if (!confirmed) {
    throw new SuperAdminSetupError('Pass --confirm-production to create the first production Super Admin.');
  }

  let databaseName;
  let hostname;
  try {
    const parsedUri = new URL(productionMongoUri);
    if (!['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol) || !parsedUri.hostname) {
      throw new Error();
    }
    databaseName = decodeURIComponent(parsedUri.pathname.replace(/^\/+/, ''));
    hostname = parsedUri.hostname.toLowerCase();
  } catch {
    throw new SuperAdminSetupError('PRODUCTION_MONGODB_URI must be a valid MongoDB URI with an explicit database name.');
  }
  const nonProductionMarker = /(test|dev|development|staging|stage|local)/i;
  if (
    !databaseName
    || nonProductionMarker.test(databaseName)
    || nonProductionMarker.test(hostname)
    || ['localhost', '127.0.0.1', '::1'].includes(hostname)
  ) {
    throw new SuperAdminSetupError('PRODUCTION_MONGODB_URI must target a production database, not a test or development database.');
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!z.email().safeParse(normalizedEmail).success) {
    throw new SuperAdminSetupError('SUPER_ADMIN_EMAIL must be a valid email address.');
  }
  if (
    typeof password !== 'string'
    || password.length < 16
    || Buffer.byteLength(password, 'utf8') > 72
    || !/[A-Za-z]/.test(password)
    || !/\d/.test(password)
  ) {
    throw new SuperAdminSetupError('SUPER_ADMIN_PASSWORD must be 16-72 UTF-8 bytes and include a letter and a number.');
  }

  const normalizedName = typeof name === 'string' && name.trim() ? name.trim() : 'Super Admin';
  if (normalizedName.length < 2 || normalizedName.length > 100) {
    throw new SuperAdminSetupError('SUPER_ADMIN_NAME must be 2-100 characters.');
  }

  return {
    email: normalizedEmail,
    password,
    name: normalizedName,
    productionMongoUri,
  };
}

export async function createFirstSuperAdmin({ UserModel, email, password, name }) {
  const existingSuperAdmin = await UserModel.exists({
    role: ROLES.ADMIN,
    isSuperAdmin: true,
  });
  if (existingSuperAdmin) {
    throw new SuperAdminSetupError('A Super Admin already exists; no accounts were changed.');
  }

  const existingEmail = await UserModel.exists({ email });
  if (existingEmail) {
    throw new SuperAdminSetupError('That email already belongs to an account; no accounts were changed.');
  }

  await UserModel.create({
    name,
    email,
    password,
    role: ROLES.ADMIN,
    isSuperAdmin: true,
    permissions: [...PERMISSIONS],
    emailVerified: true,
    mobileVerified: false,
  });
}

async function main() {
  let connectionAttempted = false;
  let disconnectDB;
  try {
    const setup = validateSuperAdminSetup({
      email: process.env.SUPER_ADMIN_EMAIL,
      password: process.env.SUPER_ADMIN_PASSWORD,
      name: process.env.SUPER_ADMIN_NAME,
      productionMongoUri: process.env.PRODUCTION_MONGODB_URI,
      isProduction: process.env.NODE_ENV === 'production',
      confirmed: process.argv.includes('--confirm-production'),
    });

    process.env.MONGODB_URI = setup.productionMongoUri;
    const [{ connectDB, disconnectDB: disconnect }, { User }] = await Promise.all([
      import('../config/db.js'),
      import('../models/index.js'),
    ]);
    disconnectDB = disconnect;

    connectionAttempted = true;
    await connectDB(setup.productionMongoUri);
    await createFirstSuperAdmin({ ...setup, UserModel: User });
    console.log('Initial Super Admin created successfully. Credentials were not logged.');
  } catch (error) {
    if (error instanceof SuperAdminSetupError) {
      console.error(error.message);
    } else if (error?.code === 11000) {
      console.error('An account already exists for that email; no accounts were changed.');
    } else {
      console.error('Super Admin setup failed. Credentials and database URI were not logged.');
    }
    process.exitCode = 1;
  } finally {
    if (connectionAttempted && disconnectDB) {
      try {
        await disconnectDB();
      } catch {
        console.error('Database disconnect failed.');
        process.exitCode = 1;
      }
    }
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) await main();
