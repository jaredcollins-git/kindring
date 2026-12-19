'use strict';
// Entry point for Vercel, which looks for an Express app in the project root. Everywhere else the
// app starts with `npm start` (server/index.js).
require('express');
const { createApp } = require('./server/app');
const store = require('./server/store');

store.load();
module.exports = createApp();
