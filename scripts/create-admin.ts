import * as readline from 'readline';
import { initDatabase, closeDatabase } from '../src/infrastructure/database/index.js';
import { authService } from '../src/features/auth/auth.service.js';
import { authRepository } from '../src/features/auth/auth.repository.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

function questionHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(prompt);

    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;

    if (stdin.isTTY) {
      stdin.setRawMode(true);
    }

    let password = '';

    const onData = (char: Buffer) => {
      const c = char.toString('utf8');

      switch (c) {
        case '\n':
        case '\r':
        case '\u0004': // Ctrl-D
          stdin.removeListener('data', onData);
          if (stdin.isTTY) {
            stdin.setRawMode(wasRaw);
          }
          console.log('');
          resolve(password);
          break;
        case '\u0003': // Ctrl-C
          process.exit();
          break;
        case '\u007F': // Backspace
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write('\b \b');
          }
          break;
        default:
          password += c;
          process.stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  console.log('=================================');
  console.log('  Create Admin Account');
  console.log('=================================\n');

  // Initialize database
  initDatabase();

  // Check if admin already exists
  let existingAdmin = await authRepository.findUserByUsername('admin');
  if (existingAdmin) {
    const overwrite = await question('Admin user already exists. Overwrite? (y/N): ');
    if (overwrite.toLowerCase() !== 'y') {
      console.log('Aborted.');
      rl.close();
      closeDatabase();
      process.exit(0);
    }
    // Delete existing sessions and user
    console.log('Deleting existing admin account...');
    await authRepository.deleteUserSessions(existingAdmin.id);
    await authRepository.deleteUser(existingAdmin.id);
    existingAdmin = undefined;
  }

  // Get username
  let username = await question('Username (default: admin): ');
  username = username.trim() || 'admin';

  if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) {
    console.error('Error: Username must be 3-50 alphanumeric characters or underscores');
    rl.close();
    closeDatabase();
    process.exit(1);
  }

  // Get password
  const password = await questionHidden('Password (min 12 chars): ');

  if (password.length < 12) {
    console.error('Error: Password must be at least 12 characters');
    rl.close();
    closeDatabase();
    process.exit(1);
  }

  // Confirm password
  const confirm = await questionHidden('Confirm password: ');

  if (password !== confirm) {
    console.error('Error: Passwords do not match');
    rl.close();
    closeDatabase();
    process.exit(1);
  }

  // Create user with API key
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
    console.log('\nIMPORTANT: Save the API key now - it will not be shown again!');
    console.log('\nAdd to your .env file:');
    console.log(`API_KEY=${apiKey}`);
  } catch (error) {
    console.error('Error creating admin account:', error);
    process.exit(1);
  }

  rl.close();
  closeDatabase();
  process.exit(0);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
