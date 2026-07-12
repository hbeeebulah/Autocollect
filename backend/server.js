const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const collectionsRoutes = require('./routes/collections');
const memberRoutes = require('./routes/member');
const webhooksRoutes = require('./routes/webhooks');
const paymentsRoutes = require('./routes/payments');

const app = express();
const server = http.createServer(app);

// Use raw body parser for webhooks to verify signature, json for everything else
app.use('/webhooks/alatpay', express.raw({ type: 'application/json' }));
app.use(express.json());

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000'
}));

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ["GET", "POST"]
  }
});

app.use((req, res, next) => {
  req.io = io;
  next();
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

app.use('/auth', authRoutes);
app.use('/collections', collectionsRoutes);
app.use('/member', memberRoutes);
app.use('/webhooks', webhooksRoutes);
app.use('/pay', paymentsRoutes);

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
