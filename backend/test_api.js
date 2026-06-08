
const axios = require('axios');
async function test() {
  try {
    const loginRes = await axios.post('http://localhost:3001/api/auth/login', {
      email: 'admin@admin.com',
      password: 'admin'
    });
    const token = loginRes.data.access_token;
    console.log('Got token');

    const backtests = await axios.get('http://localhost:3001/api/backtests', {
      headers: { Authorization: \Bearer \\ }
    });
    if (!backtests.data || backtests.data.length === 0) {
      console.log('No backtests');
      return;
    }
    const id = backtests.data[0]._id;
    console.log('Testing backtest', id);

    const trades = await axios.get(\http://localhost:3001/api/backtests/\/trades-paginated?daysOfWeek=1,2,3\, {
      headers: { Authorization: \Bearer \\ }
    });
    console.log('Trades success. totalTrades:', trades.data.summary.totalTrades);
  } catch (err) {
    console.error('API Error:', err.response ? err.response.data : err.message);
  }
}
test();

