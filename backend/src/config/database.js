const { Sequelize } = require('sequelize');
require('dotenv').config();

const dbName = (process.env.DB_NAME || '').replace(/^["']|["']$/g, '').trim();

const sequelize = new Sequelize(
  dbName,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'postgres',
    logging: false,
  }
);

module.exports = { sequelize };