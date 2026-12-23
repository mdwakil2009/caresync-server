
import { MongoClient } from "mongodb";

let client;
let database;

export const connectDB = async () => {
  try {
    if (database) {
      return database;
    }

    const MONGODB_URI = process.env.MONGODB_URL;
    const DB_NAME = process.env.DB_NAME || "CareSync";

    if (!MONGODB_URI) {
      throw new Error("MONGODB_URI is missing in environment variables");
    }

    client = new MongoClient(MONGODB_URI);

    await client.connect();

    database = client.db(DB_NAME);

    console.log("MongoDB connected successfully");

    return database;
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};

export const getDB = () => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  return database;
};
