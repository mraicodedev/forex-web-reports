
const axios = require('axios');
async function test() {
  try {
    const loginRes = await axios.post('http://localhost:3001/api/auth/login', {
      email: 'admin@admin.com',
      password: 'admin'
    });
    const token = loginRes.data.access_token;

    const backtests = await axios.get('http://localhost:3001/api/backtests', {
      headers: { Authorization: \Bearer \\ }
    });
    const id = backtests.data[0]._id;

    console.log('Sending daysOfWeek=1,2');
    const res = await axios.get(\http://localhost:3001/api/backtests/\/trades-paginated?daysOfWeek=1,2\, {
      headers: { Authorization: \Bearer \\ }
    });
    console.log('Success:', res.data.total);
  } catch (err) {
    console.error('Error:', err.response ? err.response.data : err.message);
  }
}
test();

