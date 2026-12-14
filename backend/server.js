import 'dotenv/config.js';
import app from './src/app.js';

const PORT = process.env.PORT || 2000;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📋 API Base: http://localhost:${PORT}/api`);

});
