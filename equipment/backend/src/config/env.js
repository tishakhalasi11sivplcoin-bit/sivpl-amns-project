module.exports = {
  PORT: parseInt(process.env.PORT || "8084", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: parseInt(process.env.DB_PORT || "3306", 10),
  DB_NAME: process.env.DB_NAME || "mywebsite",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASS || process.env.DB_PASSWORD || "",
  AUTO_SYNC: process.env.AUTO_SYNC === "true",
};
