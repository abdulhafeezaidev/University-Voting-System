
import "reflect-metadata";
import "dotenv/config";

import bcrypt from "bcrypt";

import { AppDataSource } from "../infra/database/data-source";
import { User } from "../modules/users/entities/User";

const createAdmin = async () => {
  try {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      throw new Error("Admin email or password is missing in .env");
    }

    if (
      password.length < 12 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      throw new Error("Password must be 12 to 72 bytes");
    }

    await AppDataSource.initialize();

    const userRepository = AppDataSource.getRepository(User);

    const existingUser = await userRepository.findOne({
      where: { email }
    });

    if (existingUser && existingUser.role !== "admin") {
      throw new Error(
        "This email belongs to a non-admin account. Use another email."
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    if (existingUser) {
      existingUser.passwordHash = passwordHash;
      existingUser.isActive = true;

      await userRepository.save(existingUser);

      console.log("Admin password updated successfully!");
    } else {
      const admin = userRepository.create({
        fullName: "System Administrator",
        email,
        passwordHash,
        role: "admin",
        isActive: true
      });

      await userRepository.save(admin);

      console.log("Admin account created successfully!");
    }

    console.log("Admin email:", email);

  } catch (error) {
    console.error("Admin setup failed:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
};

createAdmin();
