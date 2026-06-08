
const mongoose = require('mongoose');
mongoose.connect('mongodb://admin:backtest2024@localhost:27017/backtest_analyzer?authSource=admin').then(async () => {
  const db = mongoose.connection.db;
  const trades = db.collection('trades');
  const count = await trades.countDocuments({ dayOfWeek: { $in: [1, 2] } });
  console.log('Total:', count);
  process.exit(0);
});

