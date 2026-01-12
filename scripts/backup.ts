#!/usr/bin/env tsx
/**
 * Database Backup Script
 *
 * Creates consistent SQLite backups using the backup API
 * Compresses backups with gzip and manages retention
 *
 * Usage:
 *   npm run db:backup
 *   tsx scripts/backup.ts
 *
 * Environment variables:
 *   DATABASE_PATH - Path to the SQLite database (default: ./data/calendar.db)
 *   BACKUP_DIR    - Directory for backups (default: ./backups)
 *   BACKUP_MAX_COUNT - Number of backups to keep (default: 7)
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// Configuration
const DB_PATH = process.env.DATABASE_PATH || path.join(projectRoot, 'data', 'calendar.db');
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(projectRoot, 'backups');
const MAX_BACKUPS = parseInt(process.env.BACKUP_MAX_COUNT || '7', 10);

interface BackupFile {
  name: string;
  path: string;
  time: number;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function createBackup(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupName = `calendar-${timestamp}.db`;
  const backupPath = path.join(BACKUP_DIR, backupName);

  // Verify source database exists
  if (!fs.existsSync(DB_PATH)) {
    console.error(`Error: Database not found at ${DB_PATH}`);
    process.exit(1);
  }

  // Create backup directory if needed
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    console.log(`Created backup directory: ${BACKUP_DIR}`);
  }

  console.log(`Backing up database...`);
  console.log(`  Source: ${DB_PATH}`);
  console.log(`  Target: ${backupPath}`);

  try {
    // Use SQLite backup command for consistent backup
    execFileSync('sqlite3', [DB_PATH, `.backup '${backupPath}'`], { stdio: 'pipe' });

    // Get backup size before compression
    const originalSize = fs.statSync(backupPath).size;

    // Compress the backup
    execFileSync('gzip', [backupPath], { stdio: 'pipe' });
    const compressedPath = `${backupPath}.gz`;
    const compressedSize = fs.statSync(compressedPath).size;

    const ratio = ((1 - compressedSize / originalSize) * 100).toFixed(1);
    console.log(`Backup created: ${backupName}.gz`);
    console.log(`  Original size: ${formatBytes(originalSize)}`);
    console.log(`  Compressed size: ${formatBytes(compressedSize)} (${ratio}% reduction)`);

    return compressedPath;
  } catch (error) {
    console.error('Backup failed:', error instanceof Error ? error.message : error);

    // Clean up partial backup
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
    }
    if (fs.existsSync(`${backupPath}.gz`)) {
      fs.unlinkSync(`${backupPath}.gz`);
    }

    process.exit(1);
  }
}

function cleanOldBackups(): void {
  if (!fs.existsSync(BACKUP_DIR)) {
    return;
  }

  const files: BackupFile[] = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith('calendar-') && f.endsWith('.db.gz'))
    .map((f) => ({
      name: f,
      path: path.join(BACKUP_DIR, f),
      time: fs.statSync(path.join(BACKUP_DIR, f)).mtime.getTime(),
    }))
    .sort((a, b) => b.time - a.time);

  const toDelete = files.slice(MAX_BACKUPS);

  if (toDelete.length > 0) {
    console.log(`\nCleaning up old backups (keeping ${MAX_BACKUPS} most recent):`);
    toDelete.forEach((f) => {
      fs.unlinkSync(f.path);
      console.log(`  Deleted: ${f.name}`);
    });
  }
}

function listBackups(): void {
  if (!fs.existsSync(BACKUP_DIR)) {
    console.log('\nNo backups found.');
    return;
  }

  const files: BackupFile[] = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith('calendar-') && f.endsWith('.db.gz'))
    .map((f) => ({
      name: f,
      path: path.join(BACKUP_DIR, f),
      time: fs.statSync(path.join(BACKUP_DIR, f)).mtime.getTime(),
    }))
    .sort((a, b) => b.time - a.time);

  if (files.length === 0) {
    console.log('\nNo backups found.');
    return;
  }

  console.log(`\nExisting backups (${files.length} total):`);
  files.forEach((f, i) => {
    const size = formatBytes(fs.statSync(f.path).size);
    const date = new Date(f.time).toISOString().slice(0, 19).replace('T', ' ');
    console.log(`  ${i + 1}. ${f.name} (${size}) - ${date}`);
  });
}

// Main
console.log('=== Calendar Database Backup ===\n');

createBackup();
cleanOldBackups();
listBackups();

console.log('\n=== Backup complete ===');
