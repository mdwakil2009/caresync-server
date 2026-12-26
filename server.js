
import "dotenv/config";
import app from "./src/app.js";
import { connectDB } from "./src/config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, (error) => {
      if (error) {
        console.error(`Failed to bind server on port ${PORT}:`, error.message);
        process.exit(1);
      }

      console.log(`CareSync server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();

