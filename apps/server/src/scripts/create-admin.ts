import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env, MEMORY_MONGODB_URI } from '../config/env.js';
import { ensureIndexes } from '../db/mongoose.js';
import { ensureAdminAccount, parseAdminAccountInput } from '../modules/admin/admin-accounts.js';

async function promptPassword(): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question('Admin password (min 8 characters): ');
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      username: { type: 'string' },
      'reset-password': { type: 'boolean', default: false },
    },
  });

  if (env.MONGODB_URI === MEMORY_MONGODB_URI) {
    process.stderr.write(
      'MONGODB_URI=memory cannot be reached from a separate process.\n' +
        'In development set DEV_ADMIN_EMAIL, DEV_ADMIN_USERNAME and DEV_ADMIN_PASSWORD in .env and restart the server.\n',
    );
    process.exit(1);
  }

  const password = process.env.ADMIN_PASSWORD ?? (await promptPassword());
  const input = parseAdminAccountInput({ email: values.email, username: values.username, password });

  await mongoose.connect(env.MONGODB_URI);
  await ensureIndexes();
  const result = await ensureAdminAccount(input, { resetPassword: values['reset-password'] });
  process.stdout.write(`Admin ${input.email}: ${result}\n`);
  await mongoose.disconnect();
}

main().catch(async (error: unknown) => {
  if (error instanceof ZodError) {
    process.stderr.write(`Invalid input: ${error.issues.map((issue) => issue.message).join('; ')}\n`);
  } else {
    process.stderr.write(`Failed: ${error instanceof Error ? error.message : String(error)}\n`);
  }
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
