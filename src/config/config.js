require("dotenv").config();

const base = {
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST || "127.0.0.1",
  dialect: "mysql",
  logging: process.env.DB_LOGGING === "true" ? console.log : false,
};

module.exports = {
  development: { ...base },
  test: { ...base },
  production: { ...base },
};