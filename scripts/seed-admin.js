
import "dotenv/config";
import { randomBytes, scrypt } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
const hashPassword = (password) =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16).toString("hex");

    scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (error, key) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(`${salt}:${key.toString("hex")}`);
      },
    );
  });

const run = async () => {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!email || !password) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in caresync-server/.env",
    );
  }

  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URL must be set in caresync-server/.env");
  }

  const client = new MongoClient(process.env.MONGODB_URL);

  await client.connect();

  try {
    const db = client.db(process.env.DB_NAME || "CareSync");
    const users = db.collection("user");
    const accounts = db.collection("account");

    const now = new Date();
    const passwordHash = await hashPassword(password);

    let user = await users.findOne({ email });

    if (!user) {
      const _id = new ObjectId();

      await users.insertOne({
        _id,
        name: "CareSync Admin",
        email,
        emailVerified: true,
        role: "Admin",
        createdAt: now,
        updatedAt: now,
      });

      user = { _id };

      console.log(`Created admin account: ${email}`);
    } else if (user.role !== "Admin") {
      await users.updateOne(
        { _id: user._id },
        { $set: { role: "Admin", updatedAt: now } },
      );

      console.log(`Granted Admin role to: ${email}`);
    } else {
      console.log(`Admin role already set for: ${email}`);
    }

    await accounts.updateOne(
      { userId: user._id, providerId: "credential" },
      {
        $set: { password: passwordHash, updatedAt: now },
        $setOnInsert: {
          accountId: user._id.toHexString(),
          createdAt: now,
        },
      },
      { upsert: true },
    );

    console.log("Credential password synced from ADMIN_PASSWORD.");
    console.log("Done. No other user account was modified.");
  } finally {
    await client.close();
  }
};

run().catch((error) => {
  console.error("Admin seed failed:", error.message);
  process.exit(1);
});
