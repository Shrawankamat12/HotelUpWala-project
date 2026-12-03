import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDB, disconnectDB } from '../config/db.js';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { PERMISSIONS, ROLES } from '../constants/index.js';

export class SuperAdminSetupError extends Error {}

export function validateSuperAdminSetup({ email, password, name, isProduction, confirmed }) {
  if (!isProduction) {
    throw new SuperAdminSetupError('Super Admin setup is only allowed in production.');
  }
  if (!confirmed) {
    throw new SuperAdminSetupError('Pass --confirm-production to create the first production Super Admin.');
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

  return { email: normalizedEmail, password, name: normalizedName };
}

export async function createFirstSuperAdmin({ UserModel = User, email, password, name }) {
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
  let connected = false;
  try {
    const setup = validateSuperAdminSetup({
      email: process.env.SUPER_ADMIN_EMAIL,
      password: process.env.SUPER_ADMIN_PASSWORD,
      name: process.env.SUPER_ADMIN_NAME,
      isProduction: env.isProd,
      confirmed: process.argv.includes('--confirm-production'),
    });

    await connectDB();
    connected = true;
    await createFirstSuperAdmin(setup);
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
    if (connected || mongoose.connection.readyState !== 0) {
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
