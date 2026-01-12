/**
 * Non-interactive admin creation script for production
 * Usage: node dist/cli/create-admin.js <username> <password>
 */

import { initDatabase, closeDatabase } from '../infrastructure/database/index.js';
import { authService } from '../features/auth/auth.service.js';
import { authRepository } from '../features/auth/auth.repository.js';

async function main() {
  const username = process.argv[2];
  const password = process.argv[3];

  if (!username || !password) {
    console.error('Usage: node dist/cli/create-admin.js <username> <password>');
    console.error('Example: node dist/cli/create-admin.js admin MySecurePass123!');
    process.exit(1);
  }

  // Validate username
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) {
    console.error('Error: Username must be 3-50 alphanumeric characters or underscores');
    process.exit(1);
  }

  // Validate password
  if (password.length < 12) {
    console.error('Error: Password must be at least 12 characters');
    process.exit(1);
  }

  console.log('Initializing database...');
  initDatabase();

  // Check if user exists
  const existingUser = await authRepository.findUserByUsername(username);
  if (existingUser) {
    console.log(`Deleting existing user "${username}"...`);
    await authRepository.deleteUserSessions(existingUser.id);
    await authRepository.deleteUser(existingUser.id);
  }

  // Create user
  try {
    const { user, apiKey } = await authService.createUserWithApiKey({
      username,
      password,
    });

    console.log('\n================================');
    console.log('  Admin account created!');
    console.log('================================\n');
    console.log(`Username: ${user.username}`);
    console.log(`API Key:  ${apiKey}`);
    console.log('\nSave the API key - it will not be shown again!');
  } catch (error) {
    console.error('Error creating admin:', error);
    process.exit(1);
  }

  closeDatabase();
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
