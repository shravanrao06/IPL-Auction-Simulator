// Usage (from the server folder): node scripts/makeAdmin.js you@example.com
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

const email = process.argv[2]?.toLowerCase();
await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl_auction');
const user = email && (await User.findOneAndUpdate({ email }, { role: 'admin' }));
console.log(user ? `${email} is now an admin` : 'No account found with that email');
await mongoose.disconnect();
