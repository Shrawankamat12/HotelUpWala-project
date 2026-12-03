import { describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../src/constants/index.js';
import {
  createFirstSuperAdmin,
  validateSuperAdminSetup,
} from '../../src/seeds/setupSuperAdmin.js';

const validInput = {
  email: '  ROOT@EXAMPLE.COM ',
  password: 'SecureRootPassword2026',
  name: 'Root Admin',
  productionMongoUri: 'mongodb+srv://user:password@cluster.example.mongodb.net/hotelupwala',
  isProduction: true,
  confirmed: true,
};

describe('production Super Admin setup', () => {
  it('requires production mode and explicit confirmation', () => {
    expect(() => validateSuperAdminSetup({ ...validInput, isProduction: false }))
      .toThrow('only allowed in production');
    expect(() => validateSuperAdminSetup({ ...validInput, confirmed: false }))
      .toThrow('--confirm-production');
    expect(() => validateSuperAdminSetup({ ...validInput, productionMongoUri: '' }))
      .toThrow('PRODUCTION_MONGODB_URI');
    expect(() => validateSuperAdminSetup({
      ...validInput,
      productionMongoUri: 'mongodb://localhost:27017/hotelupwala_test',
    })).toThrow('not a test or development database');
    expect(() => validateSuperAdminSetup({
      ...validInput,
      productionMongoUri: 'mongodb://localhost:27017/hotelupwala_dev',
    })).toThrow('not a test or development database');
    expect(() => validateSuperAdminSetup({
      ...validInput,
      productionMongoUri: 'mongodb://localhost:27017/hotelupwala',
    })).toThrow('not a test or development database');
  });

  it('requires valid environment credentials without echoing their values', () => {
    expect(() => validateSuperAdminSetup({ ...validInput, email: '' }))
      .toThrow('SUPER_ADMIN_EMAIL');
    expect(() => validateSuperAdminSetup({ ...validInput, password: 'short' }))
      .toThrow('SUPER_ADMIN_PASSWORD');
    expect(() => validateSuperAdminSetup({ ...validInput, password: 'a'.repeat(73) }))
      .toThrow('SUPER_ADMIN_PASSWORD');
    expect(validateSuperAdminSetup(validInput)).toMatchObject({
      email: 'root@example.com',
      name: 'Root Admin',
      productionMongoUri: validInput.productionMongoUri,
    });
  });

  it('does not create or modify an account when a Super Admin already exists', async () => {
    const UserModel = {
      exists: vi.fn().mockResolvedValue({ _id: 'existing' }),
      create: vi.fn(),
    };

    await expect(createFirstSuperAdmin({
      UserModel,
      email: 'root@example.com',
      password: validInput.password,
      name: validInput.name,
    })).rejects.toThrow('A Super Admin already exists');

    expect(UserModel.create).not.toHaveBeenCalled();
  });

  it('creates an admin with the existing role and full permission set only when no account conflicts', async () => {
    const UserModel = {
      exists: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(undefined),
    };

    await createFirstSuperAdmin({
      UserModel,
      email: 'root@example.com',
      password: validInput.password,
      name: validInput.name,
    });

    expect(UserModel.exists).toHaveBeenNthCalledWith(1, {
      role: ROLES.ADMIN,
      isSuperAdmin: true,
    });
    expect(UserModel.exists).toHaveBeenNthCalledWith(2, { email: 'root@example.com' });
    expect(UserModel.create).toHaveBeenCalledWith({
      name: 'Root Admin',
      email: 'root@example.com',
      password: validInput.password,
      role: ROLES.ADMIN,
      isSuperAdmin: true,
      permissions: [...PERMISSIONS],
      emailVerified: true,
      mobileVerified: false,
    });
  });

  it('refuses to take over an email already assigned to another account', async () => {
    const UserModel = {
      exists: vi.fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ _id: 'existing' }),
      create: vi.fn(),
    };

    await expect(createFirstSuperAdmin({
      UserModel,
      email: 'root@example.com',
      password: validInput.password,
      name: validInput.name,
    })).rejects.toThrow('email already belongs to an account');

    expect(UserModel.create).not.toHaveBeenCalled();
  });
});
