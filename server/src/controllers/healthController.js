import mongoose from 'mongoose';

export function getHealth(req, res) {
  const database = mongoose.connection.readyState === 1;
  res.json({ server: true, database });
}
