require('./create_default_admin');
const express = require('express');
const cookieParser = require('cookie-parser');
const bodyParser = require('body-parser');
const authRouter = require('./auth');
const billsRouter = require('./bills');
const itemsRouter = require('./items'); 

const app = express();

// CORS middleware should come BEFORE routes
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(cookieParser());
app.use(bodyParser.json());

app.get('/api/status', (req, res) => res.json({ status: 'ok' }));

app.use('/api', authRouter);
app.use('/api', billsRouter);
app.use('/api', itemsRouter); 


const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));