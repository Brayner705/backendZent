import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../db.js';
import { runDailyTasks } from '../jobs/dailyTasks.js';

const force = process.argv.includes('--force');

if (force) {
  console.warn('Modo --force: se ejecutarán TODAS las tareas aunque no corresponda por fecha.');
}

try {
  await connectDB({ attempts: 2 });
  const summary = await runDailyTasks({ force });
  console.log(JSON.stringify(summary, null, 2));
} catch (error) {
  console.error('Error ejecutando las tareas diarias:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
