import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
connectDB(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl_auction');
