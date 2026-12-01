import env from './env.js';
const levels = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const min = env.isTest && env.LOG_LEVEL === 'info' ? levels.error : levels[env.LOG_LEVEL];
const emit = (lvl, args) => { if (levels[lvl] >= min) console[lvl === 'debug' ? 'log' : lvl](`[${new Date().toISOString()}] ${lvl.toUpperCase()}`, ...args); };
export default {
  debug: (...a) => emit('debug', a),
  info: (...a) => emit('info', a),
  warn: (...a) => emit('warn', a),
  error: (...a) => emit('error', a),
};
